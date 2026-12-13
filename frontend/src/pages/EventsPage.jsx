import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, RotateCcw, Calendar, ArrowRight } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/useAuth';
import EventCard from '../components/EventCard';
import BookingModal from '../components/BookingModal';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const queryEvents = async (activeFilters = INITIAL_FILTERS) => {
  const params = Object.fromEntries(
    Object.entries(activeFilters).filter(([, val]) => String(val).trim() !== '')
  );
  const endpoint = Object.keys(params).length > 0 ? '/events/search' : '/events';
  const { data } = await axiosClient.get(endpoint, { params });
  return data.events || [];
};

export default function EventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(isAuthenticated);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const refreshEvents = useCallback(async (activeFilters = INITIAL_FILTERS) => {
    setLoading(true);
    setFeedback({ type: '', text: '' });
    try {
      const loaded = await queryEvents(activeFilters);
      setEvents(loaded);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load events',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let active = true;
    queryEvents(INITIAL_FILTERS)
      .then((loaded) => {
        if (active) {
          setEvents(loaded);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'error',
            text: err.response?.data?.message || 'Failed to load events',
          });
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleSearch = (e) => {
    e.preventDefault();
    refreshEvents(filters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    refreshEvents(INITIAL_FILTERS);
  };

  const handleOpenBooking = (event) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSelectedEvent(event);
  };

  const handleConfirmBooking = async (eventId, tickets) => {
    setFeedback({ type: '', text: '' });
    await axiosClient.post(`/events/${eventId}/book`, { tickets });
    const eventName = selectedEvent?.name || 'event';
    await refreshEvents(filters);
    setFeedback({
      type: 'success',
      text: `Confirmed ${tickets} ticket(s) for ${eventName}.`,
    });
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-5">
            <Calendar className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-3">
            Discover &amp; Book Live Events
          </h1>
          <p className="text-slate-600 max-w-xl mx-auto mb-8">
            Sign in or create an account to browse upcoming concerts, conferences, sports matches,
            and theatre shows, filter by date or price, and book your tickets instantly.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
            >
              Sign In
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl text-sm font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">Upcoming Events</h1>
        <p className="text-slate-600 mt-1">
          Search by name, venue, category, date range, or price range and book tickets.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <input
          placeholder="Search event name..."
          value={filters.name}
          onChange={(e) => setFilters({ ...filters, name: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <input
          placeholder="Venue..."
          value={filters.venue}
          onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Categories</option>
          <option value="concert">Concert</option>
          <option value="conference">Conference</option>
          <option value="sports">Sports</option>
          <option value="theatre">Theatre</option>
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={filters.minPrice}
            onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={filters.maxPrice}
            onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <input
          type="date"
          aria-label="Start Date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <input
          type="date"
          aria-label="End Date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <div className="sm:col-span-2 flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Search
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>
      </form>

      {feedback.text && (
        <div
          className={`mb-6 p-3.5 rounded-xl text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500 text-center py-12">Loading events...</p>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
          No upcoming events matched your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <EventCard
              key={event._id}
              event={event}
              onBook={() => handleOpenBooking(event)}
            />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          key={selectedEvent._id}
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </div>
  );
}
