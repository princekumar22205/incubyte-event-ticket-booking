const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key';
process.env.JWT_SECRET = JWT_SECRET;

// Import the middleware that does not exist yet (Red phase)
const { protect, authorize } = require('../../src/middleware/auth');

const buildTestApp = () => {
  const testApp = express();
  testApp.use(express.json());

  testApp.get('/api/test/protected', protect, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  testApp.post(
    '/api/test/organizer-only',
    protect,
    authorize('organizer'),
    (req, res) => {
      res.status(200).json({ message: 'Organizer access granted', user: req.user });
    }
  );

  return testApp;
};

describe('JWT Authentication & Role Middleware', () => {
  const app = buildTestApp();

  it('should return 401 when Authorization header is missing', async () => {
    const res = await request(app).get('/api/test/protected');

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('should return 401 when token format is not Bearer or token is invalid', async () => {
    const res = await request(app)
      .get('/api/test/protected')
      .set('Authorization', 'Bearer invalid.jwt.token');

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('should return 401 when token is expired', async () => {
    const expiredToken = jwt.sign(
      { id: '65f1a2b3c4d5e6f7a8b9c0d1', role: 'user' },
      JWT_SECRET,
      { expiresIn: '-10s' }
    );

    const res = await request(app)
      .get('/api/test/protected')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('should attach decoded user payload and return 200 for a valid Bearer token', async () => {
    const payload = { id: '65f1a2b3c4d5e6f7a8b9c0d1', role: 'user' };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

    const res = await request(app)
      .get('/api/test/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.user).toMatchObject(payload);
  });

  it('should return 403 when authenticated user role is not allowed', async () => {
    const token = jwt.sign(
      { id: '65f1a2b3c4d5e6f7a8b9c0d1', role: 'user' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const res = await request(app)
      .post('/api/test/organizer-only')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(403);
    expect(res.body).toHaveProperty('message');
  });

  it('should allow access and return 200 when user role matches authorized role', async () => {
    const token = jwt.sign(
      { id: '65f1a2b3c4d5e6f7a8b9c0d2', role: 'organizer' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const res = await request(app)
      .post('/api/test/organizer-only')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.user.role).toBe('organizer');
  });
});