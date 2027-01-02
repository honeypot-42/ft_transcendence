import type { ReactNode } from 'react';
import { Shield } from 'lucide-react';

interface AuthCardProps {
  title: string;
  error: string | null;
  children: ReactNode;
}

export function AuthCard({ title, error, children }: AuthCardProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page p-page text-t1">
      <section className="w-full max-w-sm space-y-6 rounded-xs border border-line bg-raised p-card">
        <header className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xs border border-line bg-raised text-t1">
            <Shield className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        </header>
        {error && (
          <p
            role="alert"
            className="rounded-xs border border-error/40 px-3 py-2 text-sm text-error"
          >
            {error}
          </p>
        )}
        {children}
      </section>
    </div>
  );
}
