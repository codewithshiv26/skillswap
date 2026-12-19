const bcrypt = require('bcryptjs');
const User = require('../../src/models/User');
const { recalculateUserTrust } = require('../../src/utils/trust');
const { ajax, loginUser, nextStudent } = require('./auth');

async function createVerifiedUser(app, overrides = {}) {
  const { offered = [], needed = [], bio = '', avatarUrl = null, ...profileOverrides } = overrides;

  const base = nextStudent(profileOverrides);
  const passwordHash = await bcrypt.hash(base.password, 4);

  const created = await User.create({
    name: base.name,
    email: base.email,
    rollNumber: base.rollNumber,
    passwordHash,
    branch: base.branch,
    year: base.year,
    isVerified: true,
    bio,
    avatarUrl,
    skillsOffered: [],
    skillsNeeded: [],
  });

  await recalculateUserTrust(created._id);

  const { agent, response } = await loginUser(app, base.email, base.password);
  if (response.status !== 200) {
    throw new Error(`Login failed for test user: ${JSON.stringify(response.body)}`);
  }

  let user = response.body.data.user;

  if (offered.length > 0) {
    const offeredRes = await ajax(agent.put('/api/v1/users/me/skills/offered')).send({
      skills: offered,
    });
    if (offeredRes.status !== 200) {
      throw new Error(`Offered skills failed: ${JSON.stringify(offeredRes.body)}`);
    }
    user = offeredRes.body.data.user;
  }

  if (needed.length > 0) {
    const neededRes = await ajax(agent.put('/api/v1/users/me/skills/needed')).send({
      skills: needed,
    });
    if (neededRes.status !== 200) {
      throw new Error(`Needed skills failed: ${JSON.stringify(neededRes.body)}`);
    }
    user = neededRes.body.data.user;
  }

  return { agent, user, payload: base, loginResponse: response };
}

module.exports = { createVerifiedUser };
