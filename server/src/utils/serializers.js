const { round2 } = require('./trust');

function idOf(value) {
  if (!value) {
    return null;
  }
  if (typeof value === 'string') {
    return value;
  }
  return String(value._id || value.id || value);
}

function serializeProofLinks(proofLinks = []) {
  return proofLinks.map((link) => ({
    label: link.label || '',
    url: link.url,
  }));
}

function serializeSkillStats(stats = {}) {
  return {
    completedSwaps: stats.completedSwaps || 0,
    ratingCount: stats.ratingCount || 0,
    ratingSum: stats.ratingSum || 0,
    averageRating: round2(stats.averageRating || 0),
  };
}

function serializeOfferedSkills(user) {
  return (user.skillsOffered || []).map((entry) => ({
    skillId: idOf(entry.skill),
    slug: entry.slug,
    name: entry.name,
    level: entry.level,
    proofLinks: serializeProofLinks(entry.proofLinks),
    badge: entry.badge,
    unreviewed: Boolean(entry.unreviewed),
    stats: serializeSkillStats(entry.stats),
  }));
}

function serializeNeededSkills(user) {
  return (user.skillsNeeded || []).map((entry) => ({
    skillId: idOf(entry.skill),
    slug: entry.slug,
    name: entry.name,
    unreviewed: Boolean(entry.unreviewed),
  }));
}

function ratingFields(user) {
  const reviewCount = user.reviewCount || 0;
  return {
    averageRating: reviewCount > 0 ? round2(user.averageRating || 0) : null,
    reviewCount,
    ratingLabel: reviewCount === 0 ? 'New member' : null,
  };
}

function serializeTrustBreakdown(breakdown = {}) {
  return {
    email: breakdown.email || 0,
    profile: breakdown.profile || 0,
    proofs: breakdown.proofs || 0,
    swaps: breakdown.swaps || 0,
    rating: round2(breakdown.rating || 0),
    reviewCount: breakdown.reviewCount || 0,
    noShowPenalty: breakdown.noShowPenalty || 0,
  };
}

function toPrivateUser(user) {
  return {
    id: idOf(user),
    name: user.name,
    email: user.email,
    rollNumber: user.rollNumber,
    role: user.role,
    branch: user.branch,
    year: user.year,
    bio: user.bio || '',
    avatarUrl: user.avatarUrl || null,
    isVerified: Boolean(user.isVerified),
    skillsOffered: serializeOfferedSkills(user),
    skillsNeeded: serializeNeededSkills(user),
    ...ratingFields(user),
    completedSwaps: user.completedSwaps || 0,
    noShowCount: user.noShowCount || 0,
    trustScore: round2(user.trustScore || 0),
    trustBreakdown: serializeTrustBreakdown(user.trustBreakdown),
    createdAt: user.createdAt,
  };
}

function toPublicUser(user) {
  if (user.isDeleted) {
    return {
      id: idOf(user),
      name: 'Deleted member',
      branch: null,
      year: null,
      bio: '',
      avatarUrl: null,
      skillsOffered: [],
      skillsNeeded: [],
      averageRating: null,
      reviewCount: 0,
      ratingLabel: 'New member',
      completedSwaps: 0,
      trustScore: 0,
    };
  }

  return {
    id: idOf(user),
    name: user.name,
    branch: user.branch,
    year: user.year,
    bio: user.bio || '',
    avatarUrl: user.avatarUrl || null,
    skillsOffered: serializeOfferedSkills(user),
    skillsNeeded: serializeNeededSkills(user),
    ...ratingFields(user),
    completedSwaps: user.completedSwaps || 0,
    trustScore: round2(user.trustScore || 0),
    createdAt: user.createdAt,
  };
}

function toUserSummary(user) {
  if (!user) {
    return null;
  }

  const deleted = Boolean(user.isDeleted);
  return {
    id: idOf(user),
    name: deleted ? 'Deleted member' : user.name,
    avatarUrl: deleted ? null : user.avatarUrl || null,
    branch: deleted ? null : user.branch,
    year: deleted ? null : user.year,
  };
}

module.exports = {
  idOf,
  toPrivateUser,
  toPublicUser,
  toUserSummary,
  ratingFields,
  serializeOfferedSkills,
  serializeNeededSkills,
};
