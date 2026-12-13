const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/event-booking-test';

beforeAll(async () => {
  await mongoose.connect(TEST_MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
}, 20000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await User.deleteMany({});
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
}, 20000);

describe('POST /api/auth/register', () => {
  it('should register a new user and return 201 without exposing password', async () => {
    const payload = {
      name: 'Prince Kumar',
      email: 'prince@example.com',
      password: 'Password123!',
    };

    const res = await request(app)
      .post('/api/auth/register')
      .send(payload);

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.email).toBe(payload.email);
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('should return 400 when required fields are missing', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'missingfields@example.com' });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('message');
  });

  it('should return 409 or 400 when registering a duplicate email', async () => {
    const payload = {
      name: 'Prince Kumar',
      email: 'duplicate@example.com',
      password: 'Password123!',
    };

    await request(app).post('/api/auth/register').send(payload);
    const duplicateRes = await request(app).post('/api/auth/register').send(payload);

    expect([400, 409]).toContain(duplicateRes.statusCode);
    expect(duplicateRes.body).toHaveProperty('message');
  });
});