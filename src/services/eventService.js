const Event = require('../models/Event');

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

const getAllEvents = async () => {
  return Event.find().sort({ date: 1 });
};

module.exports = { createEvent, getAllEvents };