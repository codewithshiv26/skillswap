const request = require('supertest');
const mailer = require('../../src/utils/mailer');

const AJAX_HEADERS = { 'X-Requested-With': 'XMLHttpRequest' };
let studentCounter = 0;

function createMailbox() {
  const mailbox = {
    otpByEmail: new Map(),
    resetByEmail: new Map(),
  };

  jest.spyOn(mailer, 'sendOtpEmail').mockImplementation(async ({ to, otp }) => {
    mailbox.otpByEmail.set(to.toLowerCase(), otp);
  });
  jest.spyOn(mailer, 'sendPasswordResetEmail').mockImplementation(async ({ to, resetUrl }) => {
    mailbox.resetByEmail.set(to.toLowerCase(), resetUrl);
  });

  return mailbox;
}

function nextStudent(overrides = {}) {
  studentCounter += 1;
  const unique = `${Date.now()}${studentCounter}`;
  return {
    name: `Student ${studentCounter}`,
    email: `student${unique}@abes.ac.in`,
    password: 'Password@123',
    rollNumber: `23CSDS${String(studentCounter).padStart(4, '0')}${String(Date.now()).slice(-3)}`,
    branch: 'CSE-DS',
    year: 3,
    ...overrides,
  };
}

function getSetCookies(response) {
  return response.headers['set-cookie'] || [];
}

function cookieValue(response, name) {
  const cookie = getSetCookies(response).find((entry) => entry.startsWith(`${name}=`));
  if (!cookie) {
    return null;
  }
  return cookie.split(';')[0].slice(name.length + 1);
}

function cookieHeader(response, name) {
  const value = cookieValue(response, name);
  return value ? `${name}=${value}` : null;
}

function ajax(requestBuilder) {
  return requestBuilder.set(AJAX_HEADERS);
}

async function registerUser(app, mailbox, overrides = {}) {
  const payload = nextStudent(overrides);
  const response = await ajax(request(app).post('/api/v1/auth/register')).send(payload);
  return { payload, response };
}

async function registerAndVerify(app, mailbox, overrides = {}) {
  const { payload, response } = await registerUser(app, mailbox, overrides);
  if (response.status !== 201) {
    throw new Error(`Registration failed: ${JSON.stringify(response.body)}`);
  }

  const otp = mailbox.otpByEmail.get(payload.email.toLowerCase());
  const agent = request.agent(app);
  const verifyRes = await ajax(agent.post('/api/v1/auth/verify-otp')).send({
    email: payload.email,
    otp,
  });

  if (verifyRes.status !== 200) {
    throw new Error(`Verification failed: ${JSON.stringify(verifyRes.body)}`);
  }

  return {
    agent,
    payload,
    user: verifyRes.body.data.user,
    verifyRes,
  };
}

async function loginUser(app, email, password) {
  const agent = request.agent(app);
  const response = await ajax(agent.post('/api/v1/auth/login')).send({ email, password });
  return { agent, response };
}

module.exports = {
  AJAX_HEADERS,
  ajax,
  cookieHeader,
  cookieValue,
  createMailbox,
  getSetCookies,
  loginUser,
  nextStudent,
  registerAndVerify,
  registerUser,
};
