import type { AttackEvent } from '../../lib/attack-types';
import { ThreatBadge } from './ThreatBadge';

interface AttackFeedRowProps {
  attack: Pick<AttackEvent, 'timestamp' | 'source_ip' | 'source_country' | 'protocol' | 'severity'>;
}

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium' });

// GeoIP has no country for some addresses, and Intl throws on malformed input
function countryName(code: string): string {
  return /^[A-Z]{2}$/.test(code) ? (countryNames.of(code) ?? code) : 'Unknown';
}

function localTime(timestamp: string): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? '--:--:--' : timeFormat.format(date);
}

/** One attack of the live feed. Render it inside a <ul> or <ol>. */
export function AttackFeedRow({ attack }: AttackFeedRowProps) {
  const country = countryName(attack.source_country);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-3 py-2 text-sm last:border-b-0 md:grid md:grid-cols-[5rem_minmax(0,3fr)_minmax(0,2fr)_4rem_6rem]">
      <time dateTime={attack.timestamp} className="font-mono text-xs text-t3">
        {localTime(attack.timestamp)}
      </time>
      <span title={attack.source_ip} className="truncate font-mono text-t1">
        {attack.source_ip}
      </span>
      <span title={country} className="truncate text-t2">
        {country}
      </span>
      <span className="font-mono text-xs text-t2 uppercase">{attack.protocol}</span>
      <span>
        <ThreatBadge severity={attack.severity} />
      </span>
    </li>
  );
}
