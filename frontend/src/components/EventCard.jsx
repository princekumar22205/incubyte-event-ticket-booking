import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, Users, Tag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CATEGORY_COLORS = {
  concert: 'bg-purple-100 text-purple-700',
  conference: 'bg-blue-100 text-blue-700',
  sports: 'bg-emerald-100 text-emerald-700',
  theatre: 'bg-amber-100 text-amber-700',
};

export default function EventCard({ event, onBook }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState(1);
  const [bookingLoading, setBookingLoading] = useState(false);

  const soldOut = event.availableSeats === 0;

  const handleBookClick = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setBookingLoading(true);
    try {
      await onBook(event._id, Number(tickets));
      setTickets(1);
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            className={`text-xs font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full ${
              CATEGORY_COLORS[event.category] || 'bg-slate-100 text-slate-700'
            }`}
          >
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
            {event.eventCode}
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900 mb-3">{event.name}</h3>

        <div className="space-y-2 text-sm text-slate-600 mb-5">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <span>{new Date(event.date).toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="flex items-center gap-1.5 font-semibold text-slate-900">
              <Tag className="w-4 h-4 text-indigo-500" />
              ₹{event.price}
            </span>
            <span
              className={`flex items-center gap-1.5 text-xs font-medium ${
                soldOut ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              <Users className="w-4 h-4" />
              {soldOut ? 'Sold Out' : `${event.availableSeats} seats left`}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
        <input
          type="number"
          min={1}
          max={Math.max(1, event.availableSeats)}
          disabled={soldOut || bookingLoading}
          value={tickets}
          onChange={(e) => setTickets(e.target.value)}
          className="w-20 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
        />
        <button
          onClick={handleBookClick}
          disabled={soldOut || bookingLoading}
          className="flex-1 py-2 px-4 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition cursor-pointer"
        >
          {soldOut ? 'Sold Out' : bookingLoading ? 'Booking...' : 'Book Tickets'}
        </button>
      </div>
    </div>
  );
}