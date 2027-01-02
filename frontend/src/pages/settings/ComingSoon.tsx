interface ComingSoonProps {
  title: string;
}

export function ComingSoon({ title }: ComingSoonProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-primary">{title}</h2>
      <p className="rounded-xl border border-border bg-surface-card p-card text-sm text-secondary">
        Coming soon.
      </p>
    </section>
  );
}
