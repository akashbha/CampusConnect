import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Tag,
  Search,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { Event } from '../shared/types';

export const Events: React.FC = () => {
  const { id: eventIdParam } = useParams<{ id?: string }>();
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [registeredEventIds, setRegisteredEventIds] = useState<Set<string>>(new Set());
  const [confirmToast, setConfirmToast] = useState<string | null>(null);

  const fetchEvents = async () => {
    setLoading(true);
    const res = await api.get<Event[]>('/events');
    if (res.success && res.data) {
      setEvents(res.data);
      const serverRegistered = res.data.filter((e) => e.isRegistered).map((e) => e.id);
      setRegisteredEventIds(new Set(serverRegistered));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleJoinEvent = async (eventId: string, title: string) => {
    const res = await api.post(`/events/${eventId}/join`);
    if (res.success) {
      setRegisteredEventIds((prev) => new Set([...prev, eventId]));
      setConfirmToast(`Successfully registered for "${title}". Confirmation added to your notifications.`);
      fetchEvents();
      setTimeout(() => {
        setConfirmToast(null);
      }, 4000);
    }
  };

  const filtered = events.filter((e) => {
    if (eventIdParam && e.id !== eventIdParam) return false;
    if (category !== 'ALL' && e.category !== category) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchTitle = e.title.toLowerCase().includes(q);
      const matchDesc = e.description.toLowerCase().includes(q);
      const matchLocation = e.location.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchLocation) return false;
    }
    return true;
  });

  return (
    <div id="events-page" className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-[#365c47] uppercase tracking-wider mb-1">
          <CalendarIcon size={14} />
          <span>Campus Innovation Hub</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#20372e] tracking-tight">
          University Events & Hackathons
        </h1>
        <p className="text-xs sm:text-sm text-[#66705f] mt-1">
          Cross-department hackathons, pitch showcases, and technical seminars across engineering, design, and business.
        </p>
      </div>

      {confirmToast && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{confirmToast}</span>
        </div>
      )}

      {/* Filter bar */}
      <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hackathons, workshops, symposiums..."
              className="w-full pl-9 pr-4 py-1.5 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
            />
          </div>

          <div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-1.5 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
            >
              <option value="ALL">All Event Types</option>
              <option value="Hackathon">Hackathon</option>
              <option value="Workshop">Technical Workshop</option>
              <option value="Competition">Innovation Competition</option>
              <option value="Seminar">Symposium / Seminar</option>
              <option value="Research">Research</option>
              <option value="Innovation Challenge">Innovation Challenge</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((ev) => {
          const isRegistered = Boolean(ev.isRegistered) || registeredEventIds.has(ev.id);
          const eventDate = new Date(ev.date);

          return (
            <div
              key={ev.id}
              className="rounded-xl bg-white border border-[#d5d9cc] hover:border-slate-300 shadow-sm transition-all overflow-hidden flex flex-col justify-between"
            >
              <div>
                {ev.banner && (
                  <div className="relative h-40 w-full bg-slate-100 overflow-hidden border-b border-[#d5d9cc]">
                    <img
                      src={ev.banner}
                      alt={ev.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-900/80 text-white  uppercase tracking-wider">
                      {ev.category}
                    </span>
                  </div>
                )}

                <div className="p-5 space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#20372e] leading-snug">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-[#66705f] mt-1 flex items-center gap-1.5">
                      <MapPin size={13} className="text-slate-400" />
                      <span>{ev.location}</span>
                    </p>
                  </div>

                  <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                    {ev.description}
                  </p>

                  <div className="space-y-1.5 pt-2 border-t border-[#F1F5F9] text-xs text-[#66705f]">
                    <div className="flex items-center gap-2">
                      <CalendarIcon size={14} className="text-[#365c47] shrink-0" />
                      <span>
                        {eventDate.toLocaleDateString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Users size={14} className="text-[#365c47] shrink-0" />
                      <span>
                        {ev.participantsCount} students registered
                      </span>
                    </div>
                  </div>

                  {/* Target departments */}
                  <div>
                    <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block mb-1">
                      Invited Departments:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {ev.departments.map((dept) => (
                        <span
                          key={dept}
                          className="text-[10px] px-2 py-0.5 rounded bg-[#edf0e6] text-[#365c47] font-medium"
                        >
                          {dept}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-5 pt-0">
                <button
                  type="button"
                  onClick={() => handleJoinEvent(ev.id, ev.title)}
                  disabled={isRegistered}
                  className={`w-full py-2 text-xs font-medium rounded-md transition-colors shadow-sm ${
                    isRegistered
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                      : 'bg-[#365c47] hover:bg-[#20372e] text-white'
                  }`}
                >
                  {isRegistered ? '✓ Registered' : 'Register for Event'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
