const BRANCHES = ['CSE', 'CSE-DS', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'Other'];
const YEARS = [1, 2, 3, 4];
const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const SKILL_BADGES = ['Self-declared', 'Proof added', 'Community Verified'];
const ROLES = ['user', 'admin'];
const SKILL_STATUSES = ['approved', 'pending', 'rejected'];
const SKILL_SOURCES = ['catalog', 'custom'];
const SWAP_STATUSES = ['pending', 'accepted', 'scheduled', 'completed', 'cancelled', 'no-show'];
const SWAP_ACTIVE_STATUSES = ['pending', 'accepted', 'scheduled'];
const CLOSURE_REASONS = ['rejected', 'cancelled_by_requester', 'cancelled_by_recipient'];
const CHAT_ENABLED_STATUSES = ['accepted', 'scheduled', 'completed'];
const REPORT_CATEGORIES = ['harassment', 'spam', 'inappropriate', 'no_show', 'other'];
const REPORT_STATUSES = ['open', 'reviewed', 'dismissed', 'actioned'];
const CHAT_SAFETY_NOTICE =
  'Keep it safe: never share OTPs, passwords, phone numbers, or financial details. Meet in public campus spaces.';

module.exports = {
  BRANCHES,
  YEARS,
  SKILL_LEVELS,
  SKILL_BADGES,
  ROLES,
  SKILL_STATUSES,
  SKILL_SOURCES,
  SWAP_STATUSES,
  SWAP_ACTIVE_STATUSES,
  CLOSURE_REASONS,
  CHAT_ENABLED_STATUSES,
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  CHAT_SAFETY_NOTICE,
};
