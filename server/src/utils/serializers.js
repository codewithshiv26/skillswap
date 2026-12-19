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

function serializeParticipant(value) {
  if (!value) {
    return null;
  }
  if (typeof value === 'object' && value.name !== undefined) {
    return toUserSummary(value);
  }
  return {
    id: idOf(value),
    name: null,
    avatarUrl: null,
    branch: null,
    year: null,
  };
}

function serializeSkillSnapshot(snapshot = {}) {
  return {
    skillId: idOf(snapshot.skill),
    slug: snapshot.slug || '',
    name: snapshot.name || '',
  };
}

function toSwapDto(swap, viewerId) {
  const requesterId = idOf(swap.requester);
  const recipientId = idOf(swap.recipient);
  const viewer = viewerId ? String(viewerId) : null;
  const confirmations = (swap.completion?.confirmations || []).map((id) => idOf(id));
  const otherId = viewer === requesterId ? recipientId : requesterId;

  return {
    id: idOf(swap),
    requester: serializeParticipant(swap.requester),
    recipient: serializeParticipant(swap.recipient),
    requestedSkill: serializeSkillSnapshot(swap.requestedSkill),
    offeredSkill: serializeSkillSnapshot(swap.offeredSkill),
    message: swap.message,
    expectedSessions: swap.expectedSessions,
    sessionDurationMinutes: swap.sessionDurationMinutes,
    status: swap.status,
    closureReason: swap.closureReason || null,
    scheduledAt: swap.scheduledAt || null,
    acceptedAt: swap.acceptedAt || null,
    rejectedAt: swap.rejectedAt || null,
    cancelledAt: swap.cancelledAt || null,
    cancelledBy: swap.cancelledBy ? idOf(swap.cancelledBy) : null,
    completedAt: swap.completedAt || null,
    completion: {
      confirmations,
      firstConfirmedAt: swap.completion?.firstConfirmedAt || null,
      secondConfirmedAt: swap.completion?.secondConfirmedAt || null,
      autoResolveAt: swap.completion?.autoResolveAt || null,
      autoResolved: Boolean(swap.completion?.autoResolved),
      confirmedByMe: viewer ? confirmations.includes(viewer) : false,
      confirmedByOther: otherId ? confirmations.includes(otherId) : false,
    },
    noShow: swap.noShow
      ? {
          reportedBy: idOf(swap.noShow.reportedBy),
          reportedUser: idOf(swap.noShow.reportedUser),
          reason: swap.noShow.reason || '',
        }
      : null,
    noShowReportedAt: swap.noShowReportedAt || null,
    viewerRole: viewer === requesterId ? 'requester' : viewer === recipientId ? 'recipient' : null,
    createdAt: swap.createdAt,
    updatedAt: swap.updatedAt,
  };
}

function toMessageDto(message, senderDoc = null) {
  const senderValue = senderDoc || message.sender;
  const sender =
    senderValue && typeof senderValue === 'object' && senderValue.name !== undefined
      ? toUserSummary(senderValue)
      : { id: idOf(senderValue), name: null, avatarUrl: null, branch: null, year: null };

  return {
    id: idOf(message),
    swapId: idOf(message.swap),
    sender,
    body: message.body,
    readBy: (message.readBy || []).map((id) => idOf(id)),
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  };
}

function toBlockDto(block) {
  return {
    id: idOf(block),
    user: serializeParticipant(block.blocked),
    createdAt: block.createdAt,
  };
}

function toReportDto(report, { includePeople = false } = {}) {
  const result = {
    id: idOf(report),
    category: report.category,
    description: report.description,
    status: report.status,
    adminNote: report.adminNote || '',
    swapId: report.swap ? idOf(report.swap) : null,
    messageId: report.message ? idOf(report.message) : null,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };

  if (includePeople) {
    result.reporter = serializeParticipant(report.reporter);
    result.reportedUser = serializeParticipant(report.reportedUser);
    result.reviewedBy = report.reviewedBy ? serializeParticipant(report.reviewedBy) : null;
    result.reviewedAt = report.reviewedAt || null;
  }

  return result;
}

function toReviewDto(review) {
  const created = review.createdAt ? new Date(review.createdAt) : null;
  const editableUntil = created ? new Date(created.getTime() + 24 * 60 * 60 * 1000) : null;

  return {
    id: idOf(review),
    swapId: idOf(review.swap),
    reviewer: serializeParticipant(review.reviewer),
    reviewee: serializeParticipant(review.reviewee),
    rating: review.rating,
    text: review.text,
    skillSlug: review.skillSlug,
    editedAt: review.editedAt || null,
    isEdited: Boolean(review.editedAt),
    editableUntil,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

function toAdminUserDto(user) {
  return {
    id: idOf(user),
    name: user.name,
    email: user.email,
    rollNumber: user.rollNumber,
    role: user.role,
    branch: user.branch,
    year: user.year,
    isDisabled: Boolean(user.isDisabled),
    disabledReason: user.disabledReason || null,
    disabledAt: user.disabledAt || null,
    isDeleted: Boolean(user.isDeleted),
    trustScore: round2(user.trustScore || 0),
    createdAt: user.createdAt,
  };
}

function toAdminSkillDto(skill) {
  return {
    id: idOf(skill),
    name: skill.name,
    slug: skill.slug,
    aliases: skill.aliases || [],
    category: skill.category || 'Other',
    status: skill.status,
    isApproved: Boolean(skill.isApproved),
    source: skill.source,
    createdAt: skill.createdAt,
    createdBy: serializeParticipant(skill.createdBy),
  };
}

module.exports = {
  idOf,
  toPrivateUser,
  toPublicUser,
  toUserSummary,
  toSwapDto,
  toMessageDto,
  toBlockDto,
  toReportDto,
  toReviewDto,
  toAdminUserDto,
  toAdminSkillDto,
  ratingFields,
  serializeOfferedSkills,
  serializeNeededSkills,
};
