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

const makeToken = (role = 'organizer', id = '65f1a2b3c4d5e6f7a8b9c0d1') =>
  jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '1h' });

beforeAll(async () => {
  await mongoose.connect(TEST_MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
}, 20000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await Event.deleteMany({});
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
}, 20000);

describe('Event Management Endpoints', () => {
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const validEventPayload = {
    title: 'Tech & Data Summit',
    description: 'Annual engineering conference on distributed systems and data.',
    date: futureDate,
    venue: 'Bengaluru Convention Center',
    price: 999,
    totalSeats: 150,
  };

  describe('POST /api/events', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).post('/api/events').send(validEventPayload);

      expect(res.statusCode).toBe(401);
    });

    it('should return 403 when authenticated user is not an organizer', async () => {
      const userToken = makeToken('user');
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validEventPayload);

      expect(res.statusCode).toBe(403);
    });

    it('should create an event with availableSeats equal to totalSeats and return 201', async () => {
      const organizerToken = makeToken('organizer');
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${organizerToken}`)
        .send(validEventPayload);

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty('event');
      expect(res.body.event.title).toBe(validEventPayload.title);
      expect(res.body.event.totalSeats).toBe(150);
      expect(res.body.event.availableSeats).toBe(150);
    });

    it('should return 400 for invalid fields (negative price, zero seats, or past date)', async () => {
      const organizerToken = makeToken('organizer');
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${organizerToken}`)
        .send({
          ...validEventPayload,
          price: -50,
          totalSeats: 0,
          date: '2020-01-01T00:00:00.000Z',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty('message');
    });
  });

  describe('GET /api/events', () => {
    it('should return all events with status 200', async () => {
      await Event.create({
        ...validEventPayload,
        availableSeats: validEventPayload.totalSeats,
      });

      const res = await request(app).get('/api/events');

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('events');
      expect(Array.isArray(res.body.events)).toBe(true);
      expect(res.body.events.length).toBe(1);
      expect(res.body.events[0].title).toBe(validEventPayload.title);
    });

    it('should filter events by search query across title and description', async () => {
      await Event.create([
        {
          ...validEventPayload,
          title: 'Distributed Systems Summit',
          description: 'Deep dive into event-driven microservices.',
          availableSeats: validEventPayload.totalSeats,
        },
        {
          ...validEventPayload,
          title: 'Acoustic Night',
          description: 'Live indie music evening.',
          venue: 'Delhi Amphitheatre',
          availableSeats: validEventPayload.totalSeats,
        },
      ]);

      const res = await request(app).get('/api/events?search=microservices');

      expect(res.statusCode).toBe(200);
      expect(res.body.events.length).toBe(1);
      expect(res.body.events[0].title).toBe('Distributed Systems Summit');
    });

    it('should filter events by venue case-insensitively', async () => {
      await Event.create([
        {
          ...validEventPayload,
          title: 'Bengaluru Cloud Meetup',
          venue: 'Bengaluru Convention Center',
          availableSeats: validEventPayload.totalSeats,
        },
        {
          ...validEventPayload,
          title: 'Mumbai Product Forum',
          venue: 'Mumbai Grand Hall',
          availableSeats: validEventPayload.totalSeats,
        },
      ]);

      const res = await request(app).get('/api/events?venue=bengaluru');

      expect(res.statusCode).toBe(200);
      expect(res.body.events.length).toBe(1);
      expect(res.body.events[0].title).toBe('Bengaluru Cloud Meetup');
    });

    it('should return only future events when upcoming=true is passed', async () => {
      const futureEventDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      const pastEventDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

      await Event.create({
        ...validEventPayload,
        title: 'Upcoming Dev Conference',
        date: futureEventDate,
        availableSeats: validEventPayload.totalSeats,
      });

      // Bypass schema validator for seed test data by inserting directly via collection
      await Event.collection.insertOne({
        ...validEventPayload,
        title: 'Past Dev Meetup',
        date: pastEventDate,
        availableSeats: validEventPayload.totalSeats,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app).get('/api/events?upcoming=true');

      expect(res.statusCode).toBe(200);
      expect(res.body.events.length).toBe(1);
      expect(res.body.events[0].title).toBe('Upcoming Dev Conference');
    });
  });

  describe('GET /api/events/:id', () => {
    it('should return a single event with status 200 when found', async () => {
      const createdEvent = await Event.create({
        ...validEventPayload,
        availableSeats: validEventPayload.totalSeats,
      });

      const res = await request(app).get(`/api/events/${createdEvent._id}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('event');
      expect(res.body.event._id).toBe(createdEvent._id.toString());
      expect(res.body.event.title).toBe(validEventPayload.title);
    });

    it('should return 404 when no event exists for a valid ObjectId', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();

      const res = await request(app).get(`/api/events/${missingId}`);

      expect(res.statusCode).toBe(404);
      expect(res.body).toHaveProperty('message');
    });

    it('should return 400 when event ID format is invalid', async () => {
      const res = await request(app).get('/api/events/not-a-valid-id');

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty('message');
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('should return 401 when unauthenticated', async () => {
      const event = await Event.create({
        ...validEventPayload,
        availableSeats: validEventPayload.totalSeats,
      });

      const res = await request(app).delete(`/api/events/${event._id}`);

      expect(res.statusCode).toBe(401);
    });

    it('should return 403 when authenticated user is not an organizer', async () => {
      const event = await Event.create({
        ...validEventPayload,
        availableSeats: validEventPayload.totalSeats,
      });

      const res = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('user')}`);

      expect(res.statusCode).toBe(403);
    });

    it('should delete an event as an organizer and return 200', async () => {
      const event = await Event.create({
        ...validEventPayload,
        availableSeats: validEventPayload.totalSeats,
      });

      const res = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('organizer')}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('message');

      const deletedEvent = await Event.findById(event._id);
      expect(deletedEvent).toBeNull();
    });

    it('should return 404 when deleting a non-existent valid ObjectId', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();

      const res = await request(app)
        .delete(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${makeToken('organizer')}`);

      expect(res.statusCode).toBe(404);
    });

    it('should return 400 when deleting with an invalid ID', async () => {
      const res = await request(app)
        .delete('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${makeToken('organizer')}`);

      expect(res.statusCode).toBe(400);
    });

    it('should return 409 when deleting an event that has confirmed bookings', async () => {
      const event = await Event.create({
        ...validEventPayload,
        totalSeats: 10,
        availableSeats: 7,
      });

      await Booking.create({
        user: new mongoose.Types.ObjectId(),
        event: event._id,
        seats: 3,
        totalPrice: event.price * 3,
        status: 'confirmed',
      });

      const res = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('organizer')}`);

      expect([400, 409]).toContain(res.statusCode);
      expect(res.body).toHaveProperty('message');

      const stillExistingEvent = await Event.findById(event._id);
      expect(stillExistingEvent).not.toBeNull();
    });

    it('should allow deleting an event when its bookings are cancelled', async () => {
      const event = await Event.create({
        ...validEventPayload,
        totalSeats: 10,
        availableSeats: 10,
      });

      await Booking.create({
        user: new mongoose.Types.ObjectId(),
        event: event._id,
        seats: 2,
        totalPrice: event.price * 2,
        status: 'cancelled',
      });

      const res = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('organizer')}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('message');

      const deletedEvent = await Event.findById(event._id);
      expect(deletedEvent).toBeNull();
    });
  });
});