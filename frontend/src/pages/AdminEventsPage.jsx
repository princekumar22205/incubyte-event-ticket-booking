import { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Armchair } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import EventFormModal from '../components/EventFormModal';

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadEvents = async () => {
    const { data } = await axiosClient.get('/events/search');
    setEvents(data.events || []);
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleSaveEvent = async (payload) => {
    if (editingEvent) {
      await axiosClient.put(`/events/${editingEvent._id}`, payload);
      setFeedback({ type: 'success', text: 'Event updated successfully.' });
    } else {
      await axiosClient.post('/events', payload);
      setFeedback({ type: 'success', text: 'Event created successfully.' });
    }
    await loadEvents();
  };

  const handleDelete = async (id) => {
    setFeedback({ type: '', text: '' });
    try {
      await axiosClient.delete(`/events/${id}`);
      setFeedback({ type: 'success', text: 'Event deleted.' });
      await loadEvents();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to delete event',
      });
    }
  };

  const handleAddSeats = async (id) => {
    const seats = Number(seatInputs[id] || 0);
    if (!Number.isInteger(seats) || seats < 1) return;

    setFeedback({ type: '', text: '' });
    try {
      await axiosClient.post(`/events/${id}/add-seats`, { seats });
      setSeatInputs({ ...seatInputs, [id]: '' });
      setFeedback({ type: 'success', text: `Added ${seats} seats.` });
      await loadEvents();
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
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Venue</th>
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
                <td className="px-4 py-3">₹{ev.price}</td>
                <td className="px-4 py-3 font-semibold">{ev.availableSeats}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      placeholder="+50"
                      value={seatInputs[ev._id] || ''}
                      onChange={(e) => setSeatInputs({ ...seatInputs, [ev._id]: e.target.value })}
                      className="w-20 px-2 py-1 border border-slate-300 rounded text-xs"
                    />
                    <button
                      onClick={() => handleAddSeats(ev._id)}
                      title="Add Seats"
                      className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Armchair className="w-4 h-4" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    onClick={() => {
                      setEditingEvent(ev);
                      setModalOpen(true);
                    }}
                    className="p-1.5 rounded text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(ev._id)}
                    className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <EventFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveEvent}
        initialData={editingEvent}
      />
    </div>
  );
}