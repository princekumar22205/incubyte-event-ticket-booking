import { useState } from 'react';
import { X } from 'lucide-react';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

const getInitialFormState = (initialData) => {
  if (!initialData) {
    return {
      eventCode: '',
      name: '',
      venue: '',
      category: 'conference',
      date: '',
      price: 0,
      availableSeats: 50,
    };
  }

  return {
    eventCode: initialData.eventCode || '',
    name: initialData.name || '',
    venue: initialData.venue || '',
    category: initialData.category || 'conference',
    date: toLocalDateTimeInput(initialData.date),
    price: initialData.price ?? 0,
    availableSeats: initialData.availableSeats ?? 50,
  };
};

export default function EventFormModal({ onClose, onSubmit, initialData }) {
  const [form, setForm] = useState(() => getInitialFormState(initialData));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedDate = new Date(form.date);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
      setError('Event date and time must be in the future.');
      return;
    }

    const seats = Number(form.availableSeats);
    if (!Number.isInteger(seats) || seats < 0) {
      setError('Available seats must be a non-negative whole number.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        eventCode: form.eventCode.trim(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        category: form.category,
        date: parsedDate.toISOString(),
        price: Number(form.price),
        availableSeats: seats,
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">
            {initialData ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event form modal"
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Event Code
              </label>
              <input
                required
                placeholder="EVT-101"
                value={form.eventCode}
                onChange={handleChange('eventCode')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={handleChange('category')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm capitalize focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Event Name
            </label>
            <input
              required
              placeholder="Cloud & AI Summit"
              value={form.name}
              onChange={handleChange('name')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Venue
            </label>
            <input
              required
              placeholder="Bengaluru Convention Center"
              value={form.venue}
              onChange={handleChange('venue')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                value={form.date}
                onChange={handleChange('date')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Price (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.price}
                onChange={handleChange('price')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Available Seats
              </label>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={form.availableSeats}
                onChange={handleChange('availableSeats')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? 'Saving...' : initialData ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
