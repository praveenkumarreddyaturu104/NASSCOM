import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { QrCode, Search, CheckCircle2, XCircle } from 'lucide-react';
import adminService from '../services/adminService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Input from '../components/Input';
import Textarea from '../components/Textarea';
import Button from '../components/Button';
import Badge from '../components/Badge';
import { formatDate, formatTime } from '../utils/format';

const AdminVerify = () => {
  const [qrToken, setQrToken] = useState('');
  const [bookingRef, setBookingRef] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  const [scanResult, setScanResult] = useState(null);
  const [lookupBooking, setLookupBooking] = useState(null);

  const runQrVerify = async (tokenToCheck) => {
    const clean = String(tokenToCheck || '').trim();
    if (!clean) {
      toast.error('Paste or scan a ticket QR token first');
      return;
    }

    setVerifying(true);
    try {
      const res = await adminService.verifyTicket(clean);
      setScanResult({
        valid: true,
        result: res.data?.result || 'valid',
        message: res.message,
        booking: res.data?.booking
      });
      toast.success('Ticket verified & checked in!');
      if (lookupBooking && res.data?.booking?._id === lookupBooking._id) {
        setLookupBooking(res.data.booking);
      }
    } catch (error) {
      const errData = error.response?.data;
      setScanResult({
        valid: false,
        result: errData?.data?.result || 'invalid',
        message: errData?.message || 'Verification rejected',
        booking: errData?.data?.booking || null
      });
      toast.error(errData?.message || 'Ticket rejected');
    } finally {
      setVerifying(false);
    }
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!bookingRef.trim()) return;
    setLookingUp(true);
    setLookupBooking(null);
    try {
      const res = await adminService.lookupTicket(bookingRef.trim());
      setLookupBooking(res.data || null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Booking reference not found');
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Gate Ticket Verification
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Validate signed QR payloads or look up a booking reference manually for single-use gate
            check-in
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* QR Token Scan / Paste */}
          <Card title="Verify QR Token" subtitle="Single-use signed JWT verification">
            <div className="space-y-4">
              <Textarea
                label="QR Token"
                rows={4}
                value={qrToken}
                onChange={(e) => setQrToken(e.target.value)}
                placeholder="Paste scanned JWT qrToken here..."
              />
              <Button
                className="w-full gap-2"
                disabled={verifying}
                onClick={() => runQrVerify(qrToken)}
              >
                <QrCode size={16} />
                {verifying ? 'Verifying...' : 'Verify & Check In'}
              </Button>
            </div>
          </Card>

          {/* Manual BookingRef Lookup */}
          <Card title="Manual Reference Lookup" subtitle="Search by IM-... booking reference">
            <form onSubmit={handleLookup} className="space-y-4">
              <Input
                label="Booking Reference"
                value={bookingRef}
                onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
                placeholder="e.g. IM-SEED-0001"
                required
              />
              <Button type="submit" variant="secondary" className="w-full gap-2" disabled={lookingUp}>
                <Search size={16} />
                {lookingUp ? 'Searching...' : 'Lookup Booking'}
              </Button>

              {lookupBooking && (
                <div className="rounded-xl bg-cinema-950 border border-white/10 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-white">
                      {lookupBooking.bookingRef}
                    </span>
                    <div className="flex gap-1.5">
                      <Badge
                        variant={
                          lookupBooking.status === 'confirmed' ? 'success' : 'danger'
                        }
                      >
                        {lookupBooking.status}
                      </Badge>
                      {lookupBooking.checkedIn && <Badge variant="info">Checked In</Badge>}
                    </div>
                  </div>
                  <p className="text-slate-200 font-semibold">{lookupBooking.movie?.title}</p>
                  <p className="text-slate-400">
                    {lookupBooking.theatre?.name} · {formatDate(lookupBooking.showStartTime)} at{' '}
                    {formatTime(lookupBooking.showStartTime)}
                  </p>
                  <p className="text-slate-300">
                    Customer: {lookupBooking.user?.name} ({lookupBooking.user?.email})
                  </p>
                  <p className="text-primary-300 font-semibold">
                    Seats: {lookupBooking.seats?.map((s) => s.seatId).join(', ')}
                  </p>

                  {lookupBooking.qrToken && (
                    <Button
                      size="sm"
                      className="w-full mt-2"
                      onClick={() => runQrVerify(lookupBooking.qrToken)}
                      disabled={verifying}
                    >
                      Verify &amp; Check In This Ticket
                    </Button>
                  )}
                </div>
              )}
            </form>
          </Card>
        </div>

        {/* Big Pass / Fail Result Card */}
        {scanResult && (
          <div
            className={`glass rounded-3xl p-6 sm:p-8 border-2 transition-all ${
              scanResult.valid
                ? 'border-emerald-500/70 bg-emerald-500/10'
                : 'border-red-500/70 bg-red-500/10'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                {scanResult.valid ? (
                  <CheckCircle2 size={44} className="text-emerald-400 shrink-0" />
                ) : (
                  <XCircle size={44} className="text-red-400 shrink-0" />
                )}
                <div className="space-y-1">
                  <span
                    className={`text-xs font-extrabold uppercase tracking-widest ${
                      scanResult.valid ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {scanResult.valid
                      ? `ADMIT ${scanResult.booking?.seats?.length || ''}`
                      : `REJECTED — ${String(scanResult.result || 'invalid').replace('_', ' ')}`}
                  </span>
                  <h2 className="text-2xl font-extrabold text-white">{scanResult.message}</h2>
                  {scanResult.booking && (
                    <p className="text-sm text-slate-200 pt-1">
                      <strong>{scanResult.booking.movie?.title}</strong> ·{' '}
                      {formatDate(scanResult.booking.showStartTime)}{' '}
                      {formatTime(scanResult.booking.showStartTime)} · Seats:{' '}
                      <strong>
                        {scanResult.booking.seats?.map((s) => s.seatId).join(', ')}
                      </strong>{' '}
                      ({scanResult.booking.bookingRef})
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminVerify;
