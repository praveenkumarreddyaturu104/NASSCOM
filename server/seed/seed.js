import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Movie from '../models/Movie.js';
import Theatre from '../models/Theatre.js';
import Show, { buildSeatsFromScreen } from '../models/Show.js';
import Booking from '../models/Booking.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const SEED_MEDIA_DIR = path.resolve(__dirname, '../uploads/seed');

const escapeXml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const createSvgArtwork = async (filename, { title, subtitle, accent, bg1, bg2, width, height }) => {
  const safeTitle = escapeXml(title);
  const safeSub = escapeXml(subtitle);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="60%" stop-color="${bg2}"/>
      <stop offset="100%" stop-color="#070a13"/>
    </linearGradient>
    <radialGradient id="glow" cx="72%" cy="28%" r="60%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.48"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)"/>
  <rect width="${width}" height="${height}" fill="url(#glow)"/>
  <circle cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.25)}" r="${Math.round(Math.min(width, height) * 0.22)}" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/>
  <rect x="28" y="28" width="110" height="28" rx="14" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-opacity="0.6"/>
  <text x="83" y="47" text-anchor="middle" fill="#f8fafc" font-family="Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="1.5">IMOVIES</text>
  <text x="32" y="${height - 76}" fill="#ffffff" font-family="Arial, sans-serif" font-size="${width > 600 ? 40 : 22}" font-weight="800">${safeTitle}</text>
  <text x="32" y="${height - 42}" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="${width > 600 ? 18 : 13}" font-weight="500">${safeSub}</text>
