import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  LogIn,
  LogOut,
  Map,
  MessageSquare,
  Shield,
  User as UserIcon,
  type LucideIcon,
} from 'lucide-react';
import type { User } from '../../auth/auth-context';
import { Avatar } from '../Avatar';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

interface NavSidebarProps {
  user: User | null;
  isCollapsed: boolean;
  onToggle: () => void;
  onLogout: () => void;
  items?: NavItem[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Map', to: '/map', icon: Map },
  { label: 'Analytics', to: '/analytics', icon: Activity },
  { label: 'Alerts', to: '/alerts', icon: Bell },
  { label: 'Chat', to: '/chat', icon: MessageSquare },
  { label: 'Profile', to: '/profile', icon: UserIcon },
];

/** Fills the height of its container: the parent decides if it is sticky. */
export function NavSidebar({
  user,
  isCollapsed,
  onToggle,
  onLogout,
  items = NAV_ITEMS,
}: NavSidebarProps) {
  const align = isCollapsed ? 'justify-center' : '';
  const action = `flex w-full items-center gap-3 rounded-xs px-3 py-2 text-sm font-medium text-t2 hover:bg-hover hover:text-t1 transition-colors ${align}`;
  const signOutLabel = user ? `Sign out ${user.username}` : '';

  return (
    <aside
      aria-label="Sidebar"
      className={`h-full shrink-0 bg-panel border-r border-line flex flex-col justify-between transition-[width] duration-(--duration-base) ${
        isCollapsed ? 'w-sidebar-collapsed' : 'w-sidebar-expanded'
      }`}
    >
      {/* Brand Header & Navigation Links */}
      <div className="flex flex-col gap-6 p-3">
        <div className="flex items-center gap-3 px-2 pt-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xs bg-raised text-t1 border border-line">
            <Shield aria-hidden="true" className="h-5 w-5" />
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

        <nav aria-label="Primary" className="flex flex-col gap-1">
          {items.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              title={isCollapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xs px-3 py-2.5 text-sm font-medium transition-colors ${align} ${
                  isActive ? 'bg-active text-t1' : 'text-t2 hover:bg-hover hover:text-t1'
                }`
              }
            >
              <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
              {!isCollapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Session & Collapse / Expand Toggle Button */}
      <div className="p-3 border-t border-line space-y-1">
        {user && (
          <div className={`flex items-center gap-3 px-2 py-2 text-sm font-medium text-t1 ${align}`}>
            <Avatar user={user} />
            {!isCollapsed && <span className="truncate">{user.display_name ?? user.username}</span>}
          </div>
        )}
        {user ? (
          <button
            type="button"
            onClick={onLogout}
            aria-label={signOutLabel}
            title={isCollapsed ? signOutLabel : undefined}
            className={action}
          >
            <LogOut aria-hidden="true" className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span className="truncate">{signOutLabel}</span>}
          </button>
        ) : (
          <Link
            to="/login"
            aria-label="Sign in"
            title={isCollapsed ? 'Sign in' : undefined}
            className={action}
          >
            <LogIn aria-hidden="true" className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Sign in</span>}
          </Link>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex w-full items-center justify-center gap-2 rounded-xs px-3 py-2 text-xs font-medium text-t2 hover:bg-hover hover:text-t1 transition-colors"
        >
          {isCollapsed ? (
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
