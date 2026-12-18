import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  IndianRupee,
  Ticket,
  CalendarClock,
  Users,
  Plus,
  QrCode,
  TrendingUp
} from 'lucide-react';
import adminService from '../services/adminService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Loader from '../components/Loader';
import { formatCurrency, formatDate } from '../utils/format';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentBookings, setRecentBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([adminService.getStats(), adminService.getBookings({ limit: 5 })])
      .then(([statsRes, bookingsRes]) => {
        setStats(statsRes.data || null);
        setRecentBookings(bookingsRes.data || []);
      })
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load dashboard data'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  const kpis = stats?.kpis || {};
  const revenuePerDay = stats?.revenuePerDay || [];
  const topMovies = stats?.topMovies || [];
  const occupancy = stats?.occupancyByTheatre || [];
  const maxDailyRev = Math.max(1, ...revenuePerDay.map((d) => d.revenue));
  const maxMovieRev = Math.max(1, ...topMovies.map((m) => m.revenue));

  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(kpis.totalRevenue || 0),
      sub: `${kpis.confirmedBookings || 0} confirmed bookings`,
      icon: IndianRupee,
      tone: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
    },
    {
      label: 'Bookings Today',
      value: kpis.bookingsToday || 0,
      sub: `${kpis.ticketsSold || 0} total seats sold`,
      icon: Ticket,
      tone: 'text-primary-400 bg-primary-500/15 border-primary-500/30'
    },
    {
      label: 'Active Shows',
      value: kpis.activeShows || 0,
      sub: `${kpis.totalTheatres || 0} theatres active`,
      icon: CalendarClock,
      tone: 'text-gold-400 bg-gold-500/15 border-gold-500/30'
    },
    {
      label: 'Catalog Movies',
      value: kpis.totalMovies || 0,
      sub: 'Now showing & upcoming',
      icon: Users,
      tone: 'text-sky-400 bg-sky-500/15 border-sky-500/30'
    }
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Admin Dashboard</h1>
            <p className="text-sm text-slate-400 mt-1">
              Real-time revenue analytics, theatre occupancy, and box-office operations
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/admin/verify">
              <Button variant="outline" size="sm" className="gap-1.5">
                <QrCode size={15} /> Verify Ticket
              </Button>
            </Link>
            <Link to="/admin/shows">
              <Button size="sm" className="gap-1.5">
                <Plus size={15} /> Schedule Show
              </Button>
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="glass rounded-2xl p-5 flex items-start justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {card.label}
                  </span>
                  <p className="text-2xl font-extrabold text-white mt-1.5">{card.value}</p>
                  <p className="text-xs text-slate-400 mt-1">{card.sub}</p>
                </div>
                <div className={`p-2.5 rounded-xl border ${card.tone}`}>
                  <Icon size={20} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Revenue SVG Chart + Top Movies */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card
            className="lg:col-span-7"
            title="Revenue (Last 14 Days)"
            subtitle="Daily confirmed box-office collections"
          >
            {revenuePerDay.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No revenue data yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <svg
                  viewBox="0 0 640 220"
                  className="w-full min-w-[440px] h-56"
                  role="img"
                  aria-label="14 day revenue bar chart"
                >
                  {[0.25, 0.5, 0.75, 1].map((line) => (
                    <line
                      key={line}
                      x1="12"
                      y1={180 - line * 145}
                      x2="628"
                      y2={180 - line * 145}
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="4 4"
                    />
                  ))}
                  {revenuePerDay.map((d, idx) => {
                    const slotWidth = 616 / revenuePerDay.length;
                    const barW = Math.max(14, slotWidth - 12);
                    const x = 14 + idx * slotWidth + (slotWidth - barW) / 2;
                    const barH = d.revenue > 0 ? Math.max(6, (d.revenue / maxDailyRev) * 145) : 3;
                    const y = 180 - barH;
                    const shortDay = d.date.slice(5);
                    return (
                      <g key={d.date}>
                        <title>{`${d.date}: ${formatCurrency(d.revenue)} (${d.bookings} bookings)`}</title>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          rx="4"
                          fill={d.revenue > 0 ? '#f43f5e' : 'rgba(148,163,184,0.2)'}
                        />
                        {idx % 2 === 0 && (
                          <text
                            x={x + barW / 2}
                            y="202"
                            textAnchor="middle"
                            fill="#94a3b8"
                            fontSize="10"
                          >
                            {shortDay}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </Card>

          <Card
            className="lg:col-span-5"
            title="Top Movies by Revenue"
            subtitle="Top 5 grossing films"
          >
            {topMovies.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No ticket sales recorded yet.</p>
            ) : (
              <div className="space-y-4">
                {topMovies.map((m, idx) => {
                  const pct = Math.round((m.revenue / maxMovieRev) * 100);
                  return (
                    <div key={m._id || m.title} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-semibold text-white truncate max-w-[60%]">
                          {idx + 1}. {m.title}
                        </span>
                        <span className="font-bold text-primary-300">
                          {formatCurrency(m.revenue)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary-600 to-gold-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {m.tickets} tickets · {m.bookings} booking(s)
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Occupancy & Recent Bookings */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card
            className="lg:col-span-5"
            title="Theatre Occupancy"
            subtitle="Booked seat share across scheduled shows"
          >
            {occupancy.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">No scheduled shows yet.</p>
            ) : (
              <div className="space-y-4">
                {occupancy.map((t) => (
                  <div key={t._id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200 truncate">
                        {t.name} <span className="text-slate-400">({t.city})</span>
                      </span>
                      <span className="font-bold text-emerald-400">{t.occupancyRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(100, Math.max(2, t.occupancyRate))}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {t.bookedSeats} booked of {t.totalSeats} total seats
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card
            className="lg:col-span-7"
            title="Recent Bookings"
            subtitle="Latest transactions across theatres"
          >
            {recentBookings.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">No bookings yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {recentBookings.map((b) => (
                  <div
                    key={b._id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {b.movie?.title} ·{' '}
                        <span className="font-mono text-xs text-slate-400">{b.bookingRef}</span>
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {b.user?.name || 'User'} · Seats: {b.seats?.map((s) => s.seatId).join(', ')} ·{' '}
                        {formatDate(b.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-white">
                        {formatCurrency(b.amounts?.total)}
                      </span>
                      <Badge
                        variant={
                          b.status === 'confirmed'
                            ? 'success'
                            : b.status === 'cancelled'
                              ? 'danger'
                              : 'secondary'
                        }
                      >
                        {b.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
