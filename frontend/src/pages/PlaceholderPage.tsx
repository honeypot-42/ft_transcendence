interface PlaceholderPageProps {
  title: string;
  route: string;
  description: string;
}

export function PlaceholderPage({ title, route, description }: PlaceholderPageProps) {
  return (
    <section className="max-w-3xl space-y-section">
      <header className="space-y-2 border-b border-line pb-4">
        <span className="inline-block rounded-xs bg-raised px-2.5 py-1 font-mono text-xs font-medium text-t2">
          {route}
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-t1">{title}</h1>
        <p className="text-sm text-t2">{description}</p>
      </header>

      <div className="rounded-xs border border-line bg-raised p-card">
        <p className="font-mono text-xs text-t3">
          [STATUS: PLACEHOLDER_READY] — Module scheduled for upcoming sprint implementation.
        </p>
      </div>
    </section>
  );
}
