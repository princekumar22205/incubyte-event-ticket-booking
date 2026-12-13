import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Calendar, Ticket, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
      isActive
        ? 'bg-indigo-600 text-white'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-indigo-600 font-bold text-lg">
          <Calendar className="w-6 h-6" />
          <span>EventPass</span>
        </Link>

        <nav className="flex items-center gap-2">
          <NavLink to="/" className={navLinkClass}>
            Events
          </NavLink>

          {isAuthenticated && (
            <NavLink to="/my-bookings" className={navLinkClass}>
              <Ticket className="w-4 h-4" />
              My Bookings
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/admin/events" className={navLinkClass}>
              <ShieldCheck className="w-4 h-4" />
              Admin Panel
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <span className="hidden sm:inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                {user?.name || user?.email} ({user?.role})
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-2 text-sm font-medium text-slate-700 hover:text-indigo-600"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}