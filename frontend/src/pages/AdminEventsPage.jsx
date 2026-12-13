import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Armchair } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import EventFormModal from '../components/EventFormModal';

const fetchAllEvents = async () => {
  const { data } = await axiosClient.get('/events/search');
  return data.events || [];
};

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const refreshEvents = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await fetchAllEvents();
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
    let active = true;
    fetchAllEvents()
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
  }, []);

  const handleSaveEvent = async (payload) => {
    if (editingEvent) {
      await axiosClient.put(`/events/${editingEvent._id}`, payload);
      setFeedback({ type: 'success', text: 'Event updated successfully.' });
    } else {
      await axiosClient.post('/events', payload);
      setFeedback({ type: 'success', text: 'Event created successfully.' });
    }
    await refreshEvents();
  };

  const handleDelete = async (id) => {
    setFeedback({ type: '', text: '' });
    try {
      await axiosClient.delete(`/events/${id}`);
      await refreshEvents();
      setFeedback({ type: 'success', text: 'Event deleted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to delete event',
      });
    }
  };

  const handleAddSeats = async (id) => {
    const seats = Number(seatInputs[id] || 0);
    if (!Number.isInteger(seats) || seats < 1) {
      setFeedback({
        type: 'error',
        text: 'Please enter a positive whole number of seats to add.',
      });
      return;
    }

    setFeedback({ type: '', text: '' });
    try {
      await axiosClient.post(`/events/${id}/add-seats`, { seats });
      setSeatInputs((prev) => ({ ...prev, [id]: '' }));
      await refreshEvents();
      setFeedback({ type: 'success', text: `Added ${seats} seats.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to add seats',
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Admin Event Management</h1>
          <p className="text-slate-600 text-sm mt-1">
            Create, update, delete events, and top up available seat inventory.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setModalOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Event
        </button>
      </div>

      {feedback.text && (
        <div
          className={`mb-5 p-3.5 rounded-xl text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
        {loading ? (
          <p className="p-8 text-center text-slate-500 text-sm">Loading events...</p>
        ) : events.length === 0 ? (
          <p className="p-8 text-center text-slate-500 text-sm">
            No events created yet. Click &ldquo;New Event&rdquo; to add one.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Venue</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Add Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((ev) => (
                <tr key={ev._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-mono text-xs">{ev.eventCode}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{ev.name}</td>
                  <td className="px-4 py-3 capitalize">{ev.category}</td>
                  <td className="px-4 py-3">{ev.venue}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {new Date(ev.date).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">₹{ev.price}</td>
                  <td className="px-4 py-3 font-semibold">{ev.availableSeats}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        placeholder="+50"
                        value={seatInputs[ev._id] || ''}
                        onChange={(e) => setSeatInputs({ ...seatInputs, [ev._id]: e.target.value })}
                        className="w-20 px-2 py-1 border border-slate-300 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSeats(ev._id)}
                        title="Add Seats"
                        aria-label={`Add seats to ${ev.name}`}
                        className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Armchair className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEvent(ev);
                        setModalOpen(true);
                      }}
                      title="Edit Event"
                      aria-label={`Edit ${ev.name}`}
                      className="p-1.5 rounded text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ev._id)}
                      title="Delete Event"
                      aria-label={`Delete ${ev.name}`}
                      className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <EventFormModal
          key={editingEvent?._id || 'new'}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSaveEvent}
          initialData={editingEvent}
        />
      )}
    </div>
  );
}
