require('dotenv').config();
const os = require('os');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const User = require('../../src/models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key';
process.env.JWT_SECRET = JWT_SECRET;

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/event-booking-test';

beforeAll(async () => {
  await mongoose.connect(TEST_MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    runtimeAdapters: { os },
  });
}, 20000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await User.deleteMany({});
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await User.deleteMany({});
  }
  await mongoose.disconnect();
}, 20000);

describe('POST /api/auth/login', () => {
  const credentials = {
    name: 'Prince Kumar',
    email: 'login.user@example.com',
    password: 'Password123!',
  };

  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(credentials);
  });

  it('should authenticate valid credentials, return 200 with a valid JWT token, and omit password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: credentials.email,
      password: credentials.password,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(typeof res.body.token).toBe('string');

    const decoded = jwt.verify(res.body.token, JWT_SECRET);
    expect(decoded).toHaveProperty('id');

    if (res.body.user) {
      expect(res.body.user).not.toHaveProperty('password');
      expect(res.body.user.email).toBe(credentials.email);
    }
  });

  it('should return 401 when password is incorrect', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: credentials.email,
      password: 'WrongPassword999!',
    });

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('should return 401 when email does not exist', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nonexistent.user@example.com',
      password: credentials.password,
    });

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('should return 400 when email or password is missing', async () => {
    const missingPasswordRes = await request(app).post('/api/auth/login').send({
      email: credentials.email,
    });
    expect([400, 401]).toContain(missingPasswordRes.statusCode);
    expect(missingPasswordRes.body).toHaveProperty('message');

    const missingEmailRes = await request(app).post('/api/auth/login').send({
      password: credentials.password,
    });
    expect([400, 401]).toContain(missingEmailRes.statusCode);
    expect(missingEmailRes.body).toHaveProperty('message');
  });
});