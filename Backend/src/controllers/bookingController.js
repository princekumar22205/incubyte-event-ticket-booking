const bookingService = require('../services/bookingService');

const handleControllerError = (res, error) => {
  if (error.name === 'ValidationError') {
    return res.status(400).json({ message: error.message });
  }
  const status = error.statusCode || 500;
  return res.status(status).json({ message: error.message });
};

const bookEventTickets = async (req, res) => {
  try {
    const booking = await bookingService.bookEventTickets(
      req.params.id,
      req.body.tickets,
      req.user.id
    );
    return res.status(201).json({
      message: 'Tickets booked successfully',
      booking,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const getMyBookings = async (req, res) => {
  try {
    const bookings = await bookingService.getMyBookings(req.user.id);
    return res.status(200).json({ bookings });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

const cancelBooking = async (req, res) => {
  try {
    const booking = await bookingService.cancelBookingById(req.params.id, req.user.id);
    return res.status(200).json({
      message: 'Booking cancelled successfully',
      booking,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

module.exports = {
  bookEventTickets,
  getMyBookings,
  cancelBooking,
};