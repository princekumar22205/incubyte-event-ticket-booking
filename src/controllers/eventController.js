const eventService = require('../services/eventService');

const createEvent = async (req, res) => {
  try {
    const event = await eventService.createEvent(req.body, req.user?.id);
    return res.status(201).json({
      message: 'Event created successfully',
      event,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message });
  }
};

const getEvents = async (req, res) => {
  try {
    const events = await eventService.getAllEvents();
    return res.status(200).json({ events });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message });
  }
};

const getEventById = async (req, res) => {
  try {
    const event = await eventService.getEventById(req.params.id);
    return res.status(200).json({ event });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message });
  }
};

module.exports = { createEvent, getEvents, getEventById };