import nodemailer from 'nodemailer';

const isPlaceholder = (val) => !val || val.startsWith('your_') || val.includes('placeholder');

export const emailLog = [];

const getTransporter = () => {
  if (
    isPlaceholder(process.env.SMTP_HOST) ||
    isPlaceholder(process.env.SMTP_USER) ||
    isPlaceholder(process.env.SMTP_PASS)
  ) {
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
};

const dispatchEmail = async ({ to, subject, html, text, attachments = [] }) => {
  const from = process.env.MAIL_FROM || 'IMovies <no-reply@imovies.local>';
  const transporter = getTransporter();

  const record = {
    to,
    subject,
    hasAttachments: attachments.length > 0,
    sentAt: new Date()
  };

  if (emailLog.length >= 50) emailLog.shift();
  emailLog.push(record);

  if (!transporter) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Email Dev Preview] To: ${to} | Subject: ${subject}`);
    }
    return { delivered: true, simulated: true };
  }

  await transporter.sendMail({ from, to, subject, html, text, attachments });
  return { delivered: true, simulated: false };
};

export const sendWelcomeEmail = async (user) => {
  try {
    return await dispatchEmail({
      to: user.email,
      subject: 'Welcome to IMovies — Your Cinema Pass Awaits',
      text: `Hi ${user.name}, welcome to IMovies! Browse shows, lock your favourite seats, and get instant e-tickets.`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0f172a;color:#f8fafc;padding:24px;border-radius:12px;">
          <h2 style="color:#f43f5e;margin-top:0;">Welcome to IMovies, ${user.name}!</h2>
          <p style="color:#cbd5e1;line-height:1.6;">Your account is active. You can now browse showtimes across cities, reserve seats atomically, and download QR-verified PDF tickets.</p>
        </div>
      `
    });
  } catch (err) {
    console.warn(`Welcome email error: ${err.message}`);
    return { delivered: false, error: err.message };
  }
};

export const sendBookingConfirmationEmail = async ({ user, booking, pdfBuffer }) => {
  try {
    const seats = (booking.seats || []).map((s) => s.seatId).join(', ');
    const showWhen = new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(booking.showStartTime));

    return await dispatchEmail({
      to: user.email,
      subject: `IMovies Ticket Confirmed: ${booking.movie?.title} (${booking.bookingRef})`,
      text: `Booking ${booking.bookingRef} confirmed for ${booking.movie?.title} at ${booking.theatre?.name} on ${showWhen}. Seats: ${seats}. Total: Rs. ${booking.amounts?.total}.`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0f172a;color:#f8fafc;padding:24px;border-radius:12px;">
          <h2 style="color:#f43f5e;margin-top:0;">Booking Confirmed!</h2>
          <p style="color:#cbd5e1;">Reference: <strong>${booking.bookingRef}</strong></p>
          <p style="color:#cbd5e1;">Movie: <strong>${booking.movie?.title}</strong> (${booking.movie?.format})</p>
          <p style="color:#cbd5e1;">Theatre: ${booking.theatre?.name}, ${booking.theatre?.city} (${booking.theatre?.screenName})</p>
          <p style="color:#cbd5e1;">Showtime: ${showWhen}</p>
          <p style="color:#cbd5e1;">Seats: <strong>${seats}</strong></p>
          <p style="color:#f8fafc;font-size:16px;">Total Paid: <strong>₹${Number(booking.amounts?.total || 0).toLocaleString('en-IN')}</strong></p>
          <p style="color:#94a3b8;font-size:12px;">Your PDF e-ticket with entry QR code is attached.</p>
        </div>
      `,
      attachments: pdfBuffer
        ? [
            {
              filename: `${booking.bookingRef}.pdf`,
              content: pdfBuffer,
              contentType: 'application/pdf'
            }
          ]
        : []
    });
  } catch (err) {
    console.warn(`Confirmation email error: ${err.message}`);
    return { delivered: false, error: err.message };
  }
};

export const sendBookingCancellationEmail = async ({ user, booking }) => {
  try {
    return await dispatchEmail({
      to: user.email,
      subject: `IMovies Booking Cancelled & Refund Initiated (${booking.bookingRef})`,
      text: `Booking ${booking.bookingRef} for ${booking.movie?.title} has been cancelled. Refund ID: ${booking.payment?.refundId || 'pending'}.`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0f172a;color:#f8fafc;padding:24px;border-radius:12px;">
          <h2 style="color:#f43f5e;margin-top:0;">Booking Cancelled</h2>
          <p style="color:#cbd5e1;">Your booking <strong>${booking.bookingRef}</strong> for <strong>${booking.movie?.title}</strong> has been cancelled.</p>
          <p style="color:#cbd5e1;">Refund Reference: <strong>${booking.payment?.refundId || 'Processing'}</strong> (Amount: ₹${Number(booking.amounts?.total || 0).toLocaleString('en-IN')})</p>
        </div>
      `
    });
  } catch (err) {
    console.warn(`Cancellation email error: ${err.message}`);
    return { delivered: false, error: err.message };
  }
};
