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

const bookEventTickets = async (eventId, ticketsCount, userId) => {
  assertValidObjectId(eventId, 'event ID');

  const count = Number(ticketsCount);
  if (!Number.isInteger(count) || count < 1) {
    throw createHttpError('Tickets must be a positive integer', 400);
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw createHttpError('Event not found', 404);
  }

  const updatedEvent = await Event.findOneAndUpdate(
    { _id: eventId, availableSeats: { $gte: count } },
    { $inc: { availableSeats: -count } },
    { new: true }
  );

  if (!updatedEvent) {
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

const getMyBookings = async (userId) => {
  return Booking.find({ user: userId }).sort({ createdAt: -1 });
};

const cancelBookingById = async (bookingId, userId) => {
  assertValidObjectId(bookingId, 'booking ID');

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw createHttpError('Booking not found', 404);
  }

  if (booking.user.toString() !== userId.toString()) {
    throw createHttpError('Forbidden: only the user who made the booking can cancel it', 403);
  }

  if (booking.status === 'cancelled') {
    throw createHttpError('Booking is already cancelled', 400);
  }

  booking.status = 'cancelled';
  await booking.save();

  await Event.findByIdAndUpdate(booking.event, {
    $inc: { availableSeats: booking.tickets },
  });

  return booking;
};

module.exports = {
  bookEventTickets,
  getMyBookings,
  cancelBookingById,
};