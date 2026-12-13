import { MapPin, Clock, Users, Tag } from 'lucide-react';

const CATEGORY_COLORS = {
  concert: 'bg-purple-100 text-purple-700',
  conference: 'bg-blue-100 text-blue-700',
  sports: 'bg-emerald-100 text-emerald-700',
  theatre: 'bg-amber-100 text-amber-700',
};

export default function EventCard({ event, onBook }) {
  const soldOut = event.availableSeats <= 0;
  const hasStarted = new Date(event.date) <= new Date();
  const bookingDisabled = soldOut || hasStarted;

  const buttonLabel = hasStarted ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets';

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
                hasStarted
                  ? 'text-slate-500'
                  : soldOut
                    ? 'text-rose-600'
                    : 'text-emerald-600'
              }`}
            >
              <Users className="w-4 h-4" />
              {hasStarted ? 'Event started' : soldOut ? 'Sold Out' : `${event.availableSeats} seats left`}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onBook(event)}
          disabled={bookingDisabled}
          className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition cursor-pointer"
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}
