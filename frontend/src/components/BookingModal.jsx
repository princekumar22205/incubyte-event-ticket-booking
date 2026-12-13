import { useState } from 'react';
import { X, Ticket, MapPin, Calendar } from 'lucide-react';

export default function BookingModal({ event, onClose, onConfirm }) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!event) return null;

  const qty = Number(tickets);
  const totalPrice = (Number.isFinite(qty) && qty > 0 ? qty : 0) * Number(event.price || 0);
  const hasStarted = new Date(event.date) <= new Date();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (hasStarted) {
      setError('This event has already started and cannot be booked.');
      return;
    }
    if (!Number.isInteger(qty) || qty < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (qty > event.availableSeats) {
      setError(`Only ${event.availableSeats} seat(s) available.`);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onConfirm(event._id, qty);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-indigo-600">
            <Ticket className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900">Book Tickets</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 rounded-xl p-4 mb-4 border border-slate-100">
          <p className="text-xs font-mono text-slate-500">{event.eventCode}</p>
          <h3 className="font-bold text-slate-900 text-base">{event.name}</h3>
          <div className="mt-2 space-y-1 text-xs text-slate-600">
            <p className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {event.venue}
            </p>
            <p className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {new Date(event.date).toLocaleString()}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Number of Tickets (Available: {event.availableSeats})
            </label>
            <input
              type="number"
              min={1}
              max={event.availableSeats}
              step={1}
              required
              value={tickets}
              onChange={(e) => setTickets(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between py-3 px-4 rounded-xl bg-indigo-50/70 text-sm">
            <span className="text-slate-700 font-medium">Total Amount</span>
            <span className="text-lg font-bold text-indigo-700">₹{totalPrice}</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || hasStarted || event.availableSeats <= 0}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
