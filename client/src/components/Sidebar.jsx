import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Film,
  Building2,
  CalendarClock,
  Ticket,
  QrCode,
  ArrowLeft,
  User
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Sidebar = ({ isOpen, onClose }) => {
  const { user } = useAuth();

  const links = [
    { name: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true },
    { name: 'Movies', path: '/admin/movies', icon: Film },
    { name: 'Theatres & Screens', path: '/admin/theatres', icon: Building2 },
    { name: 'Shows', path: '/admin/shows', icon: CalendarClock },
    { name: 'Bookings', path: '/admin/bookings', icon: Ticket },
    { name: 'Verify Ticket', path: '/admin/verify', icon: QrCode },
    { name: 'Profile', path: '/profile', icon: User }
  ];

  return (
    <aside
      className={`fixed md:sticky top-[72px] left-0 h-[calc(100vh-72px)] w-64 glass border-r border-white/10 transition-transform duration-300 z-30 md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="p-5 flex flex-col h-full justify-between overflow-y-auto">
        <div className="space-y-6">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest px-3 block mb-3">
              Admin Console
            </span>
            <nav className="space-y-1">
              {links.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    end={link.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-primary-600/15 text-primary-300 border border-primary-500/30'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                      }`
                    }
                  >
                    <Icon size={17} />
                    <span>{link.name}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {user && (
            <div className="px-3 py-3 rounded-xl bg-white/[0.03] border border-white/10">
              <p className="text-xs font-semibold text-slate-200 truncate">{user.name}</p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{user.email}</p>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 pt-4">
          <Link
            to="/"
            onClick={onClose}
            className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-primary-300 transition-colors px-3 py-1.5"
          >
            <ArrowLeft size={14} />
            <span>Back to Customer Store</span>
          </Link>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
