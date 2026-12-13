const os = require('os');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Event = require('../../src/models/Event');
const Booking = require('../../src/models/Booking');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key';
process.env.JWT_SECRET = JWT_SECRET;

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/event-booking-test';

const makeToken = (role = 'admin', id = '65f1a2b3c4d5e6f7a8b9c0d1') =>
  jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '1h' });

beforeAll(async () => {
  await mongoose.connect(TEST_MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    runtimeAdapters: { os },
  });
  await Event.init();
}, 20000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      Booking.deleteMany({}),
      Event.deleteMany({}),
      User.deleteMany({}),
    ]);
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      Booking.deleteMany({}),
      Event.deleteMany({}),
      User.deleteMany({}),
    ]);
  }
  await mongoose.disconnect();
}, 20000);

describe('Event Management Endpoints', () => {
  let codeCounter = 1;

  const buildEventPayload = (overrides = {}) => {
    const seq = codeCounter++;
    return {
      eventCode: `EVT-${seq}-${Date.now()}`,
      name: `Distributed Systems Summit ${seq}`,
      venue: 'Bengaluru Convention Center',
      category: 'conference',
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      price: 500,
      availableSeats: 150,
      ...overrides,
    };
  };

  describe('POST /api/events', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).post('/api/events').send(buildEventPayload());
      expect(res.statusCode).toBe(401);
    });

    it('should return 403 when authenticated user is not an admin', async () => {
      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${makeToken('user')}`)
        .send(buildEventPayload());
      expect(userRes.statusCode).toBe(403);

      const nonAdminRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${makeToken('organizer')}`)
        .send(buildEventPayload());
      expect(nonAdminRes.statusCode).toBe(403);
    });

    it('should create an event as admin and return 201', async () => {
      const payload = buildEventPayload();
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${makeToken('admin')}`)
        .send(payload);

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty('event');
      expect(res.body.event.eventCode).toBe(payload.eventCode);
      expect(res.body.event.name).toBe(payload.name);
      expect(res.body.event.venue).toBe(payload.venue);
      expect(res.body.event.category).toBe(payload.category);
      expect(res.body.event.price).toBe(payload.price);
      expect(res.body.event.availableSeats).toBe(payload.availableSeats);
    });

    it('should return 409 when creating an event with a duplicate eventCode', async () => {
      const payload = buildEventPayload({ eventCode: 'EVT-DUP-101' });
      await Event.create(payload);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${makeToken('admin')}`)
        .send(buildEventPayload({ eventCode: 'EVT-DUP-101' }));

      expect(res.statusCode).toBe(409);
      expect(res.body).toHaveProperty('message');
    });

    it('should return 400 for invalid fields (negative price, negative seats, invalid category, or past date)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${makeToken('admin')}`)
        .send(
          buildEventPayload({
            category: 'workshop',
            price: -50,
            availableSeats: -5,
            date: '2020-01-01T00:00:00.000Z',
          })
        );

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty('message');
    });
  });

  describe('GET /api/events', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/events');
      expect(res.statusCode).toBe(401);
    });

    it('should return only upcoming events sorted by date ascending', async () => {
      const soonDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      const laterDate = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000);
      const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

      await Event.create([
        buildEventPayload({ name: 'Later Event', date: laterDate }),
        buildEventPayload({ name: 'Sooner Event', date: soonDate }),
      ]);

      await Event.collection.insertOne({
        ...buildEventPayload({ name: 'Past Event', date: pastDate }),
        date: pastDate,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${makeToken('user')}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('events');
      expect(res.body.events.length).toBe(2);
      expect(res.body.events[0].name).toBe('Sooner Event');
      expect(res.body.events[1].name).toBe('Later Event');
    });
  });

  describe('GET /api/events/search', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/events/search?name=Summit');
      expect(res.statusCode).toBe(401);
    });

    it('should filter events by name, venue, category, date range, and price range', async () => {
      const day5 = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      const day15 = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

      await Event.create([
        buildEventPayload({
          name: 'Indie Rock Concert',
          venue: 'Bengaluru Arena',
          category: 'concert',
          date: day5,
          price: 1200,
        }),
        buildEventPayload({
          name: 'Cloud Architecture Forum',
          venue: 'Mumbai Grand Hall',
          category: 'conference',
          date: day15,
          price: 400,
        }),
      ]);

      const token = makeToken('user');

      const byName = await request(app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${token}`);
      expect(byName.statusCode).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].name).toBe('Indie Rock Concert');

      const byVenue = await request(app)
        .get('/api/events/search?venue=mumbai')
        .set('Authorization', `Bearer ${token}`);
      expect(byVenue.statusCode).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].name).toBe('Cloud Architecture Forum');

      const byCategory = await request(app)
        .get('/api/events/search?category=concert')
        .set('Authorization', `Bearer ${token}`);
      expect(byCategory.statusCode).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);

      const byPrice = await request(app)
        .get('/api/events/search?minPrice=300&maxPrice=600')
        .set('Authorization', `Bearer ${token}`);
      expect(byPrice.statusCode).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].name).toBe('Cloud Architecture Forum');

      const startStr = new Date(day5.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const endStr = day5.toISOString().slice(0, 10);
      const byDate = await request(app)
        .get(`/api/events/search?startDate=${startStr}&endDate=${endStr}`)
        .set('Authorization', `Bearer ${token}`);
      expect(byDate.statusCode).toBe(200);
      expect(byDate.body.events).toHaveLength(1);
      expect(byDate.body.events[0].name).toBe('Indie Rock Concert');
    });

    it('should return 400 when minPrice exceeds maxPrice or startDate exceeds endDate', async () => {
      const token = makeToken('user');

      const priceRes = await request(app)
        .get('/api/events/search?minPrice=1000&maxPrice=200')
        .set('Authorization', `Bearer ${token}`);
      expect(priceRes.statusCode).toBe(400);

      const dateRes = await request(app)
        .get('/api/events/search?startDate=2027-05-10&endDate=2027-05-01')
        .set('Authorization', `Bearer ${token}`);
      expect(dateRes.statusCode).toBe(400);
    });
  });

  describe('GET /api/events/:id', () => {
    it('should return 401 when unauthenticated', async () => {
      const createdEvent = await Event.create(buildEventPayload());
      const res = await request(app).get(`/api/events/${createdEvent._id}`);
      expect(res.statusCode).toBe(401);
    });

    it('should return a single event with status 200 when found', async () => {
      const payload = buildEventPayload();
      const createdEvent = await Event.create(payload);

      const res = await request(app)
        .get(`/api/events/${createdEvent._id}`)
        .set('Authorization', `Bearer ${makeToken('user')}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.event._id).toBe(createdEvent._id.toString());
      expect(res.body.event.name).toBe(payload.name);
    });

    it('should return 404 when event does not exist and 400 for invalid ID', async () => {
      const token = makeToken('user');
      const missingId = new mongoose.Types.ObjectId().toString();

      const notFoundRes = await request(app)
        .get(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(notFoundRes.statusCode).toBe(404);

      const badIdRes = await request(app)
        .get('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${token}`);
      expect(badIdRes.statusCode).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('should return 403 for non-admin and update event for admin', async () => {
      const event = await Event.create(buildEventPayload());

      const forbiddenRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('user')}`)
        .send({ name: 'Hacked Name' });
      expect(forbiddenRes.statusCode).toBe(403);

      const res = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('admin')}`)
        .send({ name: 'Updated Summit', price: 750 });

      expect(res.statusCode).toBe(200);
      expect(res.body.event.name).toBe('Updated Summit');
      expect(res.body.event.price).toBe(750);
    });

    it('should return 409 when updating eventCode to a code already used by another event', async () => {
      const event1 = await Event.create(buildEventPayload({ eventCode: 'CODE-ONE' }));
      const event2 = await Event.create(buildEventPayload({ eventCode: 'CODE-TWO' }));

      const res = await request(app)
        .put(`/api/events/${event2._id}`)
        .set('Authorization', `Bearer ${makeToken('admin')}`)
        .send({ eventCode: event1.eventCode });

      expect(res.statusCode).toBe(409);
      expect(res.body).toHaveProperty('message');
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('should return 401 when unauthenticated and 403 when non-admin', async () => {
      const event = await Event.create(buildEventPayload());

      const unauthRes = await request(app).delete(`/api/events/${event._id}`);
      expect(unauthRes.statusCode).toBe(401);

      const forbiddenRes = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('user')}`);
      expect(forbiddenRes.statusCode).toBe(403);
    });

    it('should delete an event as admin and return 200', async () => {
      const event = await Event.create(buildEventPayload());

      const res = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${makeToken('admin')}`);

      expect(res.statusCode).toBe(200);
      expect(await Event.findById(event._id)).toBeNull();
    });

    it('should return 409 when deleting an event with confirmed bookings, but allow when cancelled', async () => {
      const eventWithConfirmed = await Event.create(buildEventPayload());
      await Booking.create({
        user: new mongoose.Types.ObjectId(),
        event: eventWithConfirmed._id,
        tickets: 2,
        totalPrice: eventWithConfirmed.price * 2,
        status: 'confirmed',
      });

      const conflictRes = await request(app)
        .delete(`/api/events/${eventWithConfirmed._id}`)
        .set('Authorization', `Bearer ${makeToken('admin')}`);
      expect(conflictRes.statusCode).toBe(409);

      const eventWithCancelled = await Event.create(buildEventPayload());
      await Booking.create({
        user: new mongoose.Types.ObjectId(),
        event: eventWithCancelled._id,
        tickets: 2,
        totalPrice: eventWithCancelled.price * 2,
        status: 'cancelled',
      });

      const okRes = await request(app)
        .delete(`/api/events/${eventWithCancelled._id}`)
        .set('Authorization', `Bearer ${makeToken('admin')}`);
      expect(okRes.statusCode).toBe(200);
    });
  });
});
