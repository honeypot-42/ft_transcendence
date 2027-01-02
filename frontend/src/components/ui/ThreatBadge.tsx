import type { Severity } from '../../lib/attack-types';

interface ThreatBadgeProps {
  severity: Severity;
}

// Color is never the only signal: each severity also has its own shape and text
const VARIANTS: Record<Severity, { label: string; shape: string; color: string }> = {
  critical: { label: 'Critical', shape: '◆', color: 'text-sev-critical' },
  high: { label: 'High', shape: '▲', color: 'text-sev-high' },
  medium: { label: 'Medium', shape: '●', color: 'text-sev-medium' },
  low: { label: 'Low', shape: '○', color: 'text-sev-low' },
};

export function ThreatBadge({ severity }: ThreatBadgeProps) {
  const { label, shape, color } = VARIANTS[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xs border border-current/40 px-2 py-0.5 text-xs font-medium ${color}`}
    >
      <span aria-hidden="true">{shape}</span>
      {label}
    </span>
  );
}
