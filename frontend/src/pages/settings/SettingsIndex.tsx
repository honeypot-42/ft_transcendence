import { useSyncExternalStore } from 'react';
import { Navigate } from 'react-router-dom';

const desktop = window.matchMedia('(min-width: 64rem)');

function subscribe(onChange: () => void) {
  desktop.addEventListener('change', onChange);
  return () => desktop.removeEventListener('change', onChange);
}

export function SettingsIndex() {
  const isDesktop = useSyncExternalStore(subscribe, () => desktop.matches);

  return isDesktop ? <Navigate to="/settings/profile" replace /> : null;
}
