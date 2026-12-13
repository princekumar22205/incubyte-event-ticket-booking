const eventService = require('../services/eventService');

const handleControllerError = (res, error) => {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  const status = error.statusCode || 500;
  return res.status(status).json({ message: error.message });
};

const createEvent = async (req, res) => {
  try {
    const event = await eventService.createEvent(req.body, req.user?.id);
    return res.status(201).json({
      message: 'Event created successfully',
      event,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const getEvents = async (req, res) => {
  try {
    const hasQueryFilters = Object.keys(req.query || {}).length > 0;
    const events = hasQueryFilters
      ? await eventService.searchEvents(req.query)
      : await eventService.getUpcomingEvents();
    return res.status(200).json({ events });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const searchEvents = async (req, res) => {
  try {
    const events = await eventService.searchEvents(req.query);
    return res.status(200).json({ events });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const getEventById = async (req, res) => {
  try {
    const event = await eventService.getEventById(req.params.id);
    return res.status(200).json({ event });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const updateEvent = async (req, res) => {
  try {
    const event = await eventService.updateEventById(req.params.id, req.body);
    return res.status(200).json({
      message: 'Event updated successfully',
      event,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const deleteEvent = async (req, res) => {
  try {
    await eventService.deleteEventById(req.params.id);
    return res.status(200).json({
      message: 'Event deleted successfully',
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const addSeats = async (req, res) => {
  try {
    const event = await eventService.addSeatsToEvent(req.params.id, req.body.seats);
    return res.status(200).json({
      message: 'Seats added successfully',
      event,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

module.exports = {
  createEvent,
  getEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  addSeats,
};