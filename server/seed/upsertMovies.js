import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Movie from '../models/Movie.js';
import Theatre from '../models/Theatre.js';
import Show, { buildSeatsFromScreen } from '../models/Show.js';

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

const PALETTES = [
  { accent: '#f43f5e', bg1: '#1e1b4b', bg2: '#31102f' },
  { accent: '#e11d48', bg1: '#172554', bg2: '#4c0519' },
  { accent: '#eab308', bg1: '#292524', bg2: '#0f172a' },
  { accent: '#38bdf8', bg1: '#0c4a6e', bg2: '#090d16' },
  { accent: '#8b5cf6', bg1: '#2e1065', bg2: '#1e1b4b' },
  { accent: '#f59e0b', bg1: '#1e3a8a', bg2: '#0f172a' }
];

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
  <text x="32" y="${height - 76}" fill="#ffffff" font-family="Arial, sans-serif" font-size="${width > 600 ? 36 : 20}" font-weight="800">${safeTitle}</text>
  <text x="32" y="${height - 42}" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="${width > 600 ? 18 : 12}" font-weight="500">${safeSub}</text>
</svg>`;
  await fs.promises.writeFile(path.join(SEED_MEDIA_DIR, filename), svg, 'utf8');
};

const movie = (title, description, genres, languages, releaseDate, status, index) => ({
  title,
  description,
  genres,
  languages,
  duration: null,
  releaseDate: releaseDate ? new Date(releaseDate) : null,
  certificate: '',
  rating: null,
  cast: [],
  director: '',
  poster: { url: `/uploads/seed/movie-${index}-poster.svg`, publicId: '' },
  backdrop: { url: `/uploads/seed/movie-${index}-backdrop.svg`, publicId: '' },
  trailerUrl: '',
  status,
  createdAt: new Date(),
  updatedAt: new Date(),
  __v: 0,
  _idx: index
});

const movies = [
  movie('Avengers: Doomsday', 'The Avengers and their allies face an unprecedented multiversal threat.', ['Action', 'Adventure', 'Science Fiction'], ['English', 'Hindi', 'Tamil', 'Telugu'], '2026-12-18T00:00:00.000Z', 'now_showing', 9),
  movie('Spider-Man: Brand New Day', 'Peter Parker returns as Spider-Man in a new chapter of his superhero journey.', ['Action', 'Adventure', 'Science Fiction'], ['English', 'Hindi', 'Tamil', 'Telugu'], '2026-07-31T00:00:00.000Z', 'now_showing', 10),
  movie('Dune: Part Three', 'The next chapter in the science-fiction saga of Paul Atreides.', ['Science Fiction', 'Adventure', 'Drama'], ['English', 'Hindi'], '2026-12-18T00:00:00.000Z', 'now_showing', 11),
  movie('The Odyssey', "A cinematic adaptation of Homer's epic journey of Odysseus.", ['Adventure', 'Action', 'Fantasy'], ['English', 'Hindi'], '2026-07-17T00:00:00.000Z', 'now_showing', 12),
  movie('The Super Mario Galaxy Movie', 'Mario and his friends embark on an extraordinary adventure across the galaxy.', ['Animation', 'Adventure', 'Family', 'Comedy'], ['English', 'Hindi'], '2026-04-01T00:00:00.000Z', 'now_showing', 13),
  movie('Toy Story 5', 'Woody, Buzz and their friends return for another animated adventure.', ['Animation', 'Adventure', 'Comedy', 'Family'], ['English', 'Hindi'], '2026-06-19T00:00:00.000Z', 'now_showing', 14),
  movie('Avengers: Secret Wars', 'The Avengers face an enormous multiversal conflict.', ['Action', 'Adventure', 'Science Fiction'], ['English', 'Hindi'], '2027-12-17T00:00:00.000Z', 'upcoming', 15),
  movie('Spider-Man: Beyond the Spider-Verse', 'Miles Morales continues his animated multiverse adventure.', ['Animation', 'Action', 'Adventure', 'Science Fiction'], ['English', 'Hindi'], '2027-06-18T00:00:00.000Z', 'upcoming', 16),
  movie('The Lord of the Rings: The Hunt for Gollum', 'A new Middle-earth adventure exploring the hunt for Gollum.', ['Fantasy', 'Adventure', 'Drama'], ['English', 'Hindi'], '2027-12-17T00:00:00.000Z', 'upcoming', 17),
  movie('Godzilla x Kong: Supernova', 'Godzilla and Kong face a new cosmic threat.', ['Action', 'Science Fiction', 'Adventure'], ['English', 'Hindi', 'Tamil', 'Telugu'], '2027-03-26T00:00:00.000Z', 'upcoming', 18),
  movie('Sonic the Hedgehog 4', 'Sonic and his friends return for another high-speed adventure.', ['Action', 'Adventure', 'Comedy', 'Family'], ['English', 'Hindi'], '2027-03-19T00:00:00.000Z', 'upcoming', 19),
  movie('Star Wars: Starfighter', 'A new standalone adventure set in the Star Wars universe.', ['Science Fiction', 'Action', 'Adventure'], ['English', 'Hindi'], '2027-05-28T00:00:00.000Z', 'upcoming', 20),
  movie('Ice Age: Boiling Point', 'Manny, Sid, Diego and their friends return for another prehistoric adventure.', ['Animation', 'Adventure', 'Comedy', 'Family'], ['English', 'Hindi'], '2027-02-05T00:00:00.000Z', 'upcoming', 21),
  movie('The Angry Birds Movie 3', 'Red and his friends return for another animated adventure.', ['Animation', 'Comedy', 'Adventure', 'Family'], ['English', 'Hindi'], '2026-12-23T00:00:00.000Z', 'upcoming', 22),
  movie('Jumanji: Open World', 'A new adventure begins in the unpredictable world of Jumanji.', ['Action', 'Adventure', 'Fantasy', 'Comedy'], ['English', 'Hindi', 'Tamil', 'Telugu'], '2026-12-25T00:00:00.000Z', 'upcoming', 23),
  movie('Ramayana: Part 1', 'A grand cinematic adaptation of the Indian epic Ramayana.', ['Action', 'Adventure', 'Drama', 'Mythology'], ['Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam'], '2026-11-05T00:00:00.000Z', 'now_showing', 24),
  movie('Dhurandhar: The Revenge', 'The next chapter in the Dhurandhar action and espionage saga.', ['Action', 'Thriller', 'Drama'], ['Hindi', 'Telugu', 'Tamil'], '2026-03-19T00:00:00.000Z', 'now_showing', 25),
  movie('Jailer 2', 'Rajinikanth returns in the sequel to the action entertainer Jailer.', ['Action', 'Crime', 'Thriller'], ['Tamil', 'Telugu', 'Hindi', 'Kannada'], '2026-06-12T00:00:00.000Z', 'now_showing', 26),
  movie('Varanasi', 'An ambitious Indian cinematic adventure directed by S. S. Rajamouli.', ['Action', 'Adventure', 'Drama'], ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam'], '2027-04-07T00:00:00.000Z', 'upcoming', 27),
  movie('Spirit', 'A high-intensity crime drama starring Prabhas.', ['Action', 'Crime', 'Drama', 'Thriller'], ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam'], '2027-10-29T00:00:00.000Z', 'upcoming', 28),
  movie('Dragon', 'An upcoming action entertainer directed by Prashanth Neel.', ['Action', 'Drama', 'Thriller'], ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam'], '2027-06-11T00:00:00.000Z', 'upcoming', 29),
  movie('Fauzi', 'A period action drama starring Prabhas, set during the Indian freedom struggle.', ['Action', 'Drama', 'Historical'], ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam'], '2027-04-14T00:00:00.000Z', 'upcoming', 30)
];

await connectDB();
await fs.promises.mkdir(SEED_MEDIA_DIR, { recursive: true });

// Generate SVGs for indexes 15..30 (9..14 already exist)
for (const m of movies) {
  if (m._idx >= 15) {
    const pal = PALETTES[m._idx % PALETTES.length];
    await createSvgArtwork(`movie-${m._idx}-poster.svg`, {
      title: m.title,
      subtitle: `${m.genres.slice(0, 2).join(' • ')}`,
      accent: pal.accent,
      bg1: pal.bg1,
      bg2: pal.bg2,
      width: 420,
      height: 620
    });
    await createSvgArtwork(`movie-${m._idx}-backdrop.svg`, {
      title: m.title,
      subtitle: `${m.languages.slice(0, 3).join(' • ')}`,
      accent: pal.accent,
      bg1: pal.bg2,
      bg2: pal.bg1,
      width: 1280,
      height: 540
    });
  }
}

const bulkOps = movies.map(({ _idx, ...doc }) => ({
  updateOne: {
    filter: { title: doc.title },
    update: { $setOnInsert: doc },
    upsert: true
  }
}));

const bulkRes = await Movie.collection.bulkWrite(bulkOps);
console.log('Movies bulkWrite upserted:', bulkRes.upsertedCount, '| total in DB:', await Movie.countDocuments());

// Assign shows for all now_showing movies across existing theatres if they have no upcoming shows yet
const nowShowingDocs = await Movie.find({ status: 'now_showing' });
const theatres = await Theatre.find();
const now = new Date();
const formats = ['2D', '3D', 'IMAX'];
let addedShows = 0;

// Re-assign unbooked future shows evenly across all 9 now_showing movies so every now_showing movie has showtimes
const existingShows = await Show.find({ startTime: { $gt: now }, status: 'scheduled' }).sort({ startTime: 1 });
let movieIdx = 0;
for (const show of existingShows) {
  const hasBookedOrHeld = show.seats.some((s) => s.status !== 'available');
  if (!hasBookedOrHeld) {
    const targetMovie = nowShowingDocs[movieIdx % nowShowingDocs.length];
    show.movie = targetMovie._id;
    show.language = targetMovie.languages[0] || 'English';
    await show.save();
    addedShows += 1;
    movieIdx += 1;
  }
}

console.log('Updated unbooked shows across all', nowShowingDocs.length, 'now_showing movies:', addedShows);
await mongoose.disconnect();
