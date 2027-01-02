import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  LogIn,
  LogOut,
  Map,
  MessageSquare,
  Settings,
  Shield,
  User,
} from 'lucide-react';
import { useAuth } from '../../auth/auth-context';
import { Avatar } from '../Avatar';

interface NavItem {
  label: string;
  to: string;
  icon: typeof Map;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Map', to: '/map', icon: Map },
  { label: 'Analytics', to: '/analytics', icon: Activity },
  { label: 'Alerts', to: '/alerts', icon: Bell },
  { label: 'Chat', to: '/chat', icon: MessageSquare },
  { label: 'Profile', to: '/profile', icon: User },
];

export function AppLayout() {
  const [isCollapsed, setIsCollapsed] = useState(() => window.innerWidth < 1024);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setLogoutFailed(false);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setLogoutFailed(true);
    }
  };

  return (
    <div className="min-h-screen bg-page text-t1 flex">
      {/* Persistent Left Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className={`sticky top-0 h-screen shrink-0 bg-panel border-r border-line flex flex-col justify-between transition-[width] duration-(--duration-base) ${
          isCollapsed ? 'w-sidebar-collapsed' : 'w-sidebar-expanded'
        }`}
      >
        {/* Brand Header & Navigation Links */}
        <div className="flex flex-col gap-6 p-3">
          <div className="flex items-center gap-3 px-2 pt-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xs bg-raised text-t1 border border-line">
              <Shield className="h-5 w-5" />
            </div>
            {!isCollapsed && (
              <div className="flex flex-col overflow-hidden">
                <span className="font-mono text-sm font-semibold tracking-wider text-t1">
                  SENTINEL
                </span>
                <span className="text-xs text-t3 truncate">Threat Monitor</span>
              </div>
            )}
          </div>

          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ label, to, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={isCollapsed ? label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xs px-3 py-2.5 text-sm font-medium transition-colors ${
                    isCollapsed ? 'justify-center' : ''
                  } ${isActive ? 'bg-active text-t1' : 'text-t2 hover:bg-hover hover:text-t1'}`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!isCollapsed && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Collapse / Expand Toggle Button */}
        <div className="p-3 border-t border-line space-y-1">
          {user && (
            <div
              className={`flex items-center gap-3 px-2 py-2 text-sm font-medium text-t1 ${
                isCollapsed ? 'justify-center' : ''
              }`}
            >
              <Avatar user={user} />
              {!isCollapsed && (
                <span className="truncate">{user.display_name ?? user.username}</span>
              )}
            </div>
          )}
          {user && (
            <NavLink
              to="/settings"
              title={isCollapsed ? 'Settings' : undefined}
              className={({ isActive }) =>
                `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  isCollapsed ? 'justify-center' : ''
                } ${
                  isActive
                    ? 'bg-accent-subtle text-accent'
                    : 'text-secondary hover:bg-surface-hover hover:text-primary'
                }`
              }
            >
              <Settings className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>Settings</span>}
            </NavLink>
          )}
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              title={isCollapsed ? `Sign out ${user.username}` : undefined}
              className={`flex w-full items-center gap-3 rounded-xs px-3 py-2 text-sm font-medium text-t2 hover:bg-hover hover:text-t1 transition-colors ${
                isCollapsed ? 'justify-center' : ''
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">Sign out {user.username}</span>}
            </button>
          ) : (
            <Link
              to="/login"
              title={isCollapsed ? 'Sign in' : undefined}
              className={`flex w-full items-center gap-3 rounded-xs px-3 py-2 text-sm font-medium text-t2 hover:bg-hover hover:text-t1 transition-colors ${
                isCollapsed ? 'justify-center' : ''
              }`}
            >
              <LogIn className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>Sign in</span>}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex w-full items-center justify-center gap-2 rounded-xs px-3 py-2 text-xs font-medium text-t2 hover:bg-hover hover:text-t1 transition-colors"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area & Footer */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 p-page">
          {logoutFailed && (
            <p
              role="alert"
              className="mb-4 rounded-xs border border-error/40 px-3 py-2 text-sm text-error"
            >
              Could not sign out. You are still signed in. Try again.
            </p>
          )}
          <Outlet />
        </main>

        <footer className="h-footer border-t border-line bg-panel px-page flex items-center justify-between text-xs text-t3">
          <span className="font-mono">SENTINEL v0.1</span>
          <nav aria-label="Legal" className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-t1 transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-t1 transition-colors">
              Terms of Service
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
