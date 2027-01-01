import { Outlet } from 'react-router-dom';
import { SettingsNav } from './SettingsNav';

export function SettingsPage() {
  return (
    <div className="max-w-5xl space-y-section">
      <h1 className="text-2xl font-semibold tracking-tight text-primary">Settings</h1>
      <div className="flex gap-8">
        <div className="w-48 shrink-0">
          <SettingsNav />
        </div>
        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
