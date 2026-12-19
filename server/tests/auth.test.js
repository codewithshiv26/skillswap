const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const {
  ajax,
  cookieValue,
  createMailbox,
  getSetCookies,
  loginUser,
  nextStudent,
  registerAndVerify,
  registerUser,
} = require('./helpers/auth');

let mailbox;

beforeEach(() => {
  mailbox = createMailbox();
});

describe('registration and college email OTP', () => {
  it('rejects a non-college email domain', async () => {
    const payload = nextStudent({ email: 'student@gmail.com' });
    const response = await ajax(request(app).post('/api/v1/auth/register')).send(payload);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_EMAIL_DOMAIN');
    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects a weak password with zod validation details', async () => {
    const payload = nextStudent({ password: 'weak' });
    const response = await ajax(request(app).post('/api/v1/auth/register')).send(payload);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.some((issue) => issue.path === 'password')).toBe(true);
    expect(await User.countDocuments()).toBe(0);
  });

  it('registers an unverified user, stores hashes, and sends but never returns the OTP', async () => {
    const { payload, response } = await registerUser(app, mailbox);
    const otp = mailbox.otpByEmail.get(payload.email.toLowerCase());

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      data: { email: payload.email, requiresVerification: true },
    });
    expect(otp).toMatch(/^\d{6}$/);
    expect(JSON.stringify(response.body)).not.toContain(otp);
    expect(response.headers['set-cookie']).toBeUndefined();

    const user = await User.findOne({ email: payload.email }).select(
      '+passwordHash +otpHash +otpExpiresAt',
    );
    expect(user.isVerified).toBe(false);
    expect(user.passwordHash).not.toBe(payload.password);
    expect(await bcrypt.compare(payload.password, user.passwordHash)).toBe(true);
    expect(user.otpHash).not.toBe(otp);
    expect(await bcrypt.compare(otp, user.otpHash)).toBe(true);
    expect(user.otpExpiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('rejects duplicate roll numbers and already-verified emails', async () => {
    const first = await registerAndVerify(app, mailbox);
    const duplicateRoll = await ajax(request(app).post('/api/v1/auth/register')).send(
      nextStudent({ rollNumber: first.payload.rollNumber }),
    );
    expect(duplicateRoll.status).toBe(409);
    expect(duplicateRoll.body.error.code).toBe('ROLL_NUMBER_IN_USE');

    const duplicateEmail = await ajax(request(app).post('/api/v1/auth/register')).send(
      nextStudent({ email: first.payload.email }),
    );
    expect(duplicateEmail.status).toBe(409);
    expect(duplicateEmail.body.error.code).toBe('EMAIL_IN_USE');
  });

  it('verifies the OTP, sets httpOnly cookies, and returns a safe private profile', async () => {
    const { payload } = await registerUser(app, mailbox);
    const otp = mailbox.otpByEmail.get(payload.email.toLowerCase());
    const agent = request.agent(app);

    const verifyRes = await ajax(agent.post('/api/v1/auth/verify-otp')).send({
      email: payload.email,
      otp,
    });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user).toMatchObject({
      email: payload.email,
      rollNumber: payload.rollNumber,
      isVerified: true,
      averageRating: null,
      reviewCount: 0,
      ratingLabel: 'New member',
      trustScore: 5,
    });
    expect(verifyRes.body.data.user).not.toHaveProperty('passwordHash');
    expect(verifyRes.body.data.user).not.toHaveProperty('otpHash');
    expect(JSON.stringify(verifyRes.body)).not.toContain('passwordHash');

    const cookies = getSetCookies(verifyRes);
    expect(cookies.some((cookie) => cookie.startsWith('ss_access='))).toBe(true);
    expect(cookies.some((cookie) => cookie.startsWith('ss_refresh='))).toBe(true);
    expect(cookies.every((cookie) => cookie.includes('HttpOnly'))).toBe(true);
    expect(cookies.find((cookie) => cookie.startsWith('ss_refresh='))).toContain(
      'Path=/api/v1/auth',
    );

    const me = await agent.get('/api/v1/users/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(payload.email);
    expect(me.body.data.user.trustBreakdown).toMatchObject({ email: 5 });

    const stored = await User.findOne({ email: payload.email }).select('+otpHash +otpAttempts');
    expect(stored.isVerified).toBe(true);
    expect(stored.otpHash).toBeNull();
    expect(stored.otpAttempts).toBe(0);
  });

  it('rejects an expired OTP', async () => {
    const { payload } = await registerUser(app, mailbox);
    const otp = mailbox.otpByEmail.get(payload.email.toLowerCase());
    await User.updateOne(
      { email: payload.email },
      { $set: { otpExpiresAt: new Date(Date.now() - 1000) } },
    );

    const response = await ajax(request(app).post('/api/v1/auth/verify-otp')).send({
      email: payload.email,
      otp,
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('OTP_EXPIRED');
  });

  it('locks OTP verification after 5 failed attempts and resets on resend', async () => {
    const { payload } = await registerUser(app, mailbox);
    const firstOtp = mailbox.otpByEmail.get(payload.email.toLowerCase());
    const wrongOtp = firstOtp === '000000' ? '111111' : '000000';

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await ajax(request(app).post('/api/v1/auth/verify-otp')).send({
        email: payload.email,
        otp: wrongOtp,
      });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_OTP');
    }

    const fifth = await ajax(request(app).post('/api/v1/auth/verify-otp')).send({
      email: payload.email,
      otp: wrongOtp,
    });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');

    const locked = await ajax(request(app).post('/api/v1/auth/verify-otp')).send({
      email: payload.email,
      otp: firstOtp,
    });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');

    await User.updateOne(
      { email: payload.email },
      { $set: { otpLastSentAt: new Date(Date.now() - 61 * 1000) } },
    );
    const resend = await ajax(request(app).post('/api/v1/auth/resend-otp')).send({
      email: payload.email,
    });
    expect(resend.status).toBe(200);

    const newOtp = mailbox.otpByEmail.get(payload.email.toLowerCase());
    const verified = await ajax(request(app).post('/api/v1/auth/verify-otp')).send({
      email: payload.email,
      otp: newOtp,
    });
    expect(verified.status).toBe(200);
  });
});

describe('login, refresh rotation, and logout', () => {
  it('rejects unverified login and wrong passwords, then logs in with cookies only', async () => {
    const { payload } = await registerUser(app, mailbox);
    const unverified = await ajax(request(app).post('/api/v1/auth/login')).send({
      email: payload.email,
      password: payload.password,
    });
    expect(unverified.status).toBe(403);
    expect(unverified.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const verified = await registerAndVerify(app, mailbox, {
      email: payload.email,
      rollNumber: payload.rollNumber,
    });
    const wrong = await ajax(request(app).post('/api/v1/auth/login')).send({
      email: verified.payload.email,
      password: 'WrongPassword@1',
    });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');

    const { response } = await loginUser(app, verified.payload.email, verified.payload.password);
    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe(verified.payload.email);
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    expect(JSON.stringify(response.body)).not.toMatch(/ss_(access|refresh)/);
  });

  it('rotates refresh tokens and revokes all sessions when an old token is reused', async () => {
    const { payload } = await registerAndVerify(app, mailbox);
    const { agent, response: loginRes } = await loginUser(app, payload.email, payload.password);
    const firstRefresh = cookieValue(loginRes, 'ss_refresh');
    expect(firstRefresh).toBeTruthy();

    const rotated = await ajax(agent.post('/api/v1/auth/refresh'));
    expect(rotated.status).toBe(200);
    const secondRefresh = cookieValue(rotated, 'ss_refresh');
    expect(secondRefresh).toBeTruthy();
    expect(secondRefresh).not.toBe(firstRefresh);

    const replay = await ajax(request(app).post('/api/v1/auth/refresh')).set(
      'Cookie',
      `ss_refresh=${firstRefresh}`,
    );
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    const afterReuse = await ajax(agent.post('/api/v1/auth/refresh'));
    expect(afterReuse.status).toBe(401);
    expect(['REFRESH_TOKEN_REUSED', 'INVALID_REFRESH_TOKEN']).toContain(afterReuse.body.error.code);
  });

  it('logout invalidates the refresh token', async () => {
    const { agent, verifyRes } = await registerAndVerify(app, mailbox);
    const refresh = cookieValue(verifyRes, 'ss_refresh');

    const logout = await ajax(agent.post('/api/v1/auth/logout'));
    expect(logout.status).toBe(200);
    expect(logout.body.data.loggedOut).toBe(true);

    const replay = await ajax(request(app).post('/api/v1/auth/refresh')).set(
      'Cookie',
      `ss_refresh=${refresh}`,
    );
    expect(replay.status).toBe(401);
    expect(['REFRESH_TOKEN_REUSED', 'INVALID_REFRESH_TOKEN']).toContain(replay.body.error.code);
  });

  it('protects private routes from missing and tampered access cookies', async () => {
    const missing = await request(app).get('/api/v1/users/me');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('UNAUTHENTICATED');

    const tampered = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', 'ss_access=not-a-jwt');
    expect(tampered.status).toBe(401);
    expect(tampered.body.error.code).toBe('INVALID_ACCESS_TOKEN');
  });
});

describe('password reset', () => {
  it('issues an expiring reset token, revokes sessions, and changes the password', async () => {
    const { payload, verifyRes } = await registerAndVerify(app, mailbox);
    const oldRefresh = cookieValue(verifyRes, 'ss_refresh');

    const forgot = await ajax(request(app).post('/api/v1/auth/forgot-password')).send({
      email: payload.email,
    });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.message).toMatch(/if an account exists/i);

    const resetUrl = mailbox.resetByEmail.get(payload.email.toLowerCase());
    expect(resetUrl).toBeTruthy();
    const token = new URL(resetUrl).searchParams.get('token');
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(JSON.stringify(forgot.body)).not.toContain(token);

    const newPassword = 'NewPassword@456';
    const reset = await ajax(request(app).post('/api/v1/auth/reset-password')).send({
      token,
      password: newPassword,
    });
    expect(reset.status).toBe(200);

    const oldRefreshAttempt = await ajax(request(app).post('/api/v1/auth/refresh')).set(
      'Cookie',
      `ss_refresh=${oldRefresh}`,
    );
    expect(oldRefreshAttempt.status).toBe(401);

    const oldLogin = await ajax(request(app).post('/api/v1/auth/login')).send({
      email: payload.email,
      password: payload.password,
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await ajax(request(app).post('/api/v1/auth/login')).send({
      email: payload.email,
      password: newPassword,
    });
    expect(newLogin.status).toBe(200);

    const reusedToken = await ajax(request(app).post('/api/v1/auth/reset-password')).send({
      token,
      password: 'AnotherPassword@789',
    });
    expect(reusedToken.status).toBe(400);
    expect(reusedToken.body.error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('rejects expired reset tokens and hides whether an email exists', async () => {
    const { payload } = await registerAndVerify(app, mailbox);

    const missing = await ajax(request(app).post('/api/v1/auth/forgot-password')).send({
      email: 'nobody@abes.ac.in',
    });
    expect(missing.status).toBe(200);
    expect(mailbox.resetByEmail.size).toBe(0);

    await ajax(request(app).post('/api/v1/auth/forgot-password')).send({ email: payload.email });
    const token = new URL(mailbox.resetByEmail.get(payload.email.toLowerCase())).searchParams.get(
      'token',
    );
    await User.updateOne(
      { email: payload.email },
      { $set: { passwordResetExpiresAt: new Date(Date.now() - 1000) } },
    );

    const expired = await ajax(request(app).post('/api/v1/auth/reset-password')).send({
      token,
      password: 'NewPassword@456',
    });
    expect(expired.status).toBe(400);
    expect(expired.body.error.code).toBe('INVALID_RESET_TOKEN');
  });
});
