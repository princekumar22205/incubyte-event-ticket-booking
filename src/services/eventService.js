const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booking = require('../models/Booking');

const assertValidObjectId = (id) => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid event ID');
    error.statusCode = 400;
    throw error;
  }
};

const createEvent = async (payload, userId) => {
  const { title, description, date, venue, price, totalSeats } = payload;

  if (!title || !description || !date || !venue || price === undefined || totalSeats === undefined) {
    const error = new Error('Title, description, date, venue, price, and totalSeats are required');
    error.statusCode = 400;
    throw error;
  }

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
    const error = new Error('Event date must be a valid future date');
    error.statusCode = 400;
    throw error;
  }

  if (Number(price) < 0) {
    const error = new Error('Ticket price cannot be negative');
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isInteger(Number(totalSeats)) || Number(totalSeats) < 1) {
    const error = new Error('Total seats must be at least 1');
    error.statusCode = 400;
    throw error;
  }

  const seats = Number(totalSeats);

  const event = await Event.create({
    title,
    description,
    date: parsedDate,
    venue,
    price: Number(price),
    totalSeats: seats,
    availableSeats: seats,
    createdBy: userId,
  });

  return event;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getAllEvents = async ({ search, venue, upcoming } = {}) => {
  const filter = {};

  if (search && String(search).trim()) {
    const safePattern = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ title: safePattern }, { description: safePattern }];
  }

  if (venue && String(venue).trim()) {
    filter.venue = new RegExp(escapeRegex(String(venue).trim()), 'i');
  }

  if (upcoming === true || String(upcoming).toLowerCase() === 'true') {
    filter.date = { $gt: new Date() };
  }

  return Event.find(filter).sort({ date: 1 });
};

const getEventById = async (id) => {
  assertValidObjectId(id);

  const event = await Event.findById(id);
  if (!event) {
    const error = new Error('Event not found');
    error.statusCode = 404;
    throw error;
  }

  return event;
};

const updateEventById = async (id, updates) => {
  assertValidObjectId(id);

  const existing = await Event.findById(id);
  if (!existing) {
    const error = new Error('Event not found');
    error.statusCode = 404;
    throw error;
  }

  const allowedUpdates = {};

  if (updates.title !== undefined) {
    if (!String(updates.title).trim()) {
      const error = new Error('Event title cannot be empty');
      error.statusCode = 400;
      throw error;
    }
    allowedUpdates.title = updates.title;
  }

  if (updates.description !== undefined) {
    if (!String(updates.description).trim()) {
      const error = new Error('Event description cannot be empty');
      error.statusCode = 400;
      throw error;
    }
    allowedUpdates.description = updates.description;
  }

  if (updates.venue !== undefined) {
    if (!String(updates.venue).trim()) {
      const error = new Error('Event venue cannot be empty');
      error.statusCode = 400;
      throw error;
    }
    allowedUpdates.venue = updates.venue;
  }

  if (updates.date !== undefined) {
    const parsedDate = new Date(updates.date);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
      const error = new Error('Event date must be a valid future date');
      error.statusCode = 400;
      throw error;
    }
    allowedUpdates.date = parsedDate;
  }

  if (updates.price !== undefined) {
    const numericPrice = Number(updates.price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      const error = new Error('Ticket price cannot be negative');
      error.statusCode = 400;
      throw error;
    }
    allowedUpdates.price = numericPrice;
  }

  if (updates.totalSeats !== undefined) {
    const nextTotalSeats = Number(updates.totalSeats);
    if (!Number.isInteger(nextTotalSeats) || nextTotalSeats < 1) {
      const error = new Error('Total seats must be at least 1');
      error.statusCode = 400;
      throw error;
    }

    const bookedSeats = existing.totalSeats - existing.availableSeats;
    if (nextTotalSeats < bookedSeats) {
      const error = new Error('Total seats cannot be less than already booked seats');
      error.statusCode = 400;
      throw error;
    }

    allowedUpdates.totalSeats = nextTotalSeats;
    allowedUpdates.availableSeats = nextTotalSeats - bookedSeats;
  }

  return Event.findByIdAndUpdate(id, allowedUpdates, {
    new: true,
    runValidators: true,
  });
};

const deleteEventById = async (id) => {
  assertValidObjectId(id);

  const existingEvent = await Event.findById(id);
  if (!existingEvent) {
    const error = new Error('Event not found');
    error.statusCode = 404;
    throw error;
  }

  const hasConfirmedBooking = await Booking.exists({
    event: id,
    status: 'confirmed',
  });

  if (hasConfirmedBooking) {
    const error = new Error('Cannot delete an event with confirmed bookings');
    error.statusCode = 409;
    throw error;
  }

  await Event.findByIdAndDelete(id);
  return existingEvent;
};


module.exports = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEventById,
  deleteEventById,
};