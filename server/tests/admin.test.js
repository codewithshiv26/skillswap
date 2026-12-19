const request = require('supertest');
const app = require('../src/app');
const Skill = require('../src/models/Skill');
const User = require('../src/models/User');
const seedCatalog = require('../src/scripts/seedCatalog');
const { ajax, cookieHeader } = require('./helpers/auth');
const { createVerifiedUser } = require('./helpers/users');

async function createAdmin() {
  const admin = await createVerifiedUser(app);
  await User.updateOne({ _id: admin.user.id }, { $set: { role: 'admin' } });
  return admin;
}

describe('admin access and reports', () => {
  it('requires authentication and admin role', async () => {
    const user = await createVerifiedUser(app);
    const unauthenticated = await request(app).get('/api/v1/admin/reports');
    expect(unauthenticated.status).toBe(401);

    const forbidden = await user.agent.get('/api/v1/admin/reports');
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('lists reports with people context and updates moderation status', async () => {
    const admin = await createAdmin();
    const requester = await createVerifiedUser(app, {
      offered: [{ name: 'React', level: 'Advanced' }],
      needed: [{ name: 'Python' }],
    });
    const recipient = await createVerifiedUser(app, {
      offered: [{ name: 'Python', level: 'Advanced' }],
      needed: [{ name: 'React' }],
    });

    const swapRes = await ajax(requester.agent.post('/api/v1/swaps')).send({
      recipientId: recipient.user.id,
      requestedSkill: 'python',
      offeredSkill: 'react',
      message: 'Swap used to create a report for admin tests.',
      expectedSessions: 2,
      sessionDurationMinutes: 45,
    });
    const swapId = swapRes.body.data.swap.id;
    await ajax(recipient.agent.patch(`/api/v1/swaps/${swapId}/accept`));

    const reportRes = await ajax(recipient.agent.post('/api/v1/reports')).send({
      reportedUser: requester.user.id,
      swapId,
      category: 'harassment',
      description: 'They kept sending uncomfortable messages after the session.',
    });
    expect(reportRes.status).toBe(201);
    const reportId = reportRes.body.data.report.id;

    const list = await admin.agent.get('/api/v1/admin/reports?status=open');
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.items[0]).toMatchObject({
      id: reportId,
      category: 'harassment',
      status: 'open',
      reporter: expect.objectContaining({ id: recipient.user.id }),
      reportedUser: expect.objectContaining({ id: requester.user.id }),
    });
    expect(list.body.meta.pagination).toMatchObject({ page: 1, limit: 10, total: 1 });

    const updated = await ajax(admin.agent.patch(`/api/v1/admin/reports/${reportId}`)).send({
      status: 'reviewed',
      adminNote: 'Checked the chat context and issued a warning.',
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.report).toMatchObject({
      status: 'reviewed',
      adminNote: 'Checked the chat context and issued a warning.',
      reviewedBy: expect.objectContaining({ id: admin.user.id }),
    });
    expect(updated.body.data.report.reviewedAt).toBeTruthy();

    const invalid = await ajax(admin.agent.patch(`/api/v1/admin/reports/${reportId}`)).send({
      status: 'not-a-status',
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('admin custom skill moderation', () => {
  it('approves pending skills, clears unreviewed flags, and rejects custom skills from profiles', async () => {
    await seedCatalog();
    const admin = await createAdmin();
    const creator = await createVerifiedUser(app, {
      offered: [{ name: 'Quantum Juggling', level: 'Beginner' }],
    });

    const pendingList = await admin.agent.get('/api/v1/admin/skills/pending');
    expect(pendingList.status).toBe(200);
    const pendingSkill = pendingList.body.data.items.find(
      (skill) => skill.slug === 'quantum-juggling',
    );
    expect(pendingSkill).toMatchObject({
      slug: 'quantum-juggling',
      status: 'pending',
      isApproved: false,
      source: 'custom',
      createdBy: expect.objectContaining({ id: creator.user.id }),
    });

    const approved = await ajax(
      admin.agent.patch(`/api/v1/admin/skills/${pendingSkill.id}/approve`),
    );
    expect(approved.status).toBe(200);
    expect(approved.body.data.skill).toMatchObject({
      slug: 'quantum-juggling',
      status: 'approved',
      isApproved: true,
    });

    const creatorAfterApprove = await User.findById(creator.user.id);
    expect(creatorAfterApprove.skillsOffered[0].unreviewed).toBe(false);

    const secondUser = await createVerifiedUser(app, {
      needed: [{ name: 'Podcast Editing' }],
    });
    const podcastSkill = await Skill.findOne({ slug: 'podcast-editing' });
    expect(podcastSkill.status).toBe('pending');

    const rejected = await ajax(
      admin.agent.patch(`/api/v1/admin/skills/${podcastSkill._id}/reject`),
    );
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.skill).toMatchObject({
      slug: 'podcast-editing',
      status: 'rejected',
      isApproved: false,
    });
    expect(rejected.body.data.removedFromProfiles).toBe(1);

    const secondUserAfterReject = await User.findById(secondUser.user.id);
    expect(secondUserAfterReject.skillsNeeded).toHaveLength(0);

    const catalogSkill = await Skill.findOne({ slug: 'react' });
    const rejectCatalog = await ajax(
      admin.agent.patch(`/api/v1/admin/skills/${catalogSkill._id}/reject`),
    );
    expect(rejectCatalog.status).toBe(400);
    expect(rejectCatalog.body.error.code).toBe('CANNOT_REJECT_CATALOG_SKILL');
  });
});

describe('admin user moderation', () => {
  it('searches users, disables with session revocation, and re-enables accounts', async () => {
    const admin = await createAdmin();
    const target = await createVerifiedUser(app, {
      offered: [{ name: 'React', level: 'Intermediate' }],
    });
    const secondAdmin = await createAdmin();

    const search = await admin.agent.get(
      `/api/v1/admin/users?q=${encodeURIComponent(target.payload.email)}`,
    );
    expect(search.status).toBe(200);
    expect(search.body.data.items).toHaveLength(1);
    expect(search.body.data.items[0]).toMatchObject({
      id: target.user.id,
      email: target.payload.email,
      isDisabled: false,
    });

    const disabled = await ajax(
      admin.agent.patch(`/api/v1/admin/users/${target.user.id}/disable`),
    ).send({
      reason: 'Repeated policy violations in chat.',
    });
    expect(disabled.status).toBe(200);
    expect(disabled.body.data.user).toMatchObject({
      id: target.user.id,
      isDisabled: true,
      disabledReason: 'Repeated policy violations in chat.',
    });

    const targetMe = await target.agent.get('/api/v1/users/me');
    expect(targetMe.status).toBe(403);
    expect(targetMe.body.error.code).toBe('ACCOUNT_DISABLED');

    const oldRefresh = cookieHeader(target.loginResponse, 'ss_refresh');
    const refreshAttempt = await ajax(request(app).post('/api/v1/auth/refresh')).set(
      'Cookie',
      oldRefresh,
    );
    expect(refreshAttempt.status).toBe(401);

    const loginAttempt = await ajax(request(app).post('/api/v1/auth/login')).send({
      email: target.payload.email,
      password: target.payload.password,
    });
    expect(loginAttempt.status).toBe(403);
    expect(loginAttempt.body.error.code).toBe('ACCOUNT_DISABLED');

    const enabled = await ajax(admin.agent.patch(`/api/v1/admin/users/${target.user.id}/enable`));
    expect(enabled.status).toBe(200);
    expect(enabled.body.data.user).toMatchObject({ isDisabled: false, disabledReason: null });

    const selfDisable = await ajax(
      admin.agent.patch(`/api/v1/admin/users/${admin.user.id}/disable`),
    ).send({ reason: 'Trying to disable myself.' });
    expect(selfDisable.status).toBe(400);
    expect(selfDisable.body.error.code).toBe('CANNOT_DISABLE_SELF');

    const adminDisable = await ajax(
      admin.agent.patch(`/api/v1/admin/users/${secondAdmin.user.id}/disable`),
    ).send({ reason: 'Trying to disable another admin.' });
    expect(adminDisable.status).toBe(400);
    expect(adminDisable.body.error.code).toBe('CANNOT_DISABLE_ADMIN');
  });
});
