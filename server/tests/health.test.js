const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');

describe('API scaffold', () => {
  it('reports healthy status and connected database', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { status: 'ok', database: 'connected' },
    });
    expect(response.body.data.timestamp).toEqual(expect.any(String));
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('pings MongoDB through the connection', async () => {
    const ping = await mongoose.connection.db.admin().ping();
    expect(ping.ok).toBe(1);
  });

  it('returns consistent JSON for unknown routes', async () => {
    const response = await request(app).get('/api/v1/nope');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route GET /api/v1/nope not found' },
    });
  });

  it('rejects disallowed CORS origins and allows the whitelist', async () => {
    const denied = await request(app).get('/api/v1/health').set('Origin', 'http://evil.example');

    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('CORS_ORIGIN_DENIED');

    const allowed = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:5173');

    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
  });

  it('requires the AJAX header for mutating requests', async () => {
    const response = await request(app).post('/api/v1/health').send({});

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('AJAX_HEADER_REQUIRED');
  });

  it('rejects malformed JSON with a consistent error', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Content-Type', 'application/json')
      .send('{"broken"');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});
