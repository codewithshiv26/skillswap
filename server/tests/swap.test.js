const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Swap = require('../src/models/Swap');
const { resolveStaleCompletions } = require('../src/utils/autoResolve');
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

function sendSwap(requester, recipient, overrides = {}) {
  return ajax(requester.agent.post('/api/v1/swaps')).send({
    recipientId: recipient.user.id,
    requestedSkill: 'python',
    offeredSkill: 'react',
    message: 'I would like to swap React lessons for Python help.',
    expectedSessions: 4,
    sessionDurationMinutes: 60,
    ...overrides,
  });
}

async function createScheduledSwap(requester, recipient, overrides = {}) {
  const response = await sendSwap(requester, recipient, overrides);
  if (response.status !== 201) {
    throw new Error(`Swap creation failed: ${JSON.stringify(response.body)}`);
  }
  const id = response.body.data.swap.id;
  await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/accept`));
  const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const scheduled = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/schedule`)).send({
    scheduledAt,
  });
  if (scheduled.status !== 200) {
    throw new Error(`Schedule failed: ${JSON.stringify(scheduled.body)}`);
  }
  return { id, swap: scheduled.body.data.swap };
}

describe('swap requests', () => {
  it('creates a pending request and restricts listing and detail access to participants', async () => {
    const { requester, recipient } = await makePair();
    const outsider = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Intermediate' }],
      needed: [{ name: 'Canva' }],
    });

    const response = await sendSwap(requester, recipient);
    expect(response.status).toBe(201);
    const swap = response.body.data.swap;
    expect(swap).toMatchObject({
      status: 'pending',
      viewerRole: 'requester',
      requestedSkill: expect.objectContaining({ slug: 'python', name: 'Python' }),
      offeredSkill: expect.objectContaining({ slug: 'react', name: 'React' }),
      expectedSessions: 4,
      sessionDurationMinutes: 60,
      requester: expect.objectContaining({ id: requester.user.id }),
      recipient: expect.objectContaining({ id: recipient.user.id }),
    });
    expect(swap.completion).toMatchObject({
      confirmations: [],
      confirmedByMe: false,
      confirmedByOther: false,
    });

    const sent = await requester.agent.get('/api/v1/swaps?role=sent');
    expect(sent.status).toBe(200);
    expect(sent.body.data.items.map((item) => item.id)).toContain(swap.id);

    const received = await recipient.agent.get('/api/v1/swaps?role=received');
    expect(received.body.data.items.map((item) => item.id)).toContain(swap.id);
    expect(received.body.data.items[0].viewerRole).toBe('recipient');

    const outsiderDetail = await outsider.agent.get(`/api/v1/swaps/${swap.id}`);
    expect(outsiderDetail.status).toBe(404);
    expect(outsiderDetail.body.error.code).toBe('SWAP_NOT_FOUND');

    const outsiderList = await outsider.agent.get('/api/v1/swaps');
    expect(outsiderList.body.data.items).toHaveLength(0);
  });

  it('enforces self-request, skill, duplicate, and pending-limit rules', async () => {
    const { requester, recipient } = await makePair();
    const extraRecipient = await createVerifiedUser(app, {
      offered: [{ name: 'Python', level: 'Beginner' }],
      needed: [{ name: 'React' }],
    });

    const selfRequest = await sendSwap(requester, requester, {
      recipientId: requester.user.id,
    });
    expect(selfRequest.status).toBe(400);
    expect(selfRequest.body.error.code).toBe('SELF_REQUEST_NOT_ALLOWED');

    const badRequested = await sendSwap(requester, recipient, { requestedSkill: 'java' });
    expect(badRequested.status).toBe(400);
    expect(badRequested.body.error.code).toBe('SKILL_NOT_OFFERED');

    const badOffered = await sendSwap(requester, recipient, { offeredSkill: 'java' });
    expect(badOffered.status).toBe(400);
    expect(badOffered.body.error.code).toBe('SKILL_NOT_OFFERED');

    const shortMessage = await sendSwap(requester, recipient, { message: 'too short' });
    expect(shortMessage.status).toBe(400);
    expect(shortMessage.body.error.code).toBe('VALIDATION_ERROR');

    const created = await sendSwap(requester, recipient);
    expect(created.status).toBe(201);

    const duplicate = await sendSwap(requester, recipient);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_SWAP');

    const bulkPending = [0, 1, 2, 3].map(() => ({
      requester: requester.user.id,
      recipient: new mongoose.Types.ObjectId(),
      requestedSkill: {
        skill: new mongoose.Types.ObjectId(),
        slug: 'python',
        name: 'Python',
      },
      offeredSkill: {
        skill: new mongoose.Types.ObjectId(),
        slug: 'react',
        name: 'React',
      },
      message: 'Bulk pending request message.',
      expectedSessions: 1,
      sessionDurationMinutes: 60,
      status: 'pending',
    }));
    await Swap.create(bulkPending);

    const limitReached = await sendSwap(requester, extraRecipient);
    expect(limitReached.status).toBe(409);
    expect(limitReached.body.error.code).toBe('PENDING_LIMIT_REACHED');
  });

  it('blocks new requests to the pair during the rejection cooldown', async () => {
    const { requester, recipient } = await makePair();
    const created = await sendSwap(requester, recipient);
    const id = created.body.data.swap.id;

    const rejected = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/reject`));
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.swap).toMatchObject({
      status: 'cancelled',
      closureReason: 'rejected',
    });
    expect(rejected.body.data.swap.rejectedAt).toBeTruthy();

    const retry = await sendSwap(requester, recipient, {
      message: 'Trying again after a decline to check the cooldown.',
    });
    expect(retry.status).toBe(429);
    expect(retry.body.error.code).toBe('REJECTION_COOLDOWN');
    expect(retry.body.error.details.retryAfterAt).toEqual(expect.any(String));
  });

  it('enforces role authorization and valid state transitions across accept, schedule, and cancel', async () => {
    const { requester, recipient } = await makePair();
    const created = await sendSwap(requester, recipient);
    const id = created.body.data.swap.id;

    const requesterAccept = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/accept`));
    expect(requesterAccept.status).toBe(403);
    expect(requesterAccept.body.error.code).toBe('FORBIDDEN');

    const accepted = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/accept`));
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.swap).toMatchObject({ status: 'accepted' });
    expect(accepted.body.data.swap.acceptedAt).toBeTruthy();

    const acceptAgain = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/accept`));
    expect(acceptAgain.status).toBe(409);
    expect(acceptAgain.body.error.code).toBe('INVALID_SWAP_STATE');

    const pastSchedule = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/schedule`)).send({
      scheduledAt: new Date(Date.now() - 60 * 1000).toISOString(),
    });
    expect(pastSchedule.status).toBe(400);
    expect(pastSchedule.body.error.code).toBe('VALIDATION_ERROR');

    const future = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const scheduled = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/schedule`)).send({
      scheduledAt: future,
    });
    expect(scheduled.status).toBe(200);
    expect(scheduled.body.data.swap.status).toBe('scheduled');

    const later = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const rescheduled = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/schedule`)).send({
      scheduledAt: later,
    });
    expect(rescheduled.status).toBe(200);
    expect(new Date(rescheduled.body.data.swap.scheduledAt).toISOString()).toBe(later);

    const cancelled = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/cancel`));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.swap).toMatchObject({
      status: 'cancelled',
      closureReason: 'cancelled_by_recipient',
    });
    expect(cancelled.body.data.swap.cancelledBy).toBe(recipient.user.id);

    const cancelAgain = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/cancel`));
    expect(cancelAgain.status).toBe(409);
    expect(cancelAgain.body.error.code).toBe('INVALID_SWAP_STATE');
  });
});

describe('completion, auto-resolve, and no-show', () => {
  it('requires both participants to confirm, updates completed counts and trust', async () => {
    const { requester, recipient } = await makePair();
    const { id } = await createScheduledSwap(requester, recipient);

    const first = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/confirm-completion`));
    expect(first.status).toBe(200);
    expect(first.body.data.swap.status).toBe('scheduled');
    expect(first.body.data.swap.completion).toMatchObject({
      confirmedByMe: true,
      confirmedByOther: false,
      autoResolved: false,
    });
    expect(first.body.data.swap.completion.firstConfirmedAt).toBeTruthy();
    expect(first.body.data.swap.completion.autoResolveAt).toBeTruthy();

    const repeated = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/confirm-completion`));
    expect(repeated.status).toBe(409);
    expect(repeated.body.error.code).toBe('ALREADY_CONFIRMED');

    const cancelDuringCompletion = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/cancel`));
    expect(cancelDuringCompletion.status).toBe(409);
    expect(cancelDuringCompletion.body.error.code).toBe('COMPLETION_IN_PROGRESS');

    const second = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/confirm-completion`));
    expect(second.status).toBe(200);
    expect(second.body.data.swap.status).toBe('completed');
    expect(second.body.data.swap.completion).toMatchObject({
      confirmedByMe: true,
      confirmedByOther: true,
      autoResolved: false,
      autoResolveAt: null,
    });
    expect(second.body.data.swap.completion.secondConfirmedAt).toBeTruthy();
    expect(second.body.data.swap.completedAt).toBeTruthy();

    const [requesterDoc, recipientDoc] = await Promise.all([
      User.findById(requester.user.id),
      User.findById(recipient.user.id),
    ]);
    expect(requesterDoc.completedSwaps).toBe(1);
    expect(recipientDoc.completedSwaps).toBe(1);
    expect(requesterDoc.trustBreakdown.swaps).toBe(2.5);
    expect(recipientDoc.trustBreakdown.swaps).toBe(2.5);

    const requesterTaught = requesterDoc.skillsOffered.find((entry) => entry.slug === 'react');
    const recipientTaught = recipientDoc.skillsOffered.find((entry) => entry.slug === 'python');
    expect(requesterTaught.stats.completedSwaps).toBe(1);
    expect(recipientTaught.stats.completedSwaps).toBe(1);
    expect(requesterTaught.badge).toBe('Self-declared');
    expect(recipientTaught.badge).toBe('Self-declared');
  });

  it('auto-completes one-sided confirmations after 7 days and flags them for admin', async () => {
    const { requester, recipient } = await makePair();

    const firstSwap = await createScheduledSwap(requester, recipient);
    await ajax(requester.agent.patch(`/api/v1/swaps/${firstSwap.id}/confirm-completion`));
    await Swap.updateOne(
      { _id: firstSwap.id },
      { $set: { 'completion.autoResolveAt': new Date(Date.now() - 1000) } },
    );

    const otherPair = await makePair();
    const silentSwap = await createScheduledSwap(otherPair.requester, otherPair.recipient);
    await Swap.updateOne(
      { _id: silentSwap.id },
      { $set: { 'completion.autoResolveAt': new Date(Date.now() - 1000) } },
    );

    const resolved = await resolveStaleCompletions();
    expect(resolved).toBe(1);

    const completed = await Swap.findById(firstSwap.id);
    expect(completed.status).toBe('completed');
    expect(completed.completion.autoResolved).toBe(true);
    expect(completed.completion.secondConfirmedAt).toBeTruthy();
    expect(completed.flaggedForAdmin).toBe(true);
    expect(completed.flagReason).toBe('auto_resolved_completion');

    const untouched = await Swap.findById(silentSwap.id);
    expect(untouched.status).toBe('scheduled');
    expect(untouched.completedAt).toBeNull();

    const [requesterDoc, recipientDoc] = await Promise.all([
      User.findById(requester.user.id),
      User.findById(recipient.user.id),
    ]);
    expect(requesterDoc.completedSwaps).toBe(1);
    expect(recipientDoc.completedSwaps).toBe(1);

    expect(await resolveStaleCompletions()).toBe(0);
  });

  it('reports a no-show only after schedule time and before any completion confirmation', async () => {
    const { requester, recipient } = await makePair();
    const { id } = await createScheduledSwap(requester, recipient);

    const early = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/report-no-show`)).send({
      reason: 'They did not join.',
    });
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('SWAP_NOT_STARTED');

    await Swap.updateOne({ _id: id }, { $set: { scheduledAt: new Date(Date.now() - 60 * 1000) } });

    const reported = await ajax(requester.agent.patch(`/api/v1/swaps/${id}/report-no-show`)).send({
      reason: 'They did not join the scheduled session.',
    });
    expect(reported.status).toBe(200);
    expect(reported.body.data.swap).toMatchObject({
      status: 'no-show',
      noShow: {
        reportedBy: requester.user.id,
        reportedUser: recipient.user.id,
        reason: 'They did not join the scheduled session.',
      },
    });
    expect(reported.body.data.swap.noShowReportedAt).toBeTruthy();

    const [requesterDoc, recipientDoc] = await Promise.all([
      User.findById(requester.user.id),
      User.findById(recipient.user.id),
    ]);
    expect(recipientDoc.noShowCount).toBe(1);
    expect(recipientDoc.trustBreakdown.noShowPenalty).toBe(5);
    expect(requesterDoc.noShowCount).toBe(0);

    const again = await ajax(recipient.agent.patch(`/api/v1/swaps/${id}/report-no-show`)).send({
      reason: 'Trying to report twice.',
    });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_SWAP_STATE');

    const secondSwap = await createScheduledSwap(requester, recipient, {
      message: 'A second scheduled swap used to test confirmation locks.',
    });
    await Swap.updateOne(
      { _id: secondSwap.id },
      { $set: { scheduledAt: new Date(Date.now() - 60 * 1000) } },
    );
    await ajax(requester.agent.patch(`/api/v1/swaps/${secondSwap.id}/confirm-completion`));
    const blocked = await ajax(
      recipient.agent.patch(`/api/v1/swaps/${secondSwap.id}/report-no-show`),
    ).send({ reason: 'Trying to report after confirmation.' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('COMPLETION_IN_PROGRESS');
  });
});
