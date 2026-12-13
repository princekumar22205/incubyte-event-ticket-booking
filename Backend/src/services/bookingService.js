const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Event = require('../models/Event');

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const assertValidObjectId = (id, label = 'ID') => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(`Invalid ${label}`, 400);
  }
};

const parseStrictPositiveInt = (value) => {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') {
    return NaN;
  }
  const num = Number(value);
  return Number.isInteger(num) && num >= 1 ? num : NaN;
};

const bookEventTickets = async (eventId, ticketsCount, userId) => {
  assertValidObjectId(eventId, 'event ID');

  const count = parseStrictPositiveInt(ticketsCount);
  if (Number.isNaN(count)) {
    throw createHttpError('Tickets must be a whole number of at least 1', 400);
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw createHttpError('Event not found', 404);
  }

  const now = new Date();
  if (new Date(event.date) <= now) {
    throw createHttpError('Cannot book tickets for an event that has already started or passed', 400);
  }

  const updatedEvent = await Event.findOneAndUpdate(
    { _id: eventId, date: { $gt: now }, availableSeats: { $gte: count } },
    { $inc: { availableSeats: -count } },
    { returnDocument: 'after' }
  );

  if (!updatedEvent) {
    const latestEvent = await Event.findById(eventId);
    if (latestEvent && new Date(latestEvent.date) <= new Date()) {
      throw createHttpError('Cannot book tickets for an event that has already started or passed', 400);
    }
    throw createHttpError('Not enough available seats', 400);
  }

  return Booking.create({
    user: userId,
    event: updatedEvent._id,
    tickets: count,
    totalPrice: updatedEvent.price * count,
    status: 'confirmed',
  });
};

const getMyBookings = async (userId) =>
  Booking.find({ user: userId })
    .populate('event', 'eventCode name venue category date price')
    .sort({ createdAt: -1 });

const cancelBookingById = async (bookingId, userId) => {
  assertValidObjectId(bookingId, 'booking ID');

  const booking = await Booking.findById(bookingId).populate('event', 'date');
  if (!booking) {
    throw createHttpError('Booking not found', 404);
  }

  if (booking.user.toString() !== userId.toString()) {
    throw createHttpError('Forbidden: only the user who made the booking can cancel it', 403);
  }

  if (booking.status === 'cancelled') {
    throw createHttpError('Booking is already cancelled', 400);
  }

  if (booking.event && new Date(booking.event.date) <= new Date()) {
    throw createHttpError('Cannot cancel a booking after the event has started', 400);
  }

  const cancelledBooking = await Booking.findOneAndUpdate(
    { _id: bookingId, status: 'confirmed' },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  );

  if (!cancelledBooking) {
    throw createHttpError('Booking is already cancelled', 400);
  }

  const eventId = booking.event?._id || booking.event;
  await Event.findByIdAndUpdate(eventId, {
    $inc: { availableSeats: booking.tickets },
  });

  return cancelledBooking;
};

module.exports = {
  bookEventTickets,
  getMyBookings,
  cancelBookingById,
};
