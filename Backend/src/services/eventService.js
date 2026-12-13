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

const parseStrictInteger = (value) => {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') {
    return NaN;
  }
  const num = Number(value);
  return Number.isInteger(num) ? num : NaN;
};

const parseDateValue = (rawDate, fieldName, endOfDayIfDateOnly = false) => {
  const raw = String(rawDate).trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const parsed = new Date(isDateOnly && endOfDayIfDateOnly ? `${raw}T23:59:59.999Z` : raw);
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

  const normalizedCode = String(eventCode).trim();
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
  if (typeof price === 'boolean' || Number.isNaN(numericPrice) || numericPrice < 0) {
    throw createHttpError('Ticket price cannot be negative', 400);
  }

  const seats = parseStrictInteger(availableSeats);
  if (Number.isNaN(seats) || seats < 0) {
    throw createHttpError('Available seats must be a non-negative integer', 400);
  }

  const duplicate = await Event.findOne({ eventCode: normalizedCode });
  if (duplicate) {
    throw createHttpError('An event with this eventCode already exists', 409);
  }

  try {
    return await Event.create({
      eventCode: normalizedCode,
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
  const { search, name, venue, category, upcoming, startDate, endDate, minPrice, maxPrice } =
    query;
  const filter = {};
  const andConditions = [];

  const searchTerm = (search || name || '').trim();
  if (searchTerm) {
    const regex = new RegExp(escapeRegex(searchTerm), 'i');
    andConditions.push({
      $or: [{ name: regex }, { venue: regex }, { eventCode: regex }],
    });
  }

  if (venue && String(venue).trim()) {
    andConditions.push({
      venue: new RegExp(escapeRegex(String(venue).trim()), 'i'),
    });
  }

  if (category && String(category).trim()) {
    filter.category = String(category).trim().toLowerCase();
  }

  if (String(upcoming).toLowerCase() === 'true' || startDate || endDate) {
    const dateFilter = {};
    if (String(upcoming).toLowerCase() === 'true') {
      dateFilter.$gt = new Date();
    }
    const parsedStart = startDate ? parseDateValue(startDate, 'startDate') : null;
    const parsedEnd = endDate ? parseDateValue(endDate, 'endDate', true) : null;
    if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
      throw createHttpError('startDate cannot be after endDate', 400);
    }
    if (parsedStart) {
      dateFilter.$gte = parsedStart;
    }
    if (parsedEnd) {
      dateFilter.$lte = parsedEnd;
    }
    andConditions.push({ date: dateFilter });
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    const priceFilter = {};
    let parsedMin = null;
    let parsedMax = null;

    if (minPrice !== undefined && String(minPrice).trim() !== '') {
      parsedMin = Number(minPrice);
      if (Number.isNaN(parsedMin) || parsedMin < 0) {
        throw createHttpError('Invalid minPrice filter', 400);
      }
      priceFilter.$gte = parsedMin;
    }
    if (maxPrice !== undefined && String(maxPrice).trim() !== '') {
      parsedMax = Number(maxPrice);
      if (Number.isNaN(parsedMax) || parsedMax < 0) {
        throw createHttpError('Invalid maxPrice filter', 400);
      }
      priceFilter.$lte = parsedMax;
    }
    if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
      throw createHttpError('minPrice cannot exceed maxPrice', 400);
    }
    if (Object.keys(priceFilter).length > 0) {
      filter.price = priceFilter;
    }
  }

  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }

  return Event.find(filter).sort({ date: 1 });
};

const getEventById = async (id) => {
  assertValidObjectId(id);

  const event = await Event.findById(id);
  if (!event) {
    throw createHttpError('Event not found', 404);
  }

  return event;
};

const updateEventById = async (id, updates) => {
  assertValidObjectId(id);

  const existing = await Event.findById(id);
  if (!existing) {
    throw createHttpError('Event not found', 404);
  }

  const allowedUpdates = {};

  if (updates.eventCode !== undefined) {
    const normalizedCode = String(updates.eventCode).trim();
    if (!normalizedCode) {
      throw createHttpError('Event code cannot be empty', 400);
    }
    const duplicate = await Event.findOne({
      eventCode: normalizedCode,
      _id: { $ne: id },
    });
    if (duplicate) {
      throw createHttpError('An event with this eventCode already exists', 409);
    }
    allowedUpdates.eventCode = normalizedCode;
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
    if (typeof updates.price === 'boolean' || Number.isNaN(numericPrice) || numericPrice < 0) {
      throw createHttpError('Ticket price cannot be negative', 400);
    }
    allowedUpdates.price = numericPrice;
  }

  if (updates.availableSeats !== undefined) {
    const seats = parseStrictInteger(updates.availableSeats);
    if (Number.isNaN(seats) || seats < 0) {
      throw createHttpError('Available seats must be a non-negative integer', 400);
    }
    allowedUpdates.availableSeats = seats;
  }

  try {
    return await Event.findByIdAndUpdate(id, allowedUpdates, {
      returnDocument: 'after',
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

  const count = parseStrictInteger(seatsToAdd);
  if (Number.isNaN(count) || count < 1) {
    throw createHttpError('Seats must be a positive integer', 400);
  }

  const updatedEvent = await Event.findByIdAndUpdate(
    id,
    { $inc: { availableSeats: count } },
    { returnDocument: 'after', runValidators: true }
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
  getEventById,
  updateEventById,
  deleteEventById,
  addSeatsToEvent,
};
