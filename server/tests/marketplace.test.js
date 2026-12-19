const app = require('../src/app');
const Skill = require('../src/models/Skill');
const User = require('../src/models/User');
const seedCatalog = require('../src/scripts/seedCatalog');
const { ajax } = require('./helpers/auth');
const { createVerifiedUser } = require('./helpers/users');

beforeEach(async () => {
  await seedCatalog();
});

describe('skills API', () => {
  it('returns approved catalog skills, creates pending custom skills, and scopes pending skills to their creator', async () => {
    const first = await createVerifiedUser(app);
    const second = await createVerifiedUser(app);

    const reactSearch = await first.agent.get('/api/v1/skills?q=react');
    expect(reactSearch.status).toBe(200);
    expect(reactSearch.body.data.skills).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          slug: 'react',
          name: 'React',
          isApproved: true,
          unreviewed: false,
          source: 'catalog',
        }),
      ]),
    );

    const catalog = await first.agent.get('/api/v1/skills?limit=100');
    expect(catalog.status).toBe(200);
    expect(catalog.body.data.skills.length).toBeGreaterThanOrEqual(50);
    expect(catalog.body.data.skills.every((skill) => skill.isApproved)).toBe(true);

    const created = await ajax(first.agent.post('/api/v1/skills')).send({
      name: 'Quantum Juggling',
    });
    expect(created.status).toBe(200);
    expect(created.body.data.skill).toMatchObject({
      slug: 'quantum-juggling',
      name: 'Quantum Juggling',
      status: 'pending',
      isApproved: false,
      unreviewed: true,
      source: 'custom',
    });

    const ownerSearch = await first.agent.get('/api/v1/skills?q=quantum');
    expect(ownerSearch.body.data.skills.map((skill) => skill.slug)).toContain('quantum-juggling');

    const otherSearch = await second.agent.get('/api/v1/skills?q=quantum');
    expect(otherSearch.body.data.skills.map((skill) => skill.slug)).not.toContain(
      'quantum-juggling',
    );

    const alias = await ajax(second.agent.post('/api/v1/skills')).send({ name: 'ReactJS' });
    expect(alias.status).toBe(200);
    expect(alias.body.data.skill).toMatchObject({
      slug: 'react',
      isApproved: true,
      unreviewed: false,
    });
    expect(await Skill.countDocuments({ slug: 'react' })).toBe(1);

    const invalid = await ajax(first.agent.post('/api/v1/skills')).send({ name: '   ' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const invalidLimit = await first.agent.get('/api/v1/skills?limit=500');
    expect(invalidLimit.status).toBe(400);
    expect(invalidLimit.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('marketplace API', () => {
  async function buildMarketplaceFixture() {
    const viewer = await createVerifiedUser(app, {
      offered: [{ name: 'React', level: 'Advanced' }],
      needed: [{ name: 'Python' }],
    });

    const highTrust = await createVerifiedUser(app, {
      branch: 'CSE-DS',
      year: 3,
      bio: 'Frontend builder who enjoys teaching React and clean component patterns.',
      avatarUrl: 'https://cdn.example.com/high.png',
      offered: [
        {
          name: 'React',
          level: 'Advanced',
          proofLinks: [{ label: 'GitHub', url: 'https://github.com/demo/high-react' }],
        },
        { name: 'JavaScript', level: 'Advanced' },
      ],
      needed: [{ name: 'Data Structures' }],
    });

    const otherBranch = await createVerifiedUser(app, {
      branch: 'IT',
      year: 2,
      bio: 'Backend learner who teaches Python fundamentals with small exercises.',
      offered: [
        {
          name: 'Python',
          level: 'Beginner',
          proofLinks: [{ label: 'Notes', url: 'https://example.com/python-notes' }],
        },
      ],
      needed: [{ name: 'React' }],
    });

    const midTrust = await createVerifiedUser(app, {
      branch: 'CSE',
      year: 4,
      offered: [{ name: 'React', level: 'Beginner' }],
      needed: [{ name: 'Figma' }],
    });

    const disabled = await createVerifiedUser(app, {
      offered: [{ name: 'React', level: 'Advanced' }],
    });
    await User.updateOne({ _id: disabled.user.id }, { $set: { isDisabled: true } });

    return { viewer, highTrust, otherBranch, midTrust, disabled };
  }

  it('ranks by trust, excludes self and disabled users, and supports filters, search, and pagination', async () => {
    const { viewer, highTrust, otherBranch, midTrust, disabled } = await buildMarketplaceFixture();

    const list = await viewer.agent.get('/api/v1/marketplace');
    expect(list.status).toBe(200);
    const items = list.body.data.items;
    expect(items.length).toBe(3);
    expect(items.map((item) => item.name)).toEqual([
      highTrust.user.name,
      otherBranch.user.name,
      midTrust.user.name,
    ]);
    expect(items.map((item) => item.id)).not.toContain(viewer.user.id);
    expect(items.map((item) => item.id)).not.toContain(disabled.user.id);
    expect(items[0]).not.toHaveProperty('email');
    expect(items[0]).not.toHaveProperty('rollNumber');
    expect(items[0]).toHaveProperty('trustScore');
    expect(list.body.meta.pagination).toEqual({ page: 1, limit: 12, total: 3, totalPages: 1 });

    const bySkillAlias = await viewer.agent.get('/api/v1/marketplace?skill=ReactJS');
    expect(bySkillAlias.body.data.items.map((item) => item.name)).toEqual([
      highTrust.user.name,
      midTrust.user.name,
    ]);

    const beginnerReact = await viewer.agent.get('/api/v1/marketplace?skill=react&level=Beginner');
    expect(beginnerReact.body.data.items.map((item) => item.name)).toEqual([midTrust.user.name]);

    const itBranch = await viewer.agent.get('/api/v1/marketplace?branch=IT&year=2');
    expect(itBranch.body.data.items.map((item) => item.name)).toEqual([otherBranch.user.name]);

    const pythonSearch = await viewer.agent.get('/api/v1/marketplace?q=Python');
    expect(pythonSearch.status).toBe(200);
    expect(pythonSearch.body.data.items.map((item) => item.name)).toEqual([otherBranch.user.name]);

    await User.updateOne(
      { _id: highTrust.user.id },
      { $set: { 'skillsOffered.0.badge': 'Community Verified' } },
    );
    const verifiedOnly = await viewer.agent.get(
      '/api/v1/marketplace?skill=react&verifiedOnly=true',
    );
    expect(verifiedOnly.body.data.items.map((item) => item.name)).toEqual([highTrust.user.name]);

    const pageOne = await viewer.agent.get('/api/v1/marketplace?page=1&limit=2');
    expect(pageOne.body.data.items).toHaveLength(2);
    expect(pageOne.body.meta.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    const pageTwo = await viewer.agent.get('/api/v1/marketplace?page=2&limit=2');
    expect(pageTwo.body.data.items.map((item) => item.name)).toEqual([midTrust.user.name]);

    const newest = await viewer.agent.get('/api/v1/marketplace?sort=newest');
    expect(newest.status).toBe(200);
    expect(newest.body.data.items).toHaveLength(3);

    const invalidPage = await viewer.agent.get('/api/v1/marketplace?page=0');
    expect(invalidPage.status).toBe(400);
    expect(invalidPage.body.error.code).toBe('VALIDATION_ERROR');

    const invalidBranch = await viewer.agent.get('/api/v1/marketplace?branch=XYZ');
    expect(invalidBranch.status).toBe(400);
    expect(invalidBranch.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('suggests two-way overlaps, tags perfect matches, and filters out non-overlaps', async () => {
    const viewer = await createVerifiedUser(app, {
      offered: [{ name: 'React', level: 'Advanced' }],
      needed: [{ name: 'Python' }],
    });

    const perfect = await createVerifiedUser(app, {
      offered: [{ name: 'Python', level: 'Advanced' }],
      needed: [{ name: 'React' }],
    });
    const teachOnly = await createVerifiedUser(app, {
      offered: [{ name: 'Python', level: 'Intermediate' }],
      needed: [{ name: 'Figma' }],
    });
    const learnOnly = await createVerifiedUser(app, {
      offered: [{ name: 'Java', level: 'Advanced' }],
      needed: [{ name: 'React' }],
    });
    const noOverlap = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Advanced' }],
      needed: [{ name: 'Canva' }],
    });

    const response = await viewer.agent.get('/api/v1/marketplace/matches');
    expect(response.status).toBe(200);
    const items = response.body.data.items;

    expect(items).toHaveLength(3);
    expect(items[0].user.id).toBe(perfect.user.id);
    expect(items[0].match).toEqual({
      theyTeachYou: [{ slug: 'python', name: 'Python' }],
      youTeachThem: [{ slug: 'react', name: 'React' }],
      isPerfect: true,
      score: 9,
    });

    const byId = new Map(items.map((item) => [item.user.id, item.match]));
    expect(byId.get(teachOnly.user.id)).toMatchObject({
      isPerfect: false,
      score: 2,
      theyTeachYou: [{ slug: 'python', name: 'Python' }],
      youTeachThem: [],
    });
    expect(byId.get(learnOnly.user.id)).toMatchObject({
      isPerfect: false,
      score: 2,
      theyTeachYou: [],
      youTeachThem: [{ slug: 'react', name: 'React' }],
    });
    expect(byId.has(noOverlap.user.id)).toBe(false);
    expect(items.map((item) => item.user.id)).not.toContain(viewer.user.id);
    expect(response.body.meta.total).toBe(3);

    const limited = await viewer.agent.get('/api/v1/marketplace/matches?limit=1');
    expect(limited.body.data.items).toHaveLength(1);
    expect(limited.body.data.items[0].user.id).toBe(perfect.user.id);
    expect(limited.body.meta).toMatchObject({ total: 3, limit: 1 });
  });

  it('aggregates popular and most-wanted skills', async () => {
    await createVerifiedUser(app, {
      offered: [{ name: 'JavaScript', level: 'Intermediate' }],
      needed: [{ name: 'SQL' }],
    });
    await createVerifiedUser(app, {
      offered: [
        { name: 'React', level: 'Advanced' },
        { name: 'Python', level: 'Intermediate' },
      ],
      needed: [{ name: 'Data Structures' }],
    });
    await createVerifiedUser(app, {
      offered: [{ name: 'React', level: 'Intermediate' }],
      needed: [{ name: 'Python' }],
    });
    const third = await createVerifiedUser(app, {
      offered: [{ name: 'Figma', level: 'Advanced' }],
      needed: [{ name: 'Python' }],
    });

    const response = await third.agent.get('/api/v1/marketplace/insights');
    expect(response.status).toBe(200);
    expect(response.body.data.popularSkills[0]).toEqual({
      slug: 'react',
      name: 'React',
      count: 2,
    });
    expect(response.body.data.mostWantedSkills[0]).toEqual({
      slug: 'python',
      name: 'Python',
      count: 2,
    });
    expect(response.body.data.mostWantedSkills).toEqual(
      expect.arrayContaining([expect.objectContaining({ slug: 'sql', count: 1 })]),
    );
  });
});
