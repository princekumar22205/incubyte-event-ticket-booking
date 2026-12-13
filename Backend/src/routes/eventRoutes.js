const express = require('express');
const {
  createEvent,
  getEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  addSeats,
} = require('../controllers/eventController');
const { bookEventTickets } = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, getEvents);
router.get('/search', protect, searchEvents);
router.get('/:id', protect, getEventById);
router.post('/', protect, authorize('admin'), createEvent);
router.put('/:id', protect, authorize('admin'), updateEvent);
router.delete('/:id', protect, authorize('admin'), deleteEvent);
router.post('/:id/book', protect, bookEventTickets);
router.post('/:id/add-seats', protect, authorize('admin'), addSeats);

module.exports = router;
