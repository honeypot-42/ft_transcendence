import { NavLink } from 'react-router-dom';
import { Database, KeyRound, ShieldCheck, SlidersHorizontal, User } from 'lucide-react';

const SECTIONS = [
  { to: '/settings/profile', label: 'Profile', icon: User },
  { to: '/settings/security', label: 'Security', icon: ShieldCheck },
  { to: '/settings/data', label: 'My data', icon: Database },
  { to: '/settings/api-keys', label: 'API keys', icon: KeyRound },
  { to: '/settings/preferences', label: 'Preferences', icon: SlidersHorizontal },
];

export function SettingsNav() {
  return (
    <nav aria-label="Settings" className="flex flex-col gap-1">
      {SECTIONS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              isActive
                ? 'bg-accent-subtle text-accent'
                : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`
          }
        >
          <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
