import { Suspense } from 'react';
import { Link, Outlet, useMatch } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SettingsNav } from './SettingsNav';

export function SettingsPage() {
  const isList = useMatch('/settings') !== null;

  return (
    <div className="max-w-5xl space-y-section">
      <h1 className="text-2xl font-semibold tracking-tight text-primary">Settings</h1>
      <div className="lg:flex lg:gap-8">
        <div className={`lg:block lg:w-48 lg:shrink-0 ${isList ? '' : 'hidden'}`}>
          <SettingsNav />
        </div>
        <div className={`min-w-0 flex-1 space-y-4 ${isList ? 'hidden' : ''}`}>
          <Link
            to="/settings"
            className="inline-flex items-center gap-2 rounded-lg py-2 text-sm font-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-accent lg:hidden"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back
          </Link>
          <Suspense fallback={<p className="text-sm text-secondary">Loading…</p>}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
