import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

const fetchPosterBuffer = async (posterUrl) => {
  if (!posterUrl || !/^https?:\/\//i.test(posterUrl)) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(posterUrl, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    return Buffer.from(arrayBuf);
  } catch {
    return null;
  }
};

export const generateTicketQrDataUrl = async (qrToken) => {
  if (!qrToken) return '';
  return QRCode.toDataURL(qrToken, {
    width: 240,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' }
  });
};

export const generateTicketPdfBuffer = async (booking) => {
  const qrBuffer = await QRCode.toBuffer(booking.qrToken || booking.bookingRef, {
    type: 'png',
    width: 200,
    margin: 1
  });

  const posterBuffer = await fetchPosterBuffer(booking.movie?.posterUrl);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band
    doc.rect(40, 40, 515, 76).fill('#0f172a');
    doc.fillColor('#f43f5e').fontSize(24).font('Helvetica-Bold').text('IMovies', 60, 58);
    doc
      .fillColor('#cbd5e1')
      .fontSize(10)
      .font('Helvetica')
      .text('OFFICIAL E-TICKET & ADMISSION PASS', 60, 88);

    doc
      .fillColor('#f8fafc')
      .fontSize(11)
      .font('Helvetica-Bold')
      .text(`REF: ${booking.bookingRef}`, 340, 64, { align: 'right', width: 195 });
    doc
      .fillColor('#94a3b8')
      .fontSize(9)
      .font('Helvetica')
      .text(`Status: ${String(booking.status).toUpperCase()}`, 340, 84, {
        align: 'right',
        width: 195
      });

    // Main ticket container
    doc.roundedRect(40, 134, 515, 360, 8).stroke('#cbd5e1');

    let leftX = 60;
    if (posterBuffer) {
      try {
        doc.image(posterBuffer, 58, 152, { fit: [110, 160] });
        leftX = 184;
      } catch {
        leftX = 60;
      }
    }

    const showDate = new Date(booking.showStartTime);
    const formattedDate = new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(showDate);
    const formattedTime = new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(showDate);

    doc.fillColor('#0f172a').fontSize(18).font('Helvetica-Bold').text(booking.movie?.title || 'Movie', leftX, 154, { width: 220 });
    doc
      .fillColor('#475569')
      .fontSize(10)
      .font('Helvetica')
      .text(
        `${booking.movie?.certificate || 'UA'} • ${booking.movie?.language || ''} • ${booking.movie?.format || '2D'} • ${booking.movie?.duration || 0} mins`,
        leftX,
        184,
        { width: 220 }
      );

    doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text('Venue & Screen', leftX, 220);
    doc
      .fillColor('#334155')
      .fontSize(10)
      .font('Helvetica')
      .text(`${booking.theatre?.name || ''} (${booking.theatre?.city || ''})`, leftX, 236, { width: 220 })
      .text(booking.theatre?.screenName ? `Screen: ${booking.theatre.screenName}` : '', leftX, 252, { width: 220 })
      .text(booking.theatre?.address || '', leftX, 268, { width: 220 });

    doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text('Showtime', leftX, 306);
    doc.fillColor('#e11d48').fontSize(11).font('Helvetica-Bold').text(`${formattedDate} at ${formattedTime}`, leftX, 322);

    const seatList = (booking.seats || []).map((s) => `${s.seatId} (${s.category})`).join(', ');
    doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text('Seats', leftX, 352);
    doc.fillColor('#334155').fontSize(10).font('Helvetica').text(seatList, leftX, 368, { width: 220 });

    // QR Code on right
    doc.image(qrBuffer, 412, 160, { width: 124, height: 124 });
    doc
      .fillColor('#475569')
      .fontSize(8)
      .font('Helvetica')
      .text('Present this QR code at the cinema entrance', 402, 292, { width: 144, align: 'center' });

    // Payment Summary
    doc.moveTo(58, 408).lineTo(537, 408).stroke('#e2e8f0');
    const inr = (n) => `Rs. ${Number(n || 0).toLocaleString('en-IN')}`;
    doc.fillColor('#334155').fontSize(10).font('Helvetica');
    doc.text(`Tickets Subtotal: ${inr(booking.amounts?.subtotal)}`, 60, 422);
    doc.text(`Convenience Fee: ${inr(booking.amounts?.convenienceFee)}`, 235, 422);
    doc.text(`GST (18% on fee): ${inr(booking.amounts?.tax)}`, 400, 422);
    doc.fillColor('#0f172a').fontSize(13).font('Helvetica-Bold').text(`Total Paid: ${inr(booking.amounts?.total)}`, 60, 452);

    // Terms footer
    doc
      .fillColor('#64748b')
      .fontSize(8.5)
      .font('Helvetica')
      .text(
        'Terms & Conditions: 1. Please arrive 20 minutes prior to showtime. 2. Carry a valid photo ID for "A" rated films. 3. Each QR code permits single-use entry only. 4. Cancellations follow IMovies cutoff policy prior to show start.',
        40,
        514,
        { width: 515, lineGap: 3 }
      );

    doc.end();
  });
};
