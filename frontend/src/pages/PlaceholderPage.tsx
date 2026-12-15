interface PlaceholderPageProps {
  title: string;
  route: string;
  description: string;
}

export function PlaceholderPage({ title, route, description }: PlaceholderPageProps) {
  return (
    <section className="max-w-3xl space-y-section">
      <header className="space-y-2 border-b border-border pb-4">
        <span className="inline-block rounded bg-accent-subtle px-2.5 py-1 font-mono text-xs font-medium text-accent">
          {route}
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-primary">{title}</h1>
        <p className="text-sm text-secondary">{description}</p>
      </header>

      <div className="rounded-xl border border-border bg-surface-card p-card shadow-token-sm">
        <p className="font-mono text-xs text-muted">
          [STATUS: PLACEHOLDER_READY] — Module scheduled for upcoming sprint implementation.
        </p>
      </div>
    </section>
  );
}
