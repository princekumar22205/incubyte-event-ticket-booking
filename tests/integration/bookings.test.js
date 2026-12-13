const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const Event = require('../../src/models/Event');
const Booking = require('../../src/models/Booking');

const JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key';
process.env.JWT_SECRET = JWT_SECRET;

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/event-booking-test';

const makeToken = (role = 'user', id = '65f1a2b3c4d5e6f7a8b9c0d1') =>
  jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '1h' });

beforeAll(async () => {
  await mongoose.connect(TEST_MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
}, 20000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await Booking.deleteMany({});
    await Event.deleteMany({});
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
}, 20000);

describe('Event Seats & Booking Endpoints', () => {
  let codeCounter = 1;

  const createSampleEvent = async (overrides = {}) => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const seq = codeCounter++;
    return Event.create({
      eventCode: `EVT-${seq}-${Date.now()}`,
      name: `Summit ${seq}`,
      venue: 'Bengaluru Convention Center',
      category: 'conference',
      date: futureDate,
      price: 500,
      availableSeats: 20,
      ...overrides,
    });
  };

  describe('POST /api/events/:id/book', () => {
    it('should return 401 when unauthenticated', async () => {
      const event = await createSampleEvent();
      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .send({ tickets: 2 });

      expect(res.statusCode).toBe(401);
    });

    it('should book tickets, decrease availableSeats atomically, and return 201', async () => {
      const event = await createSampleEvent({ availableSeats: 10, price: 300 });
      const userId = '65f1a2b3c4d5e6f7a8b9c0d1';

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${makeToken('user', userId)}`)
        .send({ tickets: 3 });

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty('booking');
      expect(res.body.booking.tickets).toBe(3);
      expect(res.body.booking.totalPrice).toBe(900);
      expect(res.body.booking.status).toBe('confirmed');

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.availableSeats).toBe(7);
    });

    it('should return 400 when requested tickets exceed availableSeats or tickets is invalid', async () => {
      const event = await createSampleEvent({ availableSeats: 2 });

      const overbookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${makeToken('user')}`)
        .send({ tickets: 5 });

      expect(overbookRes.statusCode).toBe(400);

      const invalidCountRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${makeToken('user')}`)
        .send({ tickets: 0 });

      expect(invalidCountRes.statusCode).toBe(400);

      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent.availableSeats).toBe(2);
    });

    it('should return 404 when event does not exist', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();

      const res = await request(app)
        .post(`/api/events/${missingId}/book`)
        .set('Authorization', `Bearer ${makeToken('user')}`)
        .send({ tickets: 1 });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('should return 401 when unauthenticated and 403 for non-admin users', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });

      const unauthRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .send({ seats: 50 });
      expect(unauthRes.statusCode).toBe(401);

      const forbiddenRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${makeToken('user')}`)
        .send({ seats: 50 });
      expect(forbiddenRes.statusCode).toBe(403);
    });

    it('should add seats as admin and return 200 with updated availableSeats', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });

      const res = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${makeToken('admin')}`)
        .send({ seats: 50 });

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('event');
      expect(res.body.event.availableSeats).toBe(60);
    });

    it('should return 400 when seats is not a positive integer', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });

      const res = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${makeToken('admin')}`)
        .send({ seats: -10 });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('should return only the logged-in user bookings with status 200', async () => {
      const event = await createSampleEvent();
      const userA = '65f1a2b3c4d5e6f7a8b9c0d1';
      const userB = '65f1a2b3c4d5e6f7a8b9c0d2';

      await Booking.create([
        {
          user: userA,
          event: event._id,
          tickets: 2,
          totalPrice: 1000,
          status: 'confirmed',
        },
        {
          user: userB,
          event: event._id,
          tickets: 1,
          totalPrice: 500,
          status: 'confirmed',
        },
      ]);

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${makeToken('user', userA)}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('bookings');
      expect(res.body.bookings.length).toBe(1);
      expect(res.body.bookings[0].user.toString()).toBe(userA);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('should cancel a booking made by the logged-in user and restore availableSeats', async () => {
      const event = await createSampleEvent({ availableSeats: 15, price: 400 });
      const userId = '65f1a2b3c4d5e6f7a8b9c0d1';

      const booking = await Booking.create({
        user: userId,
        event: event._id,
        tickets: 5,
        totalPrice: 2000,
        status: 'confirmed',
      });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${makeToken('user', userId)}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('booking');
      expect(res.body.booking.status).toBe('cancelled');

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.availableSeats).toBe(20);
    });

    it('should return 403 when another user tries to cancel the booking', async () => {
      const event = await createSampleEvent({ availableSeats: 18, price: 400 });
      const ownerId = '65f1a2b3c4d5e6f7a8b9c0d1';
      const otherUserId = '65f1a2b3c4d5e6f7a8b9c0d9';

      const booking = await Booking.create({
        user: ownerId,
        event: event._id,
        tickets: 2,
        totalPrice: 800,
        status: 'confirmed',
      });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${makeToken('user', otherUserId)}`);

      expect(res.statusCode).toBe(403);
    });
  });
});