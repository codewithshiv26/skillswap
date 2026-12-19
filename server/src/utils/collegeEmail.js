const env = require('../config/env');

function isCollegeEmail(email) {
  if (typeof email !== 'string') {
    return false;
  }

  const normalized = email.trim().toLowerCase();
  const firstAt = normalized.indexOf('@');
  const lastAt = normalized.lastIndexOf('@');

  if (firstAt <= 0 || firstAt !== lastAt) {
    return false;
  }

  const domain = normalized.slice(lastAt + 1);
  return env.collegeEmailDomains.includes(domain);
}

module.exports = { isCollegeEmail };
