const mongoose = require('mongoose');
const Event = require('../models/Event');
const { EVENT_CATEGORIES } = require('../models/Event');
const Booking = require('../models/Booking');

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const assertValidObjectId = (id) => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError('Invalid event ID', 400);
  }
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseDateValue = (rawDate, fieldName) => {
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(`Invalid ${fieldName} value`, 400);
  }
  return parsed;
};

const createEvent = async (payload, userId) => {
  const { eventCode, name, venue, category, date, price, availableSeats } = payload;

  if (
    !eventCode ||
    !String(eventCode).trim() ||
    !name ||
    !String(name).trim() ||
    !venue ||
    !String(venue).trim() ||
    !category ||
    !date ||
    price === undefined ||
    availableSeats === undefined
  ) {
    throw createHttpError(
      'eventCode, name, venue, category, date, price, and availableSeats are required',
      400
    );
  }

  const normalizedCategory = String(category).trim().toLowerCase();
  if (!EVENT_CATEGORIES.includes(normalizedCategory)) {
    throw createHttpError(
      'Category must be one of concert, conference, sports, or theatre',
      400
    );
  }

  const parsedDate = parseDateValue(date, 'date');
  if (parsedDate <= new Date()) {
    throw createHttpError('Event date and time must be in the future', 400);
  }

  const numericPrice = Number(price);
  if (Number.isNaN(numericPrice) || numericPrice < 0) {
    throw createHttpError('Ticket price cannot be negative', 400);
  }

  const seats = Number(availableSeats);
  if (!Number.isInteger(seats) || seats < 0) {
    throw createHttpError('Available seats must be a non-negative integer', 400);
  }

  try {
    return await Event.create({
      eventCode: String(eventCode).trim(),
      name: String(name).trim(),
      venue: String(venue).trim(),
      category: normalizedCategory,
      date: parsedDate,
      price: numericPrice,
      availableSeats: seats,
      createdBy: userId,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError('An event with this eventCode already exists', 409);
    }
    throw error;
  }
};

const getUpcomingEvents = async () => {
  return Event.find({ date: { $gt: new Date() } }).sort({ date: 1 });
};

const searchEvents = async (query = {}) => {
  const { name, venue, category, startDate, endDate, minPrice, maxPrice } = query;
  const filter = {};

  if (name && String(name).trim()) {
    filter.name = new RegExp(escapeRegex(String(name).trim()), 'i');
  }

  if (venue && String(venue).trim()) {
    filter.venue = new RegExp(escapeRegex(String(venue).trim()), 'i');
  }

  if (category && String(category).trim()) {
    filter.category = String(category).trim().toLowerCase();
  }

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) {
      filter.date.$gte = parseDateValue(startDate, 'startDate');
    }
    if (endDate) {
      filter.date.$lte = parseDateValue(endDate, 'endDate');
    }
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined && String(minPrice).trim() !== '') {
      const min = Number(minPrice);
      if (Number.isNaN(min) || min < 0) {
        throw createHttpError('Invalid minPrice filter', 400);
      }
      filter.price.$gte = min;
    }
    if (maxPrice !== undefined && String(maxPrice).trim() !== '') {
      const max = Number(maxPrice);
      if (Number.isNaN(max) || max < 0) {
        throw createHttpError('Invalid maxPrice filter', 400);
      }
      filter.price.$lte = max;
    }
  }

  return Event.find(filter).sort({ date: 1 });
};

const updateEventById = async (id, updates) => {
  assertValidObjectId(id);

  const existing = await Event.findById(id);
  if (!existing) {
    throw createHttpError('Event not found', 404);
  }

  const allowedUpdates = {};

  if (updates.eventCode !== undefined) {
    if (!String(updates.eventCode).trim()) {
      throw createHttpError('Event code cannot be empty', 400);
    }
    allowedUpdates.eventCode = String(updates.eventCode).trim();
  }

  if (updates.name !== undefined) {
    if (!String(updates.name).trim()) {
      throw createHttpError('Event name cannot be empty', 400);
    }
    allowedUpdates.name = String(updates.name).trim();
  }

  if (updates.venue !== undefined) {
    if (!String(updates.venue).trim()) {
      throw createHttpError('Event venue cannot be empty', 400);
    }
    allowedUpdates.venue = String(updates.venue).trim();
  }

  if (updates.category !== undefined) {
    const normalizedCategory = String(updates.category).trim().toLowerCase();
    if (!EVENT_CATEGORIES.includes(normalizedCategory)) {
      throw createHttpError(
        'Category must be one of concert, conference, sports, or theatre',
        400
      );
    }
    allowedUpdates.category = normalizedCategory;
  }

  if (updates.date !== undefined) {
    const parsedDate = parseDateValue(updates.date, 'date');
    if (parsedDate <= new Date()) {
      throw createHttpError('Event date and time must be in the future', 400);
    }
    allowedUpdates.date = parsedDate;
  }

  if (updates.price !== undefined) {
    const numericPrice = Number(updates.price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      throw createHttpError('Ticket price cannot be negative', 400);
    }
    allowedUpdates.price = numericPrice;
  }

  if (updates.availableSeats !== undefined) {
    const seats = Number(updates.availableSeats);
    if (!Number.isInteger(seats) || seats < 0) {
      throw createHttpError('Available seats must be a non-negative integer', 400);
    }
    allowedUpdates.availableSeats = seats;
  }

  try {
    return await Event.findByIdAndUpdate(id, allowedUpdates, {
      new: true,
      runValidators: true,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError('An event with this eventCode already exists', 409);
    }
    throw error;
  }
};

const deleteEventById = async (id) => {
  assertValidObjectId(id);

  const existing = await Event.findById(id);
  if (!existing) {
    throw createHttpError('Event not found', 404);
  }

  const hasConfirmedBooking = await Booking.exists({
    event: id,
    status: 'confirmed',
  });

  if (hasConfirmedBooking) {
    throw createHttpError('Cannot delete an event with confirmed bookings', 409);
  }

  await Event.findByIdAndDelete(id);
  return existing;
};
const addSeatsToEvent = async (id, seatsToAdd) => {
  assertValidObjectId(id);

  const count = Number(seatsToAdd);
  if (!Number.isInteger(count) || count < 1) {
    throw createHttpError('Seats must be a positive integer', 400);
  }

  const updatedEvent = await Event.findByIdAndUpdate(
    id,
    { $inc: { availableSeats: count } },
    { new: true, runValidators: true }
  );

  if (!updatedEvent) {
    throw createHttpError('Event not found', 404);
  }

  return updatedEvent;
};

module.exports = {
  createEvent,
  getUpcomingEvents,
  searchEvents,
  updateEventById,
  deleteEventById,
  addSeatsToEvent
};