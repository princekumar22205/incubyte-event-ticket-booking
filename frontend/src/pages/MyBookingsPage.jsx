import { useState, useEffect, useCallback } from 'react';
import { Calendar, MapPin, Clock } from 'lucide-react';
import axiosClient from '../api/axiosClient';

const fetchMyBookings = async () => {
  const { data } = await axiosClient.get('/bookings/me');
  return data.bookings || [];
};

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const refreshBookings = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await fetchMyBookings();
      setBookings(loaded);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to fetch bookings',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchMyBookings()
      .then((loaded) => {
        if (active) {
          setBookings(loaded);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'error',
            text: err.response?.data?.message || 'Failed to fetch bookings',
          });
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCancel = async (bookingId) => {
    setFeedback({ type: '', text: '' });
    setCancellingId(bookingId);
    try {
      await axiosClient.post(`/bookings/${bookingId}/cancel`);
      await refreshBookings();
      setFeedback({
        type: 'success',
        text: 'Booking cancelled and seats restored.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not cancel booking',
      });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold text-slate-900 mb-6">My Bookings</h1>

      {feedback.text && (
        <div
          className={`mb-4 p-3.5 rounded-xl text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading your bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
          You have not booked any tickets yet.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventInfo =
              booking.event && typeof booking.event === 'object' ? booking.event : null;
            const eventHasStarted =
              eventInfo?.date ? new Date(eventInfo.date) <= new Date() : false;
            const canCancel = booking.status === 'confirmed' && !eventHasStarted;

            return (
              <div
                key={booking._id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">
                      #{booking._id.slice(-6)}
                    </span>
                    {eventInfo?.eventCode && (
                      <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                        {eventInfo.eventCode}
                      </span>
                    )}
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

                  <h2 className="text-lg font-bold text-slate-900">
                    {eventInfo?.name || `Event #${booking.event || 'Unknown'}`}
                  </h2>

                  {eventInfo && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {eventInfo.venue}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(eventInfo.date).toLocaleString()}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-slate-800 pt-1">
                    <span>
                      Tickets: {booking.tickets} • Total: ₹{booking.totalPrice}
                    </span>
                    {booking.createdAt && (
                      <span className="flex items-center gap-1 text-xs font-normal text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        Booked on {new Date(booking.createdAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>

                {canCancel ? (
                  <button
                    type="button"
                    disabled={cancellingId === booking._id}
                    onClick={() => handleCancel(booking._id)}
                    className="px-4 py-2 rounded-lg text-sm font-semibold border border-rose-300 text-rose-600 hover:bg-rose-50 disabled:opacity-50 transition cursor-pointer shrink-0"
                  >
                    {cancellingId === booking._id ? 'Cancelling...' : 'Cancel Booking'}
                  </button>
                ) : booking.status === 'confirmed' && eventHasStarted ? (
                  <span className="text-xs font-medium text-slate-400 shrink-0">
                    Event already started
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
