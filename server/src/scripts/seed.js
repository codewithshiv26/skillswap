const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Skill = require('../models/Skill');
const Swap = require('../models/Swap');
const Message = require('../models/Message');
const Review = require('../models/Review');
const demoUsers = require('../data/demoUsers');
const seedCatalog = require('./seedCatalog');
const { buildNeededSkillEntry, buildOfferedSkillEntry } = require('../utils/skills');
const { recalculateUserStats, recalculateUserTrust } = require('../utils/trust');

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
  const seededUsers = new Map();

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
    seededUsers.set(demo.email, user);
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

  const now = Date.now();
  const daysFromNow = (days) => new Date(now + days * 24 * 60 * 60 * 1000);

  async function upsertSwap({
    requesterEmail,
    recipientEmail,
    requestedSkillSlug,
    offeredSkillSlug,
    message,
    expectedSessions,
    sessionDurationMinutes,
    status,
    scheduledAt = null,
    acceptedAt = null,
    completedAt = null,
  }) {
    const requester = seededUsers.get(requesterEmail);
    const recipient = seededUsers.get(recipientEmail);
    if (!requester || !recipient) {
      return;
    }

    const requestedEntry = recipient.skillsOffered.find(
      (entry) => entry.slug === requestedSkillSlug,
    );
    const offeredEntry = requester.skillsOffered.find((entry) => entry.slug === offeredSkillSlug);
    if (!requestedEntry || !offeredEntry) {
      return;
    }

    const completed = status === 'completed';
    const fields = {
      requester: requester._id,
      recipient: recipient._id,
      requestedSkill: {
        skill: requestedEntry.skill,
        slug: requestedEntry.slug,
        name: requestedEntry.name,
      },
      offeredSkill: {
        skill: offeredEntry.skill,
        slug: offeredEntry.slug,
        name: offeredEntry.name,
      },
      message,
      expectedSessions,
      sessionDurationMinutes,
      status,
      closureReason: null,
      scheduledAt,
      acceptedAt,
      rejectedAt: null,
      cancelledAt: null,
      cancelledBy: null,
      completedAt,
      completion: {
        confirmations: completed ? [requester._id, recipient._id] : [],
        firstConfirmedAt: completed ? completedAt : null,
        secondConfirmedAt: completed ? completedAt : null,
        autoResolveAt: null,
        autoResolved: false,
      },
      noShow: null,
      noShowReportedAt: null,
      flaggedForAdmin: false,
      flagReason: null,
    };

    const saved = await Swap.findOneAndUpdate(
      {
        requester: requester._id,
        recipient: recipient._id,
        'requestedSkill.slug': requestedSkillSlug,
        'offeredSkill.slug': offeredSkillSlug,
      },
      { $set: fields },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return saved;
  }

  await upsertSwap({
    requesterEmail: 'rohan.mehta@abes.ac.in',
    recipientEmail: 'aditi.verma@abes.ac.in',
    requestedSkillSlug: 'react',
    offeredSkillSlug: 'data-structures-and-algorithms',
    message:
      'Can we swap DSA problem-solving for React component practice? I have four sessions in mind.',
    expectedSessions: 4,
    sessionDurationMinutes: 60,
    status: 'pending',
  });
  const aditiRiyaSwap = await upsertSwap({
    requesterEmail: 'aditi.verma@abes.ac.in',
    recipientEmail: 'riya.sen@abes.ac.in',
    requestedSkillSlug: 'system-design',
    offeredSkillSlug: 'react',
    message: 'I can help you build React projects if you walk me through system design basics.',
    expectedSessions: 3,
    sessionDurationMinutes: 90,
    status: 'scheduled',
    acceptedAt: daysFromNow(-1),
    scheduledAt: daysFromNow(2),
  });
  const simranMeeraSwap = await upsertSwap({
    requesterEmail: 'simran.kaur@abes.ac.in',
    recipientEmail: 'meera.nair@abes.ac.in',
    requestedSkillSlug: 'figma',
    offeredSkillSlug: 'html-and-css',
    message: 'Let us trade Figma layouts for HTML and CSS fundamentals over three sessions.',
    expectedSessions: 3,
    sessionDurationMinutes: 60,
    status: 'accepted',
    acceptedAt: daysFromNow(-1),
  });
  await upsertSwap({
    requesterEmail: 'dev.patel@abes.ac.in',
    recipientEmail: 'rohan.mehta@abes.ac.in',
    requestedSkillSlug: 'data-structures-and-algorithms',
    offeredSkillSlug: 'python',
    message: 'I want to strengthen my DSA in exchange for Python and notebook basics.',
    expectedSessions: 4,
    sessionDurationMinutes: 45,
    status: 'pending',
  });
  const kabirNeelSwap = await upsertSwap({
    requesterEmail: 'kabir.singh@abes.ac.in',
    recipientEmail: 'neel.bhatt@abes.ac.in',
    requestedSkillSlug: 'aws',
    offeredSkillSlug: 'nodejs',
    message: 'I will walk you through Node.js APIs if you show me how to deploy on AWS.',
    expectedSessions: 3,
    sessionDurationMinutes: 60,
    status: 'completed',
    acceptedAt: daysFromNow(-5),
    scheduledAt: daysFromNow(-3),
    completedAt: daysFromNow(-2),
  });
  const rohanAditiSwap = await upsertSwap({
    requesterEmail: 'rohan.mehta@abes.ac.in',
    recipientEmail: 'aditi.verma@abes.ac.in',
    requestedSkillSlug: 'react',
    offeredSkillSlug: 'cpp',
    message: 'I want to learn React for my project in exchange for C++ fundamentals.',
    expectedSessions: 4,
    sessionDurationMinutes: 60,
    status: 'completed',
    acceptedAt: daysFromNow(-12),
    scheduledAt: daysFromNow(-10),
    completedAt: daysFromNow(-9),
  });
  const devAditiSwap = await upsertSwap({
    requesterEmail: 'dev.patel@abes.ac.in',
    recipientEmail: 'aditi.verma@abes.ac.in',
    requestedSkillSlug: 'react',
    offeredSkillSlug: 'python',
    message: 'Let us trade React frontend lessons for Python and notebook basics.',
    expectedSessions: 3,
    sessionDurationMinutes: 60,
    status: 'completed',
    acceptedAt: daysFromNow(-11),
    scheduledAt: daysFromNow(-8),
    completedAt: daysFromNow(-7),
  });
  const simranAditiSwap = await upsertSwap({
    requesterEmail: 'simran.kaur@abes.ac.in',
    recipientEmail: 'aditi.verma@abes.ac.in',
    requestedSkillSlug: 'react',
    offeredSkillSlug: 'html-and-css',
    message: 'I can help with CSS layouts if you teach me React state and hooks.',
    expectedSessions: 3,
    sessionDurationMinutes: 60,
    status: 'completed',
    acceptedAt: daysFromNow(-10),
    scheduledAt: daysFromNow(-7),
    completedAt: daysFromNow(-6),
  });

  async function upsertSeedMessage({ swap, senderEmail, body, readByBoth = true }) {
    if (!swap) {
      return;
    }
    const sender = seededUsers.get(senderEmail);
    if (!sender) {
      return;
    }
    const readBy = readByBoth ? [swap.requester, swap.recipient] : [sender._id];
    await Message.findOneAndUpdate(
      { swap: swap._id, sender: sender._id, body },
      { $setOnInsert: { swap: swap._id, sender: sender._id, body, readBy } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  await upsertSeedMessage({
    swap: aditiRiyaSwap,
    senderEmail: 'riya.sen@abes.ac.in',
    body: 'Hi Aditi! I can walk you through system design basics over three sessions.',
  });
  await upsertSeedMessage({
    swap: aditiRiyaSwap,
    senderEmail: 'aditi.verma@abes.ac.in',
    body: 'Perfect. I will bring my React project so we can trade feedback as we go.',
  });
  await upsertSeedMessage({
    swap: aditiRiyaSwap,
    senderEmail: 'riya.sen@abes.ac.in',
    body: 'Thursday 5 pm works for me. Shall we meet in the library?',
    readByBoth: false,
  });
  await upsertSeedMessage({
    swap: simranMeeraSwap,
    senderEmail: 'simran.kaur@abes.ac.in',
    body: 'Excited to swap HTML/CSS fundamentals for Figma layout tips!',
  });
  await upsertSeedMessage({
    swap: kabirNeelSwap,
    senderEmail: 'kabir.singh@abes.ac.in',
    body: 'Thanks for the AWS walkthrough, the deployment worked on the first try!',
  });
  await upsertSeedMessage({
    swap: kabirNeelSwap,
    senderEmail: 'neel.bhatt@abes.ac.in',
    body: 'Node APIs made much more sense after your notes. Happy to help again.',
  });

  async function upsertSeedReview({ swap, reviewerEmail, rating, text }) {
    if (!swap) {
      return;
    }
    const reviewer = seededUsers.get(reviewerEmail);
    if (!reviewer) {
      return;
    }
    const isRequester = String(swap.requester) === String(reviewer._id);
    const reviewee = isRequester ? swap.recipient : swap.requester;
    const skillSlug = isRequester ? swap.requestedSkill.slug : swap.offeredSkill.slug;

    await Review.findOneAndUpdate(
      { swap: swap._id, reviewer: reviewer._id },
      {
        $set: {
          reviewee,
          rating,
          text,
          skillSlug,
          editedAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  await upsertSeedReview({
    swap: kabirNeelSwap,
    reviewerEmail: 'kabir.singh@abes.ac.in',
    rating: 5,
    text: 'Neel explained AWS hosting clearly and stayed patient through every step.',
  });
  await upsertSeedReview({
    swap: kabirNeelSwap,
    reviewerEmail: 'neel.bhatt@abes.ac.in',
    rating: 5,
    text: 'Kabir turned Node.js APIs into practical examples I could reuse right away.',
  });
  await upsertSeedReview({
    swap: rohanAditiSwap,
    reviewerEmail: 'rohan.mehta@abes.ac.in',
    rating: 5,
    text: 'Aditi made React hooks finally click with small, well-paced examples.',
  });
  await upsertSeedReview({
    swap: rohanAditiSwap,
    reviewerEmail: 'aditi.verma@abes.ac.in',
    rating: 5,
    text: 'Rohan broke C++ pointers and STL basics into simple steps.',
  });
  await upsertSeedReview({
    swap: devAditiSwap,
    reviewerEmail: 'dev.patel@abes.ac.in',
    rating: 5,
    text: 'Aditi reviewed my React components and showed me cleaner state patterns.',
  });
  await upsertSeedReview({
    swap: devAditiSwap,
    reviewerEmail: 'aditi.verma@abes.ac.in',
    rating: 5,
    text: 'Dev explained Python notebooks and ML basics with real datasets.',
  });
  await upsertSeedReview({
    swap: simranAditiSwap,
    reviewerEmail: 'simran.kaur@abes.ac.in',
    rating: 4,
    text: 'Aditi tailored React examples to my HTML/CSS background and answered every doubt.',
  });
  await upsertSeedReview({
    swap: simranAditiSwap,
    reviewerEmail: 'aditi.verma@abes.ac.in',
    rating: 5,
    text: 'Simran shared practical CSS layout tricks that improved my projects immediately.',
  });

  for (const user of seededUsers.values()) {
    await recalculateUserStats(user._id);
  }

  console.log(
    `Seeded ${catalogSkills.length} catalog skills, ${demoUsers.length} demo users, 1 admin, 8 demo swaps, 6 demo messages, and 8 demo reviews.`,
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
