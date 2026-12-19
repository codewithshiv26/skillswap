const mongoose = require('mongoose');
const app = require('../src/app');
const Review = require('../src/models/Review');
const User = require('../src/models/User');
const { calculateSkillBadge } = require('../src/utils/trust');
const { ajax } = require('./helpers/auth');
const { createVerifiedUser } = require('./helpers/users');

async function makePair() {
  const requester = await createVerifiedUser(app, {
    offered: [{ name: 'React', level: 'Advanced' }],
    needed: [{ name: 'Python' }],
  });
  const recipient = await createVerifiedUser(app, {
    offered: [{ name: 'Python', level: 'Advanced' }],
    needed: [{ name: 'React' }],
  });
  return { requester, recipient };
}

async function createSwap(requester, recipient, overrides = {}) {
  const response = await ajax(requester.agent.post('/api/v1/swaps')).send({
    recipientId: recipient.user.id,
    requestedSkill: overrides.requestedSkill || recipient.user.skillsOffered[0]?.slug || 'python',
    offeredSkill: overrides.offeredSkill || requester.user.skillsOffered[0]?.slug || 'react',
    message: overrides.message || 'A complete swap used for review tests.',
    expectedSessions: 2,
    sessionDurationMinutes: 45,
  });
  if (response.status !== 201) {
    throw new Error(`Swap creation failed: ${JSON.stringify(response.body)}`);
  }
  return response.body.data.swap.id;
}

