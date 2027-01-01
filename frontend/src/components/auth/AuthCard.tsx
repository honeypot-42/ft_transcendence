import type { ReactNode } from 'react';
import { Shield } from 'lucide-react';
import { LegalLinks } from '../layout/LegalLinks';

interface AuthCardProps {
  title: string;
  error: string | null;
  children: ReactNode;
}

export function AuthCard({ title, error, children }: AuthCardProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface p-page text-primary">
      <section className="w-full max-w-sm space-y-6 rounded-xl border border-border bg-surface-card p-card shadow-token-sm">
        <header className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/30 bg-accent-subtle text-accent">
            <Shield className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        </header>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-status-error/40 px-3 py-2 text-sm text-status-error"
          >
            {error}
          </p>
        )}
        {children}
      </section>
      <footer>
        <LegalLinks />
      </footer>
    </div>
  );
}
