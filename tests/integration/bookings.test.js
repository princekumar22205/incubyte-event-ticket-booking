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

describe('Ticket Booking Endpoints', () => {
  const createSampleEvent = async (overrides = {}) => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return Event.create({
      title: 'Cloud & AI Workshop',
      description: 'Hands-on session on scalable backend systems.',
      date: futureDate,
      venue: 'Bengaluru Tech Hub',
      price: 500,
      totalSeats: 20,
      availableSeats: 20,
      ...overrides,
    });
  };

  describe('POST /api/bookings', () => {
    it('should return 401 when unauthenticated', async () => {
      const event = await createSampleEvent();
      const res = await request(app)
        .post('/api/bookings')
        .send({ eventId: event._id.toString(), seats: 2 });

      expect(res.statusCode).toBe(401);
    });

    it('should book tickets, decrement availableSeats atomically, and return 201', async () => {
      const event = await createSampleEvent({ totalSeats: 10, availableSeats: 10, price: 250 });
      const userId = '65f1a2b3c4d5e6f7a8b9c0d1';
      const token = makeToken('user', userId);

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${token}`)
        .send({ eventId: event._id.toString(), seats: 3 });

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty('booking');
      expect(res.body.booking.seats).toBe(3);
      expect(res.body.booking.totalPrice).toBe(750);
      expect(res.body.booking.status).toBe('confirmed');

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.availableSeats).toBe(7);
    });

    it('should return 400 when requested seats exceed availableSeats', async () => {
      const event = await createSampleEvent({ totalSeats: 5, availableSeats: 2 });
      const token = makeToken('user');

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${token}`)
        .send({ eventId: event._id.toString(), seats: 4 });

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty('message');

      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent.availableSeats).toBe(2);
    });

    it('should return 404 when event does not exist', async () => {
      const token = makeToken('user');
      const nonExistentId = new mongoose.Types.ObjectId().toString();

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${token}`)
        .send({ eventId: nonExistentId, seats: 1 });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('GET /api/bookings/my-bookings', () => {
    it('should return only the authenticated user bookings with status 200', async () => {
      const event = await createSampleEvent();
      const userA = '65f1a2b3c4d5e6f7a8b9c0d1';
      const userB = '65f1a2b3c4d5e6f7a8b9c0d2';

      await Booking.create([
        {
          user: userA,
          event: event._id,
          seats: 2,
          totalPrice: 1000,
          status: 'confirmed',
        },
        {
          user: userB,
          event: event._id,
          seats: 1,
          totalPrice: 500,
          status: 'confirmed',
        },
      ]);

      const res = await request(app)
        .get('/api/bookings/my-bookings')
        .set('Authorization', `Bearer ${makeToken('user', userA)}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('bookings');
      expect(res.body.bookings.length).toBe(1);
      expect(res.body.bookings[0].user.toString()).toBe(userA);
    });
  });

  describe('PATCH /api/bookings/:id/cancel', () => {
    it('should cancel a confirmed booking and restore availableSeats on the event', async () => {
      const event = await createSampleEvent({ totalSeats: 10, availableSeats: 6, price: 400 });
      const userId = '65f1a2b3c4d5e6f7a8b9c0d1';
      const booking = await Booking.create({
        user: userId,
        event: event._id,
        seats: 4,
        totalPrice: 1600,
        status: 'confirmed',
      });

      const res = await request(app)
        .patch(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${makeToken('user', userId)}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('booking');
      expect(res.body.booking.status).toBe('cancelled');

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.availableSeats).toBe(10);
    });

    it('should return 403 when another user tries to cancel someone else booking', async () => {
      const event = await createSampleEvent({ totalSeats: 10, availableSeats: 8 });
      const ownerId = '65f1a2b3c4d5e6f7a8b9c0d1';
      const otherUserId = '65f1a2b3c4d5e6f7a8b9c0d9';

      const booking = await Booking.create({
        user: ownerId,
        event: event._id,
        seats: 2,
        totalPrice: 1000,
        status: 'confirmed',
      });

      const res = await request(app)
        .patch(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${makeToken('user', otherUserId)}`);

      expect(res.statusCode).toBe(403);
    });
  });
});
