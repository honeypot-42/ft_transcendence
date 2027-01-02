import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { NavSidebar } from './NavSidebar';

export function AppLayout() {
  const [isCollapsed, setIsCollapsed] = useState(false);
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
      <div className="sticky top-0 h-screen shrink-0">
        <NavSidebar
          user={user}
          isCollapsed={isCollapsed}
          onToggle={() => setIsCollapsed((prev) => !prev)}
          onLogout={handleLogout}
        />
      </div>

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
