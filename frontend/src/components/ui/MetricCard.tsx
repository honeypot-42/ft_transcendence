type TrendDirection = 'up' | 'down' | 'flat';

interface MetricCardProps {
  label: string;
  value: number | string;
  trend?: { direction: TrendDirection; text: string };
}

const TRENDS: Record<TrendDirection, { arrow: string; name: string }> = {
  up: { arrow: '↑', name: 'Up' },
  down: { arrow: '↓', name: 'Down' },
  flat: { arrow: '→', name: 'No change' },
};

export function MetricCard({ label, value, trend }: MetricCardProps) {
  return (
    <div className="space-y-1 rounded-xs border border-line bg-panel p-card">
      <p className="text-sm text-t2">{label}</p>
      <p className="truncate font-mono text-2xl font-medium text-sea tabular-nums">
        {typeof value === 'number' ? value.toLocaleString('en-US') : value}
      </p>
      {/* Neutral on purpose: the palette has no color for "good" or "bad" */}
      {trend && (
        <p className="text-xs text-t2">
          <span aria-hidden="true">{TRENDS[trend.direction].arrow}</span>
          <span className="sr-only">{TRENDS[trend.direction].name}</span> {trend.text}
        </p>
      )}
    </div>
  );
}
