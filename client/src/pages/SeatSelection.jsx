import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Monitor, ShieldCheck, Info } from 'lucide-react';
import showService from '../services/showService';
import bookingService from '../services/bookingService';
import MainLayout from '../layouts/MainLayout';
import Button from '../components/Button';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

const MAX_SEATS = 8;

const SeatSelection = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [show, setShow] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState(false);

  const loadShow = useCallback(async () => {
    setLoading(true);
    try {
      const res = await showService.getShowById(id);
      setShow(res.data || null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load seat map');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadShow();
  }, [loadShow]);

  const rowsGrouped = useMemo(() => {
    if (!show?.seats) return [];
    const byRow = new Map();
    for (const seat of show.seats) {
      if (!byRow.has(seat.row)) byRow.set(seat.row, []);
      byRow.get(seat.row).push(seat);
    }
    return Array.from(byRow.entries()).map(([rowLabel, seats]) => ({
      rowLabel,
      category: seats[0]?.category || 'standard',
      price: seats[0]?.price || 0,
      seats: [...seats].sort((a, b) => a.number - b.number)
    }));
  }, [show]);

  const selectedSeats = useMemo(() => {
    if (!show?.seats) return [];
    const map = new Map(show.seats.map((s) => [s.seatId, s]));
    return selectedIds.map((sid) => map.get(sid)).filter(Boolean);
  }, [show, selectedIds]);

  const pricingSummary = useMemo(() => {
    const subtotal = selectedSeats.reduce((sum, s) => sum + Number(s.price || 0), 0);
    const convenienceFee = selectedSeats.length * 25;
    const tax = Math.round(convenienceFee * 0.18);
    return {
      subtotal,
      convenienceFee,
      tax,
      total: subtotal + convenienceFee + tax
    };
  }, [selectedSeats]);

  const toggleSeat = (seat) => {
    if (seat.status !== 'available') return;

    setSelectedIds((prev) => {
      if (prev.includes(seat.seatId)) {
        return prev.filter((item) => item !== seat.seatId);
      }
      if (prev.length >= MAX_SEATS) {
        toast.error(`Maximum ${MAX_SEATS} seats can be booked in a single transaction`);
        return prev;
      }
      return [...prev, seat.seatId];
    });
  };

  const handleHoldAndProceed = async () => {
    if (selectedIds.length === 0) {
      toast.error('Please pick at least 1 seat');
      return;
    }

    setHolding(true);
    try {
      const res = await bookingService.holdSeats(id, selectedIds);
      const booking = res.data;
      toast.success('Seats locked! Complete payment before timer expires.');
      navigate(`/checkout/${booking._id}`);
    } catch (error) {
      const msg = error.response?.data?.message || 'Unable to lock selected seats';
      const unavail = error.response?.data?.data?.unavailableSeats;
      toast.error(unavail?.length ? `${msg}: ${unavail.join(', ')}` : msg);
      setSelectedIds([]);
      loadShow();
    } finally {
      setHolding(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </MainLayout>
    );
  }

  if (!show) {
    return (
      <MainLayout>
        <EmptyState
          title="Showtime unavailable"
          description="This show may have ended or been cancelled."
          actionText="Browse Movies"
          onAction={() => navigate('/movies')}
        />
      </MainLayout>
    );
  }

  const aisles = new Set(show.screen?.aisleAfter || []);

  return (
    <MainLayout>
      <div className="space-y-6 pb-8">
        {/* Show Metadata Bar */}
        <div className="glass rounded-2xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              to={`/movies/${show.movie?._id}`}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-primary-300"
            >
              <ArrowLeft size={14} /> Change showtime
            </Link>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              {show.movie?.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {show.theatre?.name}, {show.theatre?.city} · {show.screen?.name || 'Screen'} ·{' '}
              {formatDate(show.startTime)} at {formatTime(show.startTime)} ·{' '}
              <span className="text-primary-300 font-semibold">
                {show.format} ({show.language})
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-cinema-900 border border-white/10 text-xs text-slate-300">
              <span className="font-bold text-emerald-400">{show.availableSeats}</span> /{' '}
              {show.totalSeats} seats available
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-primary-500/10 border border-primary-500/30 text-xs text-primary-300 font-semibold">
              Max {MAX_SEATS} seats
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Seat Canvas */}
          <div className="lg:col-span-8 glass rounded-2xl p-4 sm:p-6 space-y-6">
            {/* Screen Arc */}
            <div className="flex flex-col items-center space-y-2 pt-2">
              <div className="w-full max-w-md h-2 rounded-full bg-gradient-to-r from-transparent via-primary-400/80 to-transparent shadow-[0_0_24px_rgba(244,63,94,0.45)]" />
              <span className="text-[11px] uppercase tracking-[0.25em] text-slate-400 inline-flex items-center gap-1.5">
                <Monitor size={12} className="text-primary-400" /> Screen this way
              </span>
            </div>

            {/* Horizontally scrollable grid for mobile screens */}
            <div className="overflow-x-auto pb-4">
              <div className="min-w-max mx-auto flex flex-col gap-2.5 items-center px-2">
                {rowsGrouped.map((row) => (
                  <div key={row.rowLabel} className="flex items-center gap-3">
                    <span className="w-6 text-xs font-bold text-slate-400 text-right shrink-0">
                      {row.rowLabel}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {row.seats.map((seat) => {
                        const isSelected = selectedIds.includes(seat.seatId);
                        const isTaken = seat.status !== 'available';

                        let seatStyle =
                          'border-slate-500/70 text-slate-200 hover:border-primary-400 hover:bg-primary-500/10';
                        if (seat.category === 'premium') {
                          seatStyle =
                            'border-gold-400/80 text-gold-400 hover:bg-gold-500/15';
                        } else if (seat.category === 'recliner') {
                          seatStyle =
                            'border-violet-400/80 text-violet-300 hover:bg-violet-500/15';
                        }

                        if (isSelected) {
                          seatStyle =
                            'bg-primary-600 border-primary-400 text-white shadow-md shadow-primary-600/30';
                        } else if (isTaken) {
                          seatStyle =
                            'bg-slate-800/80 border-slate-700/50 text-slate-600 cursor-not-allowed opacity-45';
                        }

                        return (
                          <React.Fragment key={seat.seatId}>
                            <button
                              type="button"
                              disabled={isTaken}
                              onClick={() => toggleSeat(seat)}
                              aria-pressed={isSelected}
                              aria-label={`Row ${seat.row} seat ${seat.number}, ${seat.category}, ₹${seat.price}, ${
                                isSelected ? 'selected' : seat.status
                              }`}
                              className={`w-8 h-8 rounded-lg border text-[11px] font-semibold transition-all flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-primary-400 ${seatStyle}`}
                            >
                              {seat.number}
                            </button>
                            {aisles.has(seat.number) && <div className="w-5 shrink-0" />}
                          </React.Fragment>
                        );
                      })}
                    </div>

                    <span className="w-6 text-xs font-bold text-slate-400 text-left shrink-0">
                      {row.rowLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Seat Category & State Legend */}
            <div className="border-t border-white/10 pt-4 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded border border-slate-500/70 inline-block" />
                <span>Standard {formatCurrency(show.pricing?.standard)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded border border-gold-400/80 inline-block" />
                <span>Premium {formatCurrency(show.pricing?.premium)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded border border-violet-400/80 inline-block" />
                <span>Recliner {formatCurrency(show.pricing?.recliner)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-primary-600 border border-primary-400 inline-block" />
                <span>Selected</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-slate-800/80 border border-slate-700/50 opacity-50 inline-block" />
                <span>Held / Booked</span>
              </div>
            </div>
          </div>

          {/* Sticky Booking Summary Panel */}
          <aside className="lg:col-span-4 glass rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
            <div>
              <h2 className="text-lg font-bold text-white">Your Selection</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick up to {MAX_SEATS} seats on the map to continue
              </p>
            </div>

            {selectedSeats.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">
                No seats selected yet. Tap available seats on the seating chart.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {selectedSeats.map((s) => (
                    <span
                      key={s.seatId}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary-500/15 border border-primary-500/30 text-xs font-semibold text-primary-200"
                    >
                      {s.seatId}
                      <span className="text-[10px] opacity-75 capitalize">({s.category})</span>
                    </span>
                  ))}
                </div>

                <div className="space-y-2.5 text-sm border-t border-white/10 pt-4">
                  <div className="flex justify-between text-slate-300">
                    <span>Tickets ({selectedSeats.length})</span>
                    <span>{formatCurrency(pricingSummary.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400 text-xs">
                    <span>Convenience fee (₹25 × {selectedSeats.length})</span>
                    <span>{formatCurrency(pricingSummary.convenienceFee)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400 text-xs">
                    <span>GST on fee (18%)</span>
                    <span>{formatCurrency(pricingSummary.tax)}</span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-white pt-3 border-t border-white/10">
                    <span>Total Payable</span>
                    <span className="text-primary-400">{formatCurrency(pricingSummary.total)}</span>
                  </div>
                </div>
              </>
            )}

            <Button
              size="lg"
              className="w-full"
              disabled={selectedSeats.length === 0 || holding}
              onClick={handleHoldAndProceed}
            >
              {holding
                ? 'Locking Seats...'
                : selectedSeats.length > 0
                  ? `Hold & Pay ${formatCurrency(pricingSummary.total)}`
                  : 'Select Seats to Continue'}
            </Button>

            <div className="flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
              <Info size={14} className="text-primary-400 shrink-0 mt-0.5" />
              <span>
                Final ticket prices are verified atomically on the server and seats remain held for
                you during checkout.
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-emerald-400/90 pt-1">
              <ShieldCheck size={14} /> Atomic seat lock protection enabled
            </div>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
};

export default SeatSelection;