</svg>`;
  await fs.promises.writeFile(path.join(SEED_MEDIA_DIR, filename), svg, 'utf8');
  return `/uploads/seed/${filename}`;
};

const MOVIES_SEED = [
  {
    mediaIndex: 9,
    title: 'Avengers: Doomsday',
    description:
      "Earth's mightiest heroes unite with the Fantastic Four and X-Men to face Doctor Doom and an unprecedented multiversal threat.",
    genres: ['Action', 'Adventure', 'Science Fiction', 'Superhero'],
    languages: ['English', 'Hindi'],
    duration: null,
    releaseDate: new Date('2026-12-18T00:00:00.000Z'),
    certificate: 'PG-13',
    rating: null,
    cast: [
      { name: 'Robert Downey Jr.', role: 'Victor von Doom' },
      { name: 'Chris Evans', role: 'Steve Rogers' },
      { name: 'Chris Hemsworth', role: 'Thor' },
      { name: 'Pedro Pascal', role: 'Reed Richards' },
      { name: 'Florence Pugh', role: 'Yelena Belova' }
    ],
    director: 'Anthony Russo, Joe Russo',
    trailerUrl: '',
    status: 'now_showing',
    palette: { accent: '#f43f5e', bg1: '#1e1b4b', bg2: '#31102f' }
  },
  {
    mediaIndex: 10,
    title: 'Spider-Man: Brand New Day',
    description:
      'Peter Parker embraces life as Spider-Man while facing a dangerous new threat in a world that has forgotten him.',
    genres: ['Action', 'Adventure', 'Science Fiction'],
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    duration: 145,
    releaseDate: new Date('2026-07-31T00:00:00.000Z'),
    certificate: 'PG-13',
    rating: null,
    cast: [
      { name: 'Tom Holland', role: 'Peter Parker / Spider-Man' },
      { name: 'Zendaya', role: 'MJ' },
      { name: 'Sadie Sink', role: 'Jean Grey' },
      { name: 'Jacob Batalon', role: 'Ned Leeds' },
      { name: 'Jon Bernthal', role: 'Frank Castle / Punisher' },
      { name: 'Mark Ruffalo', role: 'Bruce Banner / Hulk' }
    ],
    director: 'Destin Daniel Cretton',
    trailerUrl: '',
    status: 'now_showing',
    palette: { accent: '#e11d48', bg1: '#172554', bg2: '#4c0519' }
  },
  {
    mediaIndex: 11,
    title: 'Dune: Part Three',
    description:
      'Paul Atreides faces the consequences of his rule as rebellion, betrayal and political conspiracies threaten the Imperium.',
    genres: ['Science Fiction', 'Adventure', 'Drama'],
    languages: ['English', 'Hindi'],
    duration: null,
    releaseDate: new Date('2026-12-18T00:00:00.000Z'),
    certificate: 'PG-13',
    rating: null,
    cast: [
      { name: 'Timothée Chalamet', role: 'Paul Atreides' },
      { name: 'Zendaya', role: 'Chani' },
      { name: 'Jason Momoa', role: 'Duncan Idaho' },
      { name: 'Florence Pugh', role: 'Princess Irulan' },
      { name: 'Rebecca Ferguson', role: 'Lady Jessica' },
      { name: 'Robert Pattinson', role: 'Cast' },
      { name: 'Javier Bardem', role: 'Stilgar' }
    ],
    director: 'Denis Villeneuve',
    trailerUrl: '',
    status: 'now_showing',
    palette: { accent: '#eab308', bg1: '#292524', bg2: '#0f172a' }
  },
  {
    mediaIndex: 12,
    title: 'The Odyssey',
    description:
      'Odysseus embarks on a dangerous journey across the seas to return home after the Trojan War.',
    genres: ['Adventure', 'Action', 'Fantasy'],
    languages: ['English'],
    duration: 173,
    releaseDate: new Date('2026-07-17T00:00:00.000Z'),
    certificate: 'R',
    rating: null,
    cast: [
      { name: 'Matt Damon', role: 'Odysseus' },
      { name: 'Tom Holland', role: 'Telemachus' },
      { name: 'Anne Hathaway', role: 'Penelope' },
      { name: 'Robert Pattinson', role: 'Antinous' },
      { name: "Lupita Nyong'o", role: 'Cast' },
      { name: 'Zendaya', role: 'Cast' },
      { name: 'Charlize Theron', role: 'Cast' }
    ],
    director: 'Christopher Nolan',
    trailerUrl: '',
    status: 'now_showing',
    palette: { accent: '#38bdf8', bg1: '#0c4a6e', bg2: '#090d16' }
  },
  {
    mediaIndex: 13,
    title: 'The Super Mario Galaxy Movie',
    description:
      'Mario and Luigi embark on an extraordinary adventure across the galaxy, encountering new friends and unexpected challenges.',
    genres: ['Animation', 'Adventure', 'Family', 'Comedy'],
    languages: ['English', 'Hindi'],
    duration: 98,
    releaseDate: new Date('2026-04-01T00:00:00.000Z'),
    certificate: 'PG',
    rating: null,
    cast: [
      { name: 'Chris Pratt', role: 'Mario' },
      { name: 'Anya Taylor-Joy', role: 'Princess Peach' },
      { name: 'Charlie Day', role: 'Luigi' },
      { name: 'Jack Black', role: 'Bowser' },
      { name: 'Keegan-Michael Key', role: 'Toad' },
      { name: 'Brie Larson', role: 'Princess Rosalina' },
      { name: 'Donald Glover', role: 'Yoshi' }
    ],
    director: 'Aaron Horvath, Michael Jelenic',
    trailerUrl: '',
    status: 'now_showing',
    palette: { accent: '#8b5cf6', bg1: '#2e1065', bg2: '#1e1b4b' }
  },
  {
    mediaIndex: 14,
    title: 'Toy Story 5',
    description:
      'Woody, Buzz and their friends face a new challenge when technology changes the way children play.',
    genres: ['Animation', 'Adventure', 'Comedy', 'Family'],
    languages: ['English', 'Hindi'],
    duration: 102,
    releaseDate: new Date('2026-06-19T00:00:00.000Z'),
    certificate: 'PG',
    rating: null,
    cast: [
      { name: 'Tom Hanks', role: 'Woody' },
      { name: 'Tim Allen', role: 'Buzz Lightyear' },
      { name: 'Joan Cusack', role: 'Jessie' },
      { name: 'Greta Lee', role: 'Lilypad' },
      { name: 'Tony Hale', role: 'Forky' },
      { name: 'Keanu Reeves', role: 'Duke Caboom' }
    ],
    director: 'Andrew Stanton',
    trailerUrl: '',
    status: 'now_showing',
    palette: { accent: '#f59e0b', bg1: '#1e3a8a', bg2: '#0f172a' }
  }
];

const THEATRES_SEED = [
  {
    name: 'IMovies IMAX Phoenix',
    city: 'Mumbai',
    address: '462 Senapati Bapat Marg, Lower Parel, Mumbai 400013',
    location: { lat: 18.9949, lng: 72.8258 },
    amenities: ['IMAX Laser', 'Dolby Atmos', 'Recliner Lounge', 'Valet Parking'],
    screens: [
      {
        name: 'Screen 1 IMAX',
        aisleAfter: [4, 10],
        rows: [
          { label: 'A', seatCount: 14, category: 'standard' },
          { label: 'B', seatCount: 14, category: 'standard' },
          { label: 'C', seatCount: 14, category: 'standard' },
          { label: 'D', seatCount: 14, category: 'premium' },
          { label: 'E', seatCount: 14, category: 'premium' },
          { label: 'F', seatCount: 14, category: 'premium' },
          { label: 'G', seatCount: 12, category: 'recliner' }
        ]
      },
      {
        name: 'Screen 2 Atmos',
        aisleAfter: [5],
        rows: [
          { label: 'A', seatCount: 10, category: 'standard' },
          { label: 'B', seatCount: 10, category: 'standard' },
          { label: 'C', seatCount: 10, category: 'premium' },
          { label: 'D', seatCount: 10, category: 'premium' },
          { label: 'E', seatCount: 10, category: 'premium' },
          { label: 'F', seatCount: 8, category: 'recliner' }
        ]
      }
    ]
  },
  {
    name: 'IMovies Luxe Juhu',
    city: 'Mumbai',
    address: 'Juhu Tara Road, Near JW Marriott, Mumbai 400049',
    location: { lat: 19.099, lng: 72.8265 },
    amenities: ['4K Projection', 'Gourmet Kitchen', 'Recliners', 'Wheelchair Access'],
    screens: [
      {
        name: 'Gold Class 1',
        aisleAfter: [4],
        rows: [
          { label: 'A', seatCount: 8, category: 'standard' },
          { label: 'B', seatCount: 8, category: 'premium' },
          { label: 'C', seatCount: 8, category: 'premium' },
          { label: 'D', seatCount: 8, category: 'recliner' },
          { label: 'E', seatCount: 8, category: 'recliner' }
        ]
      },
      {
        name: 'Audi 2 Premiere',
        aisleAfter: [3, 9],
        rows: [
          { label: 'A', seatCount: 12, category: 'standard' },
          { label: 'B', seatCount: 12, category: 'standard' },
          { label: 'C', seatCount: 12, category: 'standard' },
          { label: 'D', seatCount: 12, category: 'premium' },
          { label: 'E', seatCount: 12, category: 'premium' },
          { label: 'F', seatCount: 10, category: 'recliner' }
        ]
      }
    ]
  },
  {
    name: 'IMovies Orion Arena',
    city: 'Bengaluru',
    address: 'Brigade Gateway Campus, Rajajinagar, Bengaluru 560055',
    location: { lat: 13.0111, lng: 77.5549 },
    amenities: ['IMAX 3D', 'Dolby 7.1', 'F&B Express', 'EV Charging'],
    screens: [
      {
        name: 'Orion IMAX',
        aisleAfter: [4, 9],
        rows: [
          { label: 'A', seatCount: 13, category: 'standard' },
          { label: 'B', seatCount: 13, category: 'standard' },
          { label: 'C', seatCount: 13, category: 'standard' },
          { label: 'D', seatCount: 13, category: 'premium' },
          { label: 'E', seatCount: 13, category: 'premium' },
          { label: 'F', seatCount: 13, category: 'premium' },
          { label: 'G', seatCount: 10, category: 'recliner' }
        ]
      },
      {
        name: 'Insignia Club',
        aisleAfter: [4],
        rows: [
          { label: 'A', seatCount: 8, category: 'standard' },
          { label: 'B', seatCount: 8, category: 'premium' },
          { label: 'C', seatCount: 8, category: 'premium' },
          { label: 'D', seatCount: 8, category: 'recliner' }
        ]
      }
    ]
  },
  {
    name: 'IMovies Select Promenade',
    city: 'Delhi',
    address: 'Plot 3, Nelson Mandela Marg, Vasant Kunj, New Delhi 110070',
    location: { lat: 28.5427, lng: 77.1558 },
    amenities: ['Dolby Atmos', 'Laser 4K', 'Director Cut Lounge'],
    screens: [
      {
        name: 'Screen 1 Royale',
        aisleAfter: [4, 8],
        rows: [
          { label: 'A', seatCount: 12, category: 'standard' },
          { label: 'B', seatCount: 12, category: 'standard' },
          { label: 'C', seatCount: 12, category: 'premium' },
          { label: 'D', seatCount: 12, category: 'premium' },
          { label: 'E', seatCount: 12, category: 'premium' },
          { label: 'F', seatCount: 10, category: 'recliner' }
        ]
      },
      {
        name: 'Screen 2 Executive',
        aisleAfter: [5],
        rows: [
          { label: 'A', seatCount: 10, category: 'standard' },
          { label: 'B', seatCount: 10, category: 'standard' },
          { label: 'C', seatCount: 10, category: 'premium' },
          { label: 'D', seatCount: 10, category: 'premium' },
          { label: 'E', seatCount: 8, category: 'recliner' }
        ]
      }
    ]
  }
];

const seed = async () => {
  try {
    await connectDB();
    await fs.promises.mkdir(SEED_MEDIA_DIR, { recursive: true });

    console.log('Clearing existing IMovies collections...');
    await Promise.all([
      Booking.deleteMany({}),
      Show.deleteMany({}),
      Theatre.deleteMany({}),
      Movie.deleteMany({}),
      User.deleteMany({})
    ]);

    const admin = await User.create({
      name: 'IMovies Admin',
      email: 'admin@imovies.com',
      password: 'Admin@123',
      role: 'admin',
      phone: '+91 98200 10001'
    });

    const customer = await User.create({
      name: 'Aarav Sharma',
      email: 'customer@imovies.com',
      password: 'User@123',
      role: 'user',
      phone: '+91 98200 20002'
    });

    const now = new Date();
    const movieDocs = [];

    for (const m of MOVIES_SEED) {
      const posterUrl = await createSvgArtwork(`movie-${m.mediaIndex}-poster.svg`, {
        title: m.title,
        subtitle: `${m.genres.slice(0, 2).join(' • ')} | ${m.certificate}`,
        accent: m.palette.accent,
        bg1: m.palette.bg1,
        bg2: m.palette.bg2,
        width: 420,
        height: 620
      });
      const backdropUrl = await createSvgArtwork(`movie-${m.mediaIndex}-backdrop.svg`, {
        title: m.title,
        subtitle: `Directed by ${m.director}${m.duration ? ` • ${m.duration} mins` : ''}`,
        accent: m.palette.accent,
        bg1: m.palette.bg2,
        bg2: m.palette.bg1,
        width: 1280,
        height: 540
      });

      movieDocs.push(
        await Movie.create({
          title: m.title,
          description: m.description,
          genres: m.genres,
          languages: m.languages,
          duration: m.duration,
          releaseDate: m.releaseDate,
          certificate: m.certificate,
          rating: m.rating,
          cast: m.cast,
          director: m.director,
          poster: { url: posterUrl, publicId: '' },
          backdrop: { url: backdropUrl, publicId: '' },
          trailerUrl: m.trailerUrl,
          status: m.status
        })
      );
    }

    const nowShowingMovies = movieDocs.filter((m) => m.status === 'now_showing');
    const theatreDocs = await Theatre.insertMany(THEATRES_SEED);

    const formats = ['2D', '3D', 'IMAX'];
    const showsToInsert = [];

    for (let tIdx = 0; tIdx < theatreDocs.length; tIdx += 1) {
      const theatre = theatreDocs[tIdx];
      for (let sIdx = 0; sIdx < theatre.screens.length; sIdx += 1) {
        const screen = theatre.screens[sIdx];

        for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
          const dayBaseHours = [10, 14, 18, 21];
          const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, 0, 0, 0, 0);

          if (dayOffset === 0) {
            const firstStart = new Date(now.getTime() + 150 * 60 * 1000);
            firstStart.setMinutes(Math.ceil(firstStart.getMinutes() / 15) * 15, 0, 0);

            for (let slot = 0; slot < 4; slot += 1) {
              const movie = nowShowingMovies[(tIdx * 3 + sIdx * 2 + dayOffset + slot) % nowShowingMovies.length];
              const runtimeMins = movie.duration || 150;
              const startTime = new Date(firstStart.getTime() + slot * 200 * 60 * 1000);
              const endTime = new Date(startTime.getTime() + (runtimeMins + 20) * 60 * 1000);
              const format = screen.name.includes('IMAX') ? 'IMAX' : formats[(slot + sIdx) % 2];
              const pricing =
                format === 'IMAX'
                  ? { standard: 320, premium: 480, recliner: 720 }
                  : { standard: 220, premium: 340, recliner: 540 };

              showsToInsert.push({
                movie: movie._id,
                theatre: theatre._id,
                screenId: screen._id,
                startTime,
                endTime,
                language: movie.languages[0] || 'English',
                format,
                pricing,
                seats: buildSeatsFromScreen(screen, pricing),
                status: 'scheduled'
              });
            }
          } else {
            for (let slot = 0; slot < 4; slot += 1) {
              const movie = nowShowingMovies[(tIdx * 3 + sIdx * 2 + dayOffset + slot) % nowShowingMovies.length];
              const runtimeMins = movie.duration || 150;
              const startTime = new Date(baseDate);
              startTime.setHours(dayBaseHours[slot], slot % 2 === 0 ? 30 : 0, 0, 0);
              if (dayOffset === 1 && slot === 0 && now.getHours() >= 20) {
                startTime.setHours(13, 0, 0, 0);
              }
              const endTime = new Date(startTime.getTime() + (runtimeMins + 20) * 60 * 1000);
              const format = screen.name.includes('IMAX') ? 'IMAX' : formats[(slot + sIdx) % 2];
              const pricing =
                format === 'IMAX'
                  ? { standard: 320, premium: 480, recliner: 720 }
                  : { standard: 220, premium: 340, recliner: 540 };

              showsToInsert.push({
                movie: movie._id,
                theatre: theatre._id,
                screenId: screen._id,
                startTime,
                endTime,
                language: movie.languages[0] || 'English',
                format,
                pricing,
                seats: buildSeatsFromScreen(screen, pricing),
                status: 'scheduled'
              });
            }
          }
        }
      }
    }

    const createdShows = await Show.insertMany(showsToInsert);

    const qrSecret = process.env.TICKET_QR_SECRET;
    if (!qrSecret) throw new Error('TICKET_QR_SECRET must be set to seed bookings');

    const sampleShowIndexes = [0, 8, 28];
    const seededBookings = [];

    for (let idx = 0; idx < sampleShowIndexes.length; idx += 1) {
      const show = createdShows[sampleShowIndexes[idx]];
      if (!show) continue;
      const movie = movieDocs.find((m) => m._id.equals(show.movie));
      const theatre = theatreDocs.find((t) => t._id.equals(show.theatre));
      const screen = theatre.screens.id(show.screenId);

      const bookingId = new mongoose.Types.ObjectId();
      const targetSeatIds = show.seats.slice(0, 2).map((s) => s.seatId);
      const bookedSeats = [];

      for (const seat of show.seats) {
        if (targetSeatIds.includes(seat.seatId)) {
          seat.status = 'booked';
          seat.booking = bookingId;
          bookedSeats.push({
            seatId: seat.seatId,
            category: seat.category,
            price: seat.price
          });
        }
      }
      await show.save();

      const subtotal = bookedSeats.reduce((s, item) => s + item.price, 0);
      const convenienceFee = bookedSeats.length * 25;
      const tax = Math.round(convenienceFee * 0.18);
      const total = subtotal + convenienceFee + tax;
      const bookingRef = `IM-SEED-000${idx + 1}`;
      const createdAt = new Date(now.getTime() - idx * 24 * 60 * 60 * 1000);

      const booking = await Booking.create({
        _id: bookingId,
        bookingRef,
        user: customer._id,
        show: show._id,
        movie: {
          movieId: movie._id,
          title: movie.title,
          posterUrl: movie.poster.url,
          duration: movie.duration || 0,
          certificate: movie.certificate,
          language: show.language,
          format: show.format
        },
        theatre: {
          theatreId: theatre._id,
          name: theatre.name,
          city: theatre.city,
          address: theatre.address,
          screenName: screen.name
        },
        showStartTime: show.startTime,
        seats: bookedSeats,
        amounts: { subtotal, convenienceFee, tax, total },
        status: 'confirmed',
        payment: {
          razorpayOrderId: `order_seed_${idx + 1}`,
          razorpayPaymentId: `pay_seed_${idx + 1}`,
          razorpaySignature: 'seed_verified',
          status: 'paid',
          paidAt: createdAt
        },
        qrToken: jwt.sign({ bid: String(bookingId), ref: bookingRef }, qrSecret, {
          expiresIn: '365d'
        }),
        createdAt
      });
      seededBookings.push(booking);
    }

    console.log('Seed completed cleanly:');
    console.log(`- Admin: ${admin.email} / Admin@123`);
    console.log(`- Customer: ${customer.email} / User@123`);
    console.log(`- Movies: ${movieDocs.length} (${nowShowingMovies.length} now showing)`);
    console.log(`- Theatres: ${theatreDocs.length} (8 screens total)`);
    console.log(`- Shows scheduled: ${createdShows.length}`);
    console.log(`- Sample bookings: ${seededBookings.length}`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error(`Seed failed: ${err.message}`);
    process.exit(1);
  }
};

seed();
