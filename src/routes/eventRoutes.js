const express = require('express');
const { createEvent, getEvents, getEventById } = require('../controllers/eventController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', getEvents);
router.get('/:id', getEventById);
router.post('/', protect, authorize('organizer'), createEvent);

module.exports = router;