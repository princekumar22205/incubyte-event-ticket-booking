const express = require('express');
const { getMyBookings, cancelBooking } = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/me', protect, getMyBookings);
router.post('/:id/cancel', protect, cancelBooking);

module.exports = router;