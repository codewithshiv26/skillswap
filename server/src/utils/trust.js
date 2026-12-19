const User = require('../models/User');

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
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

module.exports = { computeTrust, recalculateUserTrust, round2 };
