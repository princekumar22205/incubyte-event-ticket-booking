const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
require('dotenv').config();
const os = require('os');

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

describe('POST /api/auth/register', () => {
  it('should register a new user with default role user and omit password', async () => {
    const payload = {
      name: 'Prince Kumar',
      email: 'prince@example.com',
      password: 'Password123!',
    };

    const res = await request(app).post('/api/auth/register').send(payload);

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.email).toBe(payload.email);
    expect(res.body.user.role).toBe('user');
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('should register an admin user when role is admin', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123!',
      role: 'admin',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.user.role).toBe('admin');
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('should return 400 when role is invalid', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Invalid Role',
      email: 'badrole@example.com',
      password: 'Password123!',
      role: 'superadmin',
    });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('message');
  });

  it('should return 400 when required fields are missing', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'missingfields@example.com' });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('message');
  });

  it('should return 409 when registering a duplicate email', async () => {
    const payload = {
      name: 'Prince Kumar',
      email: 'duplicate@example.com',
      password: 'Password123!',
    };

    await request(app).post('/api/auth/register').send(payload);
    const duplicateRes = await request(app)
      .post('/api/auth/register')
      .send({ ...payload, email: 'DUPLICATE@example.com' });

    expect(duplicateRes.statusCode).toBe(409);
    expect(duplicateRes.body).toHaveProperty('message');
  });
});
