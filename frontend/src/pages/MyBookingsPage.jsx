import { useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const loadBookings = async () => {
    setLoading(true);
    try {
      const { data } = await axiosClient.get('/bookings/me');
      setBookings(data.bookings || []);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to fetch bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleCancel = async (bookingId) => {
    setMessage('');
    try {
      await axiosClient.post(`/bookings/${bookingId}/cancel`);
      setMessage('Booking cancelled and seats restored.');
      await loadBookings();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not cancel booking');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold text-slate-900 mb-6">My Bookings</h1>

      {message && (
        <div className="mb-4 p-3 rounded-lg bg-indigo-50 text-indigo-800 text-sm">{message}</div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading your bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
          You have not booked any tickets yet.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <div
              key={booking._id}
              className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-slate-500">#{booking._id.slice(-6)}</span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full capitalize ${
                      booking.status === 'confirmed'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>
                <p className="text-sm text-slate-700">
                  Event ID: <span className="font-mono">{booking.event}</span>
                </p>
                <p className="text-sm font-medium text-slate-900 mt-1">
                  Tickets: {booking.tickets} • Total Paid: ₹{booking.totalPrice}
                </p>
              </div>

              {booking.status === 'confirmed' && (
                <button
                  onClick={() => handleCancel(booking._id)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border border-rose-300 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                >
                  Cancel Booking
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}