import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Film } from 'lucide-react';
import Navbar from '../components/Navbar';

const MainLayout = ({ children, fullBleed = false }) => {
  return (
    <div className="flex flex-col min-h-screen cinema-bg text-slate-100">
      <Navbar />

      <main className={fullBleed ? 'flex-1 w-full' : 'flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8'}>
        {children}
      </main>

      <footer className="border-t border-amber-400/15 glass mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Film size={15} className="text-primary-500" />
            <span className="font-semibold text-slate-200">IMovies</span>
            <span>— Book cinema tickets without the queue.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/movies" className="hover:text-primary-300 transition-colors">
              Explore Movies
            </Link>
            <span className="inline-flex items-center gap-1.5 text-emerald-400/90">
              <ShieldCheck size={14} />
              Secured by Razorpay &amp; Signed QR
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default MainLayout;
