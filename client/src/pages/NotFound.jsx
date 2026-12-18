import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import Button from '../components/Button';

const NotFound = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-cinema-950 p-4 text-center">
      <div className="p-4 bg-cinema-900 rounded-full text-primary-500 mb-6 ring-8 ring-primary-500/10 border border-white/10">
        <AlertCircle size={48} />
      </div>
      <h1 className="text-4xl font-extrabold text-white tracking-tight mb-2">Page Not Found</h1>
      <p className="text-slate-400 text-sm max-w-sm mb-8 leading-relaxed">
        The showtime or page you requested could not be found. Let&apos;s get you back to now showing movies.
      </p>
      <Link to="/">
        <Button>Back to Home</Button>
      </Link>
    </div>
  );
};

export default NotFound;
