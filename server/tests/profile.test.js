const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { normalizeSkillSlug } = require('../src/utils/skillSlug');
const {
  ajax,
  cookieHeader,
  cookieValue,
  createMailbox,
  registerAndVerify,
} = require('./helpers/auth');

let mailbox;

beforeEach(() => {
  mailbox = createMailbox();
});

describe('profile and skills', () => {
  it('normalizes skill aliases to one slug', () => {
    expect(['React', 'ReactJS', 'react.js'].map(normalizeSkillSlug)).toEqual([
      'react',
      'react',
      'react',
    ]);
    expect(normalizeSkillSlug('Node.js')).toBe('nodejs');
    expect(normalizeSkillSlug('C++')).toBe('cpp');
    expect(normalizeSkillSlug('Machine Learning')).toBe('machine-learning');
  });

  it('updates profile fields, resolves skills, flags custom skills unreviewed, and recalculates trust', async () => {
    const { agent, payload } = await registerAndVerify(app, mailbox);

    const profile = await ajax(agent.patch('/api/v1/users/me')).send({
      bio: 'CSE-DS student who loves building web apps and teaching.',
      avatarUrl: 'https://cdn.example.com/avatars/student.png',
    });
    expect(profile.status).toBe(200);
    expect(profile.body.data.user.trustScore).toBe(8);
    expect(profile.body.data.user.trustBreakdown).toMatchObject({
      email: 5,
      profile: 3,
      proofs: 0,
      swaps: 0,
      rating: 0,
      reviewCount: 0,
      noShowPenalty: 0,
    });

    const needed = await ajax(agent.put('/api/v1/users/me/skills/needed')).send({
      skills: [{ name: 'Data Structures' }],
    });
    expect(needed.status).toBe(200);
    expect(needed.body.data.user.skillsNeeded).toEqual([
      expect.objectContaining({
        slug: 'data-structures',
        name: 'Data Structures',
        unreviewed: true,
      }),
    ]);
    expect(needed.body.data.user.trustScore).toBe(9);

    const offered = await ajax(agent.put('/api/v1/users/me/skills/offered')).send({
      skills: [
        {
          name: 'ReactJS',
          level: 'Advanced',
          proofLinks: [{ label: 'GitHub', url: 'https://github.com/student/react' }],
        },
        { name: 'Quantum Juggling', level: 'Beginner' },
      ],
    });
    expect(offered.status).toBe(200);

    const user = offered.body.data.user;
    expect(user.skillsOffered).toHaveLength(2);
    expect(user.skillsOffered[0]).toMatchObject({
      slug: 'react',
      level: 'Advanced',
      badge: 'Proof added',
      unreviewed: true,
      proofLinks: [{ label: 'GitHub', url: 'https://github.com/student/react' }],
    });
    expect(user.skillsOffered[1]).toMatchObject({
      slug: 'quantum-juggling',
      badge: 'Self-declared',
      unreviewed: true,
    });
    expect(user.trustScore).toBe(15);
    expect(user.trustBreakdown).toMatchObject({
      email: 5,
      profile: 5,
      proofs: 5,
      swaps: 0,
      rating: 0,
      reviewCount: 0,
      noShowPenalty: 0,
    });

    const duplicate = await ajax(agent.put('/api/v1/users/me/skills/offered')).send({
      skills: [
        { name: 'React', level: 'Beginner' },
        { name: 'react.js', level: 'Advanced' },
      ],
    });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.error.code).toBe('DUPLICATE_SKILL');

    const invalidUrl = await ajax(agent.patch('/api/v1/users/me')).send({
      avatarUrl: 'javascript:alert(1)',
    });
    expect(invalidUrl.status).toBe(400);
    expect(invalidUrl.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalidUrl.body.error.details.some((issue) => issue.path === 'avatarUrl')).toBe(true);

    const invalidProof = await ajax(agent.put('/api/v1/users/me/skills/offered')).send({
      skills: [
        {
          name: 'Docker',
          level: 'Beginner',
          proofLinks: [{ label: 'Bad', url: 'javascript:alert(1)' }],
        },
      ],
    });
    expect(invalidProof.status).toBe(400);
    expect(invalidProof.body.error.code).toBe('VALIDATION_ERROR');

    const stored = await User.findOne({ email: payload.email });
    expect(stored.trustScore).toBe(15);
  });

  it('shows a sanitized public profile to other users and labels new members', async () => {
    const first = await registerAndVerify(app, mailbox);
    await ajax(first.agent.patch('/api/v1/users/me')).send({
      bio: 'I build small web apps and enjoy explaining React fundamentals.',
      avatarUrl: 'https://cdn.example.com/avatars/first.png',
    });
    await ajax(first.agent.put('/api/v1/users/me/skills/offered')).send({
      skills: [{ name: 'React', level: 'Intermediate', proofLinks: [] }],
    });
    await ajax(first.agent.put('/api/v1/users/me/skills/needed')).send({
      skills: [{ name: 'Public Speaking' }],
    });

    const second = await registerAndVerify(app, mailbox);
    const response = await second.agent.get(`/api/v1/users/${first.user.id}`);

    expect(response.status).toBe(200);
    const publicUser = response.body.data.user;
    expect(publicUser).toMatchObject({
      id: first.user.id,
      name: first.payload.name,
      branch: first.payload.branch,
      year: first.payload.year,
      averageRating: null,
      reviewCount: 0,
      ratingLabel: 'New member',
      completedSwaps: 0,
      trustScore: 10,
    });
    expect(publicUser).not.toHaveProperty('email');
    expect(publicUser).not.toHaveProperty('rollNumber');
    expect(publicUser).not.toHaveProperty('trustBreakdown');
    expect(publicUser).not.toHaveProperty('noShowCount');
    expect(publicUser).not.toHaveProperty('passwordHash');
    expect(publicUser).not.toHaveProperty('otpHash');
    expect(publicUser.skillsOffered[0]).toMatchObject({
      slug: 'react',
      badge: 'Self-declared',
      unreviewed: true,
    });

    const missing = await second.agent.get(`/api/v1/users/${new mongoose.Types.ObjectId()}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('prevents taking another student roll number', async () => {
    const first = await registerAndVerify(app, mailbox);
    const second = await registerAndVerify(app, mailbox);

    const response = await ajax(second.agent.patch('/api/v1/users/me')).send({
      rollNumber: first.payload.rollNumber,
    });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ROLL_NUMBER_IN_USE');
  });

  it('anonymizes the account, revokes sessions, and blocks login after deletion', async () => {
    const first = await registerAndVerify(app, mailbox);
    const accessCookie = cookieHeader(first.verifyRes, 'ss_access');
    const refreshCookie = cookieValue(first.verifyRes, 'ss_refresh');
    const second = await registerAndVerify(app, mailbox);

    await ajax(first.agent.put('/api/v1/users/me/skills/offered')).send({
      skills: [{ name: 'React', level: 'Beginner' }],
    });

    const wrongPassword = await ajax(first.agent.delete('/api/v1/users/me')).send({
      password: 'WrongPassword@1',
      confirm: 'DELETE',
    });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_PASSWORD');

    const deleted = await ajax(first.agent.delete('/api/v1/users/me')).send({
      password: first.payload.password,
      confirm: 'DELETE',
    });
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.deleted).toBe(true);

    const stored = await User.findById(first.user.id).select('+passwordHash');
    expect(stored.isDeleted).toBe(true);
    expect(stored.name).toBe('Deleted member');
    expect(stored.email).toMatch(/^deleted-[a-f\d]+@removed\.skillswap\.local$/);
    expect(stored.rollNumber).toMatch(/^DLT/);
    expect(stored.bio).toBe('');
    expect(stored.skillsOffered).toHaveLength(0);
    expect(stored.passwordHash).toMatch(/^deleted-/);

    const oldAccess = await request(app).get('/api/v1/users/me').set('Cookie', accessCookie);
    expect(oldAccess.status).toBe(401);
    expect(oldAccess.body.error.code).toBe('UNAUTHENTICATED');

    const oldRefresh = await ajax(request(app).post('/api/v1/auth/refresh')).set(
      'Cookie',
      `ss_refresh=${refreshCookie}`,
    );
    expect(oldRefresh.status).toBe(401);

    const publicProfile = await second.agent.get(`/api/v1/users/${first.user.id}`);
    expect(publicProfile.status).toBe(404);
    expect(publicProfile.body.error.code).toBe('USER_NOT_FOUND');

    const login = await ajax(request(app).post('/api/v1/auth/login')).send({
      email: first.payload.email,
      password: first.payload.password,
    });
    expect(login.status).toBe(401);
    expect(login.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