async function completeSwap(requester, recipient, overrides = {}) {
  const id = await createSwap(requester, recipient, overrides);
  const accepted = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/accept`));
  if (accepted.status !== 200) {
    throw new Error(`Accept failed: ${JSON.stringify(accepted.body)}`);
  }
  const scheduled = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/schedule`)).send({
    scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
  if (scheduled.status !== 200) {
    throw new Error(`Schedule failed: ${JSON.stringify(scheduled.body)}`);
  }
  await ajax(requester.agent.patch(`/api/v1/swaps/${id}/confirm-completion`));
  const completed = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/confirm-completion`));
  if (completed.status !== 200) {
    throw new Error(`Completion failed: ${JSON.stringify(completed.body)}`);
  }
  return id;
}

function reviewSwap(reviewer, swapId, payload) {
  return ajax(reviewer.agent.post(`/api/v1/swaps/${swapId}/reviews`)).send(payload);
}

describe('review creation rules and aggregates', () => {
  it('rejects reviews before completion and from non-participants', async () => {
    const { requester, recipient } = await makePair();
    const outsider = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Intermediate' }],
      needed: [{ name: 'Canva' }],
    });
    const swapId = await createSwap(requester, recipient);

    const early = await reviewSwap(requester, swapId, {
      rating: 5,
      text: 'Trying to review before the swap is complete.',
    });
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('SWAP_NOT_COMPLETED');

    const outside = await reviewSwap(outsider, swapId, {
      rating: 5,
      text: 'Outsider trying to review this swap.',
    });
    expect(outside.status).toBe(404);
    expect(outside.body.error.code).toBe('SWAP_NOT_FOUND');
  });

  it('allows one review per reviewer after completion and updates aggregates and trust', async () => {
    const { requester, recipient } = await makePair();
    const swapId = await completeSwap(requester, recipient);

    const first = await reviewSwap(requester, swapId, {
      rating: 5,
      text: 'Patient teaching and very clear Python examples.',
    });
    expect(first.status).toBe(201);
    expect(first.body.data.review).toMatchObject({
      swapId,
      rating: 5,
      text: 'Patient teaching and very clear Python examples.',
      skillSlug: 'python',
      isEdited: false,
      reviewer: expect.objectContaining({ id: requester.user.id }),
      reviewee: expect.objectContaining({ id: recipient.user.id }),
    });
    expect(first.body.data.review.editableUntil).toEqual(expect.any(String));

    const duplicate = await reviewSwap(requester, swapId, {
      rating: 4,
      text: 'Trying to review the same swap twice.',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('REVIEW_EXISTS');

    const second = await reviewSwap(recipient, swapId, {
      rating: 4,
      text: 'Good React session with useful feedback on my project.',
    });
    expect(second.status).toBe(201);
    expect(second.body.data.review.skillSlug).toBe('react');
    expect(second.body.data.review.reviewee.id).toBe(requester.user.id);

    const [requesterDoc, recipientDoc] = await Promise.all([
      User.findById(requester.user.id),
      User.findById(recipient.user.id),
    ]);
    expect(recipientDoc.reviewCount).toBe(1);
    expect(recipientDoc.averageRating).toBe(5);
    expect(requesterDoc.reviewCount).toBe(1);
    expect(requesterDoc.averageRating).toBe(4);
    expect(recipientDoc.trustBreakdown.rating).toBeGreaterThan(0);
    expect(recipientDoc.trustBreakdown.reviewCount).toBe(3);

    const swapDetail = await requester.agent.get(`/api/v1/swaps/${swapId}`);
    expect(swapDetail.status).toBe(200);
    expect(swapDetail.body.data.reviews).toHaveLength(2);

    const publicReviews = await recipient.agent.get(`/api/v1/users/${recipient.user.id}/reviews`);
    expect(publicReviews.status).toBe(200);
    expect(publicReviews.body.data.items).toHaveLength(1);
    expect(publicReviews.body.data.items[0].reviewer).not.toHaveProperty('email');
    expect(publicReviews.body.data.items[0].reviewer).not.toHaveProperty('rollNumber');
    expect(publicReviews.body.meta.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });

    const invalidRating = await reviewSwap(requester, swapId, {
      rating: 6,
      text: 'Rating out of range should fail validation.',
    });
    expect(invalidRating.status).toBe(400);
    expect(invalidRating.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('allows only the author to edit within 24 hours and rejects later edits', async () => {
    const { requester, recipient } = await makePair();
    const swapId = await completeSwap(requester, recipient);
    const created = await reviewSwap(requester, swapId, {
      rating: 5,
      text: 'Initial review text for the swap.',
    });
    const reviewId = created.body.data.review.id;

    const notAuthor = await ajax(recipient.agent.patch(`/api/v1/reviews/${reviewId}`)).send({
      rating: 1,
      text: 'Not my review to edit.',
    });
    expect(notAuthor.status).toBe(403);
    expect(notAuthor.body.error.code).toBe('FORBIDDEN');

    const edited = await ajax(requester.agent.patch(`/api/v1/reviews/${reviewId}`)).send({
      rating: 3,
      text: 'Updated review after reflecting on the sessions.',
    });
    expect(edited.status).toBe(200);
    expect(edited.body.data.review).toMatchObject({
      rating: 3,
      text: 'Updated review after reflecting on the sessions.',
      isEdited: true,
    });
    expect(edited.body.data.review.editedAt).toBeTruthy();

    const recipientAfterEdit = await User.findById(recipient.user.id);
    expect(recipientAfterEdit.averageRating).toBe(3);

    await Review.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(reviewId) },
      { $set: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) } },
    );

    const lateEdit = await ajax(requester.agent.patch(`/api/v1/reviews/${reviewId}`)).send({
      rating: 5,
      text: 'Trying to edit after the 24 hour window.',
    });
    expect(lateEdit.status).toBe(403);
    expect(lateEdit.body.error.code).toBe('REVIEW_EDIT_WINDOW_EXPIRED');

    const recipientAfterLateEdit = await User.findById(recipient.user.id);
    expect(recipientAfterLateEdit.averageRating).toBe(3);
  });
});

describe('badges and anonymized reviews', () => {
  it('awards Community Verified after three completed swaps with average rating at least 4', async () => {
    expect(
      calculateSkillBadge({ completedSwaps: 2, ratingCount: 2, averageRating: 5 }, [
        { url: 'https://example.com/proof' },
      ]),
    ).toBe('Proof added');
    expect(
      calculateSkillBadge({ completedSwaps: 3, ratingCount: 3, averageRating: 3.9 }, [
        { url: 'https://example.com/proof' },
      ]),
    ).toBe('Proof added');
    expect(calculateSkillBadge({ completedSwaps: 3, ratingCount: 3, averageRating: 4 }, [])).toBe(
      'Community Verified',
    );

    const teacher = await createVerifiedUser(app, {
      offered: [
        {
          name: 'React',
          level: 'Advanced',
          proofLinks: [{ label: 'GitHub', url: 'https://github.com/teacher/react' }],
        },
      ],
      needed: [{ name: 'Data Structures' }],
    });
    const studentSpecs = [
      { offered: [{ name: 'Python', level: 'Advanced' }], rating: 5 },
      { offered: [{ name: 'Java', level: 'Advanced' }], rating: 5 },
      { offered: [{ name: 'Figma', level: 'Advanced' }], rating: 4 },
    ];

    for (const spec of studentSpecs) {
      const student = await createVerifiedUser(app, {
        offered: spec.offered,
        needed: [{ name: 'React' }],
      });
      const swapId = await completeSwap(student, teacher);
      const review = await reviewSwap(student, swapId, {
        rating: spec.rating,
        text: `Review from ${spec.offered[0].name} student about React sessions.`,
      });
      expect(review.status).toBe(201);
    }

    const teacherDoc = await User.findById(teacher.user.id);
    expect(teacherDoc.completedSwaps).toBe(3);
    expect(teacherDoc.reviewCount).toBe(3);
    expect(teacherDoc.averageRating).toBe(4.67);
    expect(teacherDoc.trustBreakdown.swaps).toBe(7.5);

    const reactSkill = teacherDoc.skillsOffered.find((entry) => entry.slug === 'react');
    expect(reactSkill.badge).toBe('Community Verified');
    expect(reactSkill.stats).toMatchObject({
      completedSwaps: 3,
      ratingCount: 3,
      averageRating: 4.67,
    });
  });

  it('anonymizes a deleted reviewer and paginates public reviews', async () => {
    const { requester, recipient } = await makePair();
    const viewer = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Intermediate' }],
      needed: [{ name: 'Canva' }],
    });
    const swapId = await completeSwap(requester, recipient);
    await reviewSwap(requester, swapId, {
      rating: 5,
      text: 'A review that should survive account deletion.',
    });

    const beforeDelete = await viewer.agent.get(
      `/api/v1/users/${recipient.user.id}/reviews?limit=1`,
    );
    expect(beforeDelete.status).toBe(200);
    expect(beforeDelete.body.data.items[0].reviewer.id).toBe(requester.user.id);
    expect(beforeDelete.body.data.items[0].reviewer.name).toBe(requester.user.name);

    const deleted = await ajax(requester.agent.delete('/api/v1/users/me')).send({
      password: requester.payload.password,
      confirm: 'DELETE',
    });
    expect(deleted.status).toBe(200);

    const afterDelete = await viewer.agent.get(
      `/api/v1/users/${recipient.user.id}/reviews?limit=1`,
    );
    expect(afterDelete.status).toBe(200);
    expect(afterDelete.body.data.items).toHaveLength(1);
    expect(afterDelete.body.data.items[0].reviewer).toMatchObject({
      id: requester.user.id,
      name: 'Deleted member',
      avatarUrl: null,
      branch: null,
      year: null,
    });
    expect(afterDelete.body.data.items[0].reviewer).not.toHaveProperty('email');
    expect(afterDelete.body.meta.pagination).toMatchObject({ page: 1, limit: 1, total: 1 });
  });
});
