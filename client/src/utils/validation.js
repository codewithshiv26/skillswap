const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLL_NUMBER_PATTERN = /^[A-Za-z0-9/-]{4,20}$/;

export function validateEmail(value) {
  const email = (value || '').trim();
  if (!email) {
    return 'Email is required';
  }
  if (!EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address';
  }
  return '';
}

export function validatePassword(value) {
  if (!value) {
    return 'Password is required';
  }
  if (value.length < 8) {
    return 'Use at least 8 characters';
  }
  if (value.length > 72) {
    return 'Use at most 72 characters';
  }
  if (!/[a-z]/.test(value)) {
    return 'Add a lowercase letter';
  }
  if (!/[A-Z]/.test(value)) {
    return 'Add an uppercase letter';
  }
  if (!/[0-9]/.test(value)) {
    return 'Add a number';
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    return 'Add a special character';
  }
  return '';
}

export function validateRollNumber(value) {
  const rollNumber = (value || '').trim();
  if (!rollNumber) {
    return 'Roll number is required';
  }
  if (!ROLL_NUMBER_PATTERN.test(rollNumber)) {
    return 'Use 4-20 letters, numbers, / or -';
  }
  return '';
}

export function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  const apiError = error?.response?.data?.error;
  if (!apiError) {
    return fallback;
  }
  if (apiError.details?.length) {
    return `${apiError.message}: ${apiError.details[0].message}`;
  }
  return apiError.message || fallback;
}

export function getFieldErrors(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) {
    return {};
  }

  return details.reduce((errors, issue) => {
    const field = issue.path?.split('.')[0];
    if (field && !errors[field]) {
      errors[field] = issue.message;
    }
    return errors;
  }, {});
}
