const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Event = require('../models/Event');

const createBooking = async ({ eventId, seats }, userId) => {
  const seatCount = Number(seats);

  if (!eventId || !mongoose.Types.ObjectId.isValid(eventId) || !Number.isInteger(seatCount) || seatCount < 1) {
    const error = new Error('Valid eventId and positive integer seats count are required');
    error.statusCode = 400;
    throw error;
  }

  const existingEvent = await Event.findById(eventId);
  if (!existingEvent) {
    const error = new Error('Event not found');
    error.statusCode = 404;
    throw error;
  }

  const updatedEvent = await Event.findOneAndUpdate(
    { _id: eventId, availableSeats: { $gte: seatCount } },
    { $inc: { availableSeats: -seatCount } },
    { new: true }
  );

  if (!updatedEvent) {
    const error = new Error('Not enough available seats for this event');
    error.statusCode = 400;
    throw error;
  }

  const booking = await Booking.create({
    user: userId,
    event: updatedEvent._id,
    seats: seatCount,
    totalPrice: updatedEvent.price * seatCount,
    status: 'confirmed',
  });

  return booking;
};

const getMyBookings = async (userId) => {
  return Booking.find({ user: userId }).sort({ createdAt: -1 });
};

const cancelBooking = async (bookingId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    const error = new Error('Invalid booking ID');
    error.statusCode = 400;
    throw error;
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    const error = new Error('Booking not found');
    error.statusCode = 404;
    throw error;
  }

  if (booking.user.toString() !== userId.toString()) {
    const error = new Error('Forbidden: you cannot cancel another user booking');
    error.statusCode = 403;
    throw error;
  }

  if (booking.status === 'cancelled') {
    const error = new Error('Booking is already cancelled');
    error.statusCode = 400;
    throw error;
  }

  booking.status = 'cancelled';
  await booking.save();

  await Event.findByIdAndUpdate(booking.event, {
    $inc: { availableSeats: booking.seats },
  });

  return booking;
};

module.exports = { createBooking, getMyBookings, cancelBooking };