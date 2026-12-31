import { Link } from 'react-router-dom';

export function LegalLinks() {
  return (
    <nav aria-label="Legal" className="flex items-center gap-4 text-xs text-muted">
      <Link to="/privacy" className="hover:text-primary transition-colors">
        Privacy Policy
      </Link>
      <Link to="/terms" className="hover:text-primary transition-colors">
        Terms of Service
      </Link>
    </nav>
  );
}
