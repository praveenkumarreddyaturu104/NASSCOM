import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Film,
  LogOut,
  User as UserIcon,
  Menu,
  X,
  MapPin,
  Ticket,
  ShieldCheck
} from 'lucide-react';
import Button from './Button';

const Navbar = ({ onToggleSidebar, isAdminArea = false }) => {
  const { user, logout, city, setCity, cities } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors px-2 py-1 rounded-md ${
      isActive ? 'text-primary-400' : 'text-slate-300 hover:text-primary-300'
    }`;

  return (
    <header className="glass border-b border-white/10 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {isAdminArea ? (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle admin sidebar"
              className="md:hidden text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <Menu size={20} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}

          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-lg shadow-primary-600/30 text-white">
              <Film size={18} />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white">
              I<span className="text-primary-500">Movies</span>
            </span>
          </Link>

          {!isAdminArea && (
            <nav className="hidden md:flex items-center gap-5 ml-6">
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              <NavLink to="/movies" className={navLinkClass}>
                Movies
              </NavLink>
              {user && (
                <NavLink to="/bookings" className={navLinkClass}>
                  My Bookings
                </NavLink>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {!isAdminArea && (
            <div className="hidden sm:flex items-center gap-1.5 bg-slate-900/90 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
              <MapPin size={14} className="text-primary-400 shrink-0" />
              <select
                aria-label="Select city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="bg-transparent focus:outline-none text-slate-200 pr-1 cursor-pointer"
              >
                <option value="all" className="bg-slate-900 text-slate-200">
                  All Cities
                </option>
                {cities.map((c) => (
                  <option key={c} value={c} className="bg-slate-900 text-slate-200">
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          {user?.role === 'admin' && !isAdminArea && (
            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-500/15 text-primary-300 border border-primary-500/30 hover:bg-primary-500/25 transition-colors"
            >
              <ShieldCheck size={14} />
              Admin
            </Link>
          )}

          {user ? (
            <>
              <Link
                to="/profile"
                className="flex items-center gap-2 text-sm text-slate-200 hover:text-primary-300 transition-colors"
              >
                <div className="h-8 w-8 rounded-full bg-primary-500/15 border border-primary-500/30 flex items-center justify-center text-primary-400">
                  <UserIcon size={15} />
                </div>
                <span className="hidden lg:inline font-semibold max-w-[120px] truncate">
                  {user.name}
                </span>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="flex items-center gap-1.5 border-white/15 text-slate-300 hover:bg-white/10"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="text-sm font-medium text-slate-200 hover:text-primary-300 px-2.5 py-1.5"
              >
                Sign In
              </Link>
              <Link to="/register">
                <Button size="sm">Register</Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile storefront dropdown */}
      {!isAdminArea && mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-cinema-900/95 px-4 py-3 space-y-3">
          <div className="flex items-center gap-2 bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200">
            <MapPin size={14} className="text-primary-400" />
            <select
              aria-label="Select city mobile"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full bg-transparent focus:outline-none text-slate-200"
            >
              <option value="all" className="bg-slate-900">
                All Cities
              </option>
              {cities.map((c) => (
                <option key={c} value={c} className="bg-slate-900">
                  {c}
                </option>
              ))}
            </select>
          </div>
          <nav className="flex flex-col gap-2">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
              Home
            </NavLink>
            <NavLink to="/movies" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
              Browse Movies
            </NavLink>
            {user && (
              <NavLink
                to="/bookings"
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Ticket size={14} /> My Bookings
                </span>
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="inline-flex items-center gap-1.5 text-primary-400">
                  <ShieldCheck size={14} /> Admin Dashboard
                </span>
              </NavLink>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};

export default Navbar;
