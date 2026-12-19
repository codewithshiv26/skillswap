const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Skill = require('../models/Skill');
const demoUsers = require('../data/demoUsers');
const seedCatalog = require('./seedCatalog');
const { buildNeededSkillEntry, buildOfferedSkillEntry } = require('../utils/skills');
const { recalculateUserTrust } = require('../utils/trust');

const DEMO_PASSWORD = 'Password@123';
const ADMIN_PASSWORD = 'Admin@123';

function proofLinksFor(slug, hasProof) {
  if (!hasProof) {
    return [];
  }
  return [
    {
      label: 'GitHub / portfolio',
      url: `https://github.com/skillswap-demo/${slug}`,
    },
  ];
}

async function ensureSkill(slug, name, createdBy, skillBySlug) {
  if (skillBySlug.has(slug)) {
    return skillBySlug.get(slug);
  }

  let skill = await Skill.findOne({ slug });
  if (!skill) {
    try {
      skill = await Skill.create({
        name: name || slug,
        slug,
        aliases: [],
        category: 'Other',
        status: 'pending',
        isApproved: false,
        source: 'custom',
        createdBy,
      });
    } catch (error) {
      if (error?.code === 11000) {
        skill = await Skill.findOne({ slug });
      } else {
        throw error;
      }
    }
  }

  if (!skill) {
    throw new Error(`Could not resolve skill "${slug}"`);
  }

  skillBySlug.set(slug, skill);
  return skill;
}

async function seed() {
  if (env.isProduction && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
    throw new Error('Refusing to seed production without ALLOW_PRODUCTION_SEED=true');
  }

  await connectDB();

  const catalogSkills = await seedCatalog();
  const skillBySlug = new Map(catalogSkills.map((skill) => [skill.slug, skill]));
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, env.BCRYPT_ROUNDS);
  const adminPasswordHash = await bcrypt.hash(ADMIN_PASSWORD, env.BCRYPT_ROUNDS);

  const catalogSlugs = new Set(catalogSkills.map((skill) => skill.slug));

  for (const demo of demoUsers) {
    const customSlugs = new Set();
    const offeredEntries = [];
    for (const item of demo.offered) {
      if (!catalogSlugs.has(item.slug)) {
        customSlugs.add(item.slug);
      }
      const skill = await ensureSkill(item.slug, item.name, null, skillBySlug);
      offeredEntries.push(
        buildOfferedSkillEntry(skill, {
          level: item.level,
          proofLinks: proofLinksFor(item.slug, item.proof),
        }),
      );
    }

    const neededEntries = [];
    for (const item of demo.needed) {
      const normalized = typeof item === 'string' ? { slug: item } : item;
      if (!catalogSlugs.has(normalized.slug)) {
        customSlugs.add(normalized.slug);
      }
      const skill = await ensureSkill(normalized.slug, normalized.name, null, skillBySlug);
      neededEntries.push(buildNeededSkillEntry(skill));
    }

    const user = await User.findOneAndUpdate(
      { email: demo.email },
      {
        $set: {
          name: demo.name,
          email: demo.email,
          rollNumber: demo.rollNumber,
          passwordHash,
          passwordChangedAt: null,
          role: 'user',
          branch: demo.branch,
          year: demo.year,
          bio: demo.bio,
          avatarUrl: demo.avatarUrl || null,
          isVerified: true,
          isDisabled: false,
          disabledReason: null,
          disabledAt: null,
          isDeleted: false,
          deletedAt: null,
          otpHash: null,
          otpExpiresAt: null,
          otpAttempts: 0,
          otpLastSentAt: null,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          skillsOffered: offeredEntries,
          skillsNeeded: neededEntries,
          averageRating: 0,
          reviewCount: 0,
          completedSwaps: 0,
          noShowCount: 0,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    if (customSlugs.size > 0) {
      await Skill.updateMany(
        { slug: { $in: [...customSlugs] }, source: 'custom', createdBy: null },
        { $set: { createdBy: user._id } },
      );
    }

    await recalculateUserTrust(user._id);
  }

  const admin = await User.findOneAndUpdate(
    { email: 'admin@abes.ac.in' },
    {
      $set: {
        name: 'SkillSwap Admin',
        email: 'admin@abes.ac.in',
        rollNumber: 'ADMIN001',
        passwordHash: adminPasswordHash,
        passwordChangedAt: null,
        role: 'admin',
        branch: 'CSE-DS',
        year: 3,
        bio: 'SkillSwap moderator for reports, custom skills, and user safety.',
        avatarUrl: null,
        isVerified: true,
        isDisabled: false,
        disabledReason: null,
        disabledAt: null,
        isDeleted: false,
        deletedAt: null,
        otpHash: null,
        otpExpiresAt: null,
        otpAttempts: 0,
        otpLastSentAt: null,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        skillsOffered: [],
        skillsNeeded: [],
        averageRating: 0,
        reviewCount: 0,
        completedSwaps: 0,
        noShowCount: 0,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  await recalculateUserTrust(admin._id);

  console.log(
    `Seeded ${catalogSkills.length} catalog skills, ${demoUsers.length} demo users, and 1 admin.`,
  );
  console.log(`Demo login: ${demoUsers[0].email} / ${DEMO_PASSWORD}`);
  console.log(`Admin login: admin@abes.ac.in / ${ADMIN_PASSWORD}`);
}

seed()
  .then(async () => {
    await disconnectDB();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Seed failed', error);
    try {
      await disconnectDB();
    } catch {
      // Ignore disconnect errors while handling the seed failure.
    }
    process.exit(1);
  });
