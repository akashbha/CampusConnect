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
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { Event } from '../shared/types';

export const Events: React.FC = () => {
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
        <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB] uppercase tracking-wider mb-1">
          <CalendarIcon size={14} />
          <span>Campus Innovation Hub</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
          University Events & Hackathons
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] mt-1">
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
      <div className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hackathons, workshops, symposiums..."
              className="w-full pl-9 pr-4 py-1.5 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
            />
          </div>

          <div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-1.5 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
            >
              <option value="ALL">All Event Types</option>
              <option value="HACKATHON">Hackathon</option>
              <option value="WORKSHOP">Technical Workshop</option>
              <option value="COMPETITION">Innovation Competition</option>
              <option value="SEMINAR">Symposium / Seminar</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((ev) => {
          const isRegistered = registeredEventIds.has(ev.id);
          const eventDate = new Date(ev.date);

          return (
            <div
              key={ev.id}
              className="rounded-xl bg-white border border-[#E2E8F0] hover:border-slate-300 shadow-sm transition-all overflow-hidden flex flex-col justify-between"
            >
              <div>
                {ev.imageUrl && (
                  <div className="relative h-40 w-full bg-slate-100 overflow-hidden border-b border-[#E2E8F0]">
                    <img
                      src={ev.imageUrl}
                      alt={ev.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-900/80 text-white backdrop-blur-xs uppercase tracking-wider">
                      {ev.category}
                    </span>
                  </div>
                )}

                <div className="p-5 space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#0F172A] leading-snug">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-[#64748B] mt-1 flex items-center gap-1.5">
                      <MapPin size={13} className="text-slate-400" />
                      <span>{ev.location}</span>
                    </p>
                  </div>

                  <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                    {ev.description}
                  </p>

                  <div className="space-y-1.5 pt-2 border-t border-[#F1F5F9] text-xs text-[#64748B]">
                    <div className="flex items-center gap-2">
                      <CalendarIcon size={14} className="text-[#2563EB] shrink-0" />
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
                      <Users size={14} className="text-[#2563EB] shrink-0" />
                      <span>
                        {ev.participantsCount} students registered
                      </span>
                    </div>
                  </div>

                  {/* Target departments */}
                  <div>
                    <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider block mb-1">
                      Invited Departments:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {ev.departments.map((dept) => (
                        <span
                          key={dept}
                          className="text-[10px] px-2 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] font-medium"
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
                      : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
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
