const Block = require('../models/Block');
const User = require('../models/User');
const { normalizeSkillSlug } = require('../utils/skillSlug');
const { toPublicUser } = require('../utils/serializers');

async function getBlockedUserIds(viewerId) {
  const blocks = await Block.find({
    $or: [{ blocker: viewerId }, { blocked: viewerId }],
  })
    .select('blocker blocked')
    .lean();

  return blocks.map((block) =>
    String(block.blocker) === String(viewerId) ? block.blocked : block.blocker,
  );
}

function baseUserFilter(viewerId, blockedIds = []) {
  return {
    _id: { $nin: [viewerId, ...blockedIds] },
    isDeleted: false,
    isDisabled: false,
    isVerified: true,
    'skillsOffered.0': { $exists: true },
  };
}

function buildMarketplaceFilter(req, blockedIds) {
  const { q, skill, branch, year, level, verifiedOnly } = req.query;
  const filter = baseUserFilter(req.user._id, blockedIds);

  if (q) {
    filter.$text = { $search: q };
  }
  if (branch) {
    filter.branch = branch;
  }
  if (year) {
    filter.year = year;
  }

  const elementMatch = {};
  if (skill) {
    const slug = normalizeSkillSlug(skill);
    elementMatch.slug = slug || '__no_match__';
  }
  if (level) {
    elementMatch.level = level;
  }
  if (verifiedOnly) {
    elementMatch.badge = 'Community Verified';
  }

  if (Object.keys(elementMatch).length > 0) {
    filter.skillsOffered = { $elemMatch: elementMatch };
  }

  return filter;
}

function buildMarketplaceSort(sort) {
  if (sort === 'rating') {
    return { averageRating: -1, reviewCount: -1, trustScore: -1, createdAt: -1 };
  }
  if (sort === 'newest') {
    return { createdAt: -1, trustScore: -1 };
  }
  return { trustScore: -1, averageRating: -1, reviewCount: -1, createdAt: -1 };
}

async function listMarketplace(req, res) {
  const { page, limit, sort } = req.query;
  const blockedIds = await getBlockedUserIds(req.user._id);
  const filter = buildMarketplaceFilter(req, blockedIds);

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort(buildMarketplaceSort(sort))
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return res.json({
    success: true,
    data: { items: users.map(toPublicUser) },
    meta: {
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    },
  });
}

function overlap(mine, theirs) {
  const theirSlugs = new Set((theirs || []).map((entry) => entry.slug));
  const seen = new Set();
  const matches = [];

  for (const entry of mine || []) {
    if (theirSlugs.has(entry.slug) && !seen.has(entry.slug)) {
      seen.add(entry.slug);
      matches.push({ slug: entry.slug, name: entry.name });
    }
  }

  return matches;
}

function findMatches(viewer, candidates) {
  const myOffered = viewer.skillsOffered || [];
  const myNeeded = viewer.skillsNeeded || [];
  const results = [];

  for (const candidate of candidates) {
    const theyTeachYou = overlap(myNeeded, candidate.skillsOffered);
    const youTeachThem = overlap(myOffered, candidate.skillsNeeded);

    if (theyTeachYou.length === 0 && youTeachThem.length === 0) {
      continue;
    }

    const isPerfect = theyTeachYou.length > 0 && youTeachThem.length > 0;
    const score = theyTeachYou.length * 2 + youTeachThem.length * 2 + (isPerfect ? 5 : 0);

    results.push({
      candidate,
      match: { theyTeachYou, youTeachThem, isPerfect, score },
    });
  }

  results.sort(
    (a, b) =>
      Number(b.match.isPerfect) - Number(a.match.isPerfect) ||
      b.match.score - a.match.score ||
      (b.candidate.trustScore || 0) - (a.candidate.trustScore || 0) ||
      (b.candidate.averageRating || 0) - (a.candidate.averageRating || 0) ||
      (b.candidate.reviewCount || 0) - (a.candidate.reviewCount || 0),
  );

  return results;
}

async function listMatches(req, res) {
  const { limit } = req.query;
  const blockedIds = await getBlockedUserIds(req.user._id);
  const candidates = await User.find(baseUserFilter(req.user._id, blockedIds))
    .select(
      'name avatarUrl branch year bio skillsOffered skillsNeeded trustScore averageRating reviewCount completedSwaps createdAt',
    )
    .lean();

  const matches = findMatches(req.user, candidates);

  return res.json({
    success: true,
    data: {
      items: matches.slice(0, limit).map(({ candidate, match }) => ({
        user: toPublicUser(candidate),
        match,
      })),
    },
    meta: { total: matches.length, limit },
  });
}

async function getInsights(_req, res) {
  const baseMatch = { isDeleted: false, isDisabled: false, isVerified: true };

  const [popularRows, wantedRows] = await Promise.all([
    User.aggregate([
      { $match: baseMatch },
      { $unwind: '$skillsOffered' },
      {
        $group: {
          _id: '$skillsOffered.slug',
          name: { $first: '$skillsOffered.name' },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, name: 1 } },
      { $limit: 8 },
    ]),
    User.aggregate([
      { $match: baseMatch },
      { $unwind: '$skillsNeeded' },
      {
        $group: {
          _id: '$skillsNeeded.slug',
          name: { $first: '$skillsNeeded.name' },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, name: 1 } },
      { $limit: 8 },
    ]),
  ]);

  const mapRows = (rows) =>
    rows.map((row) => ({ slug: row._id, name: row.name, count: row.count }));

  return res.json({
    success: true,
    data: {
      popularSkills: mapRows(popularRows),
      mostWantedSkills: mapRows(wantedRows),
    },
  });
}

module.exports = { listMarketplace, listMatches, getInsights };
