import { Outlet } from 'react-router-dom';

export function SettingsPage() {
  return (
    <div className="max-w-5xl space-y-section">
      <h1 className="text-2xl font-semibold tracking-tight text-primary">Settings</h1>
      <Outlet />
    </div>
  );
}
