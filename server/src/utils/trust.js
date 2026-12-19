const User = require('../models/User');
const Swap = require('../models/Swap');
const Review = require('../models/Review');

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function calculateSkillBadge(stats = {}, proofLinks = []) {
  if (stats.completedSwaps >= 3 && stats.ratingCount > 0 && stats.averageRating >= 4) {
    return 'Community Verified';
  }
  if (proofLinks.length > 0) {
    return 'Proof added';
  }
  return 'Self-declared';
}

function computeTrust(user) {
  const offered = Array.isArray(user.skillsOffered) ? user.skillsOffered : [];
  const needed = Array.isArray(user.skillsNeeded) ? user.skillsNeeded : [];
  const totalProofLinks = offered.reduce(
    (total, entry) => total + (Array.isArray(entry.proofLinks) ? entry.proofLinks.length : 0),
    0,
  );

  const email = user.isVerified ? 5 : 0;
  let profile = 0;
  if ((user.bio || '').trim().length >= 20) profile += 2;
  if (user.avatarUrl) profile += 1;
  if (offered.length >= 1) profile += 1;
  if (needed.length >= 1) profile += 1;

  const proofs = Math.min(totalProofLinks, 3) * 5;
  const completedSwaps = user.completedSwaps || 0;
  const swaps = Math.min(completedSwaps, 10) * 2.5;

  const reviewCount = user.reviewCount || 0;
  const averageRating = user.averageRating || 0;
  const bayesian = (averageRating * reviewCount + 3.5 * 3) / (reviewCount + 3);
  const rating = reviewCount > 0 ? 35 * (bayesian / 5) : 0;
  const reviewCountPoints = Math.min(reviewCount, 5) * 3;
  const noShowPenalty = Math.min(user.noShowCount || 0, 5) * 5;

  const raw = email + profile + proofs + swaps + rating + reviewCountPoints - noShowPenalty;
  const score = round2(Math.min(100, Math.max(0, raw)));

  return {
    score,
    breakdown: {
      email,
      profile,
      proofs,
      swaps,
      rating: round2(rating),
      reviewCount: reviewCountPoints,
      noShowPenalty,
    },
  };
}

async function recalculateUserTrust(userId) {
  const user = await User.findById(userId);
  if (!user) {
    return null;
  }

  const { score, breakdown } = computeTrust(user);
  user.trustScore = score;
  user.trustBreakdown = breakdown;
  await user.save();
  return user;
}

async function recalculateUserStats(userId) {
  const user = await User.findById(userId);
  if (!user) {
    return null;
  }

  const id = user._id;
  const [completedSwaps, noShowCount, taughtRows, reviews] = await Promise.all([
    Swap.countDocuments({
      status: 'completed',
      $or: [{ requester: id }, { recipient: id }],
    }),
    Swap.countDocuments({ status: 'no-show', 'noShow.reportedUser': id }),
    Swap.aggregate([
      {
        $match: {
          status: 'completed',
          $or: [{ requester: id }, { recipient: id }],
        },
      },
      {
        $project: {
          taughtSlug: {
            $cond: [{ $eq: ['$requester', id] }, '$offeredSkill.slug', '$requestedSkill.slug'],
          },
        },
      },
      { $group: { _id: '$taughtSlug', count: { $sum: 1 } } },
    ]),
    Review.find({ reviewee: id }).select('rating skillSlug').lean(),
  ]);

  const taughtBySlug = new Map(taughtRows.map((row) => [row._id, row.count]));
  user.completedSwaps = completedSwaps;
  user.noShowCount = noShowCount;
  user.reviewCount = reviews.length;
  user.averageRating =
    reviews.length > 0
      ? round2(reviews.reduce((total, review) => total + review.rating, 0) / reviews.length)
      : 0;

  for (const entry of user.skillsOffered) {
    const skillReviews = reviews.filter((review) => review.skillSlug === entry.slug);
    const skillRatingSum = skillReviews.reduce((total, review) => total + review.rating, 0);
    entry.stats = {
      completedSwaps: taughtBySlug.get(entry.slug) || 0,
      ratingCount: skillReviews.length,
      ratingSum: skillRatingSum,
      averageRating: skillReviews.length > 0 ? round2(skillRatingSum / skillReviews.length) : 0,
    };
    entry.badge = calculateSkillBadge(entry.stats, entry.proofLinks || []);
  }

  const { score, breakdown } = computeTrust(user);
  user.trustScore = score;
  user.trustBreakdown = breakdown;
  await user.save();
  return user;
}

module.exports = {
  computeTrust,
  recalculateUserTrust,
  recalculateUserStats,
  calculateSkillBadge,
  round2,
};
