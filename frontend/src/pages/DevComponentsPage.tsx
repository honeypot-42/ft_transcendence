import { useState, type ReactNode } from 'react';
import { Bell, Blocks, Map } from 'lucide-react';
import type { User } from '../auth/auth-context';
import { NavSidebar, type NavItem } from '../components/layout/NavSidebar';
import { AttackFeedRow } from '../components/ui/AttackFeedRow';
import { MetricCard } from '../components/ui/MetricCard';
import { ThreatBadge } from '../components/ui/ThreatBadge';

// Sample data only. The IPs are from the ranges reserved for documentation
const SAMPLE_USER: User = {
  id: 'sample',
  username: 'analyst',
  email: 'analyst@example.com',
  role: 'analyst',
  display_name: 'Sample Analyst',
  avatar_url: null,
};

// The first item points to this page, so it shows the active style
const SAMPLE_ITEMS: NavItem[] = [
  { label: 'Components', to: '/dev/components', icon: Blocks },
  { label: 'Map', to: '/map', icon: Map },
  { label: 'Alerts', to: '/alerts', icon: Bell },
];

interface SectionProps {
  title: string;
  children: ReactNode;
}

function Section({ title, children }: SectionProps) {
  return (
    <section className="space-y-3">
      <h2 className="font-mono text-sm font-medium text-t2">{title}</h2>
      {children}
    </section>
  );
}

interface SidebarDemoProps {
  caption: string;
  user: User | null;
  startCollapsed: boolean;
}

function SidebarDemo({ caption, user, startCollapsed }: SidebarDemoProps) {
  const [isCollapsed, setIsCollapsed] = useState(startCollapsed);
  return (
    <figure className="space-y-2">
      <figcaption className="text-xs text-t3">{caption}</figcaption>
      <div className="h-120 w-fit border-y border-l border-line">
        <NavSidebar
          user={user}
          items={SAMPLE_ITEMS}
          isCollapsed={isCollapsed}
          onToggle={() => setIsCollapsed((prev) => !prev)}
          onLogout={() => undefined}
        />
      </div>
    </figure>
  );
}

export function DevComponentsPage() {
  return (
    <div className="max-w-4xl space-y-8">
      <header className="space-y-2 border-b border-line pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-t1">Components</h1>
        <p className="text-sm text-t2">Every design system component with all its variants.</p>
      </header>

      <Section title="ThreatBadge">
        <div className="flex flex-wrap gap-3">
          <ThreatBadge severity="critical" />
          <ThreatBadge severity="high" />
          <ThreatBadge severity="medium" />
          <ThreatBadge severity="low" />
        </div>
      </Section>

      <Section title="MetricCard">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="No trend" value={12847} />
          <MetricCard
            label="Trend up"
            value={1284}
            trend={{ direction: 'up', text: '12% vs yesterday' }}
          />
          <MetricCard
            label="Trend down"
            value={37}
            trend={{ direction: 'down', text: '4% vs yesterday' }}
          />
          <MetricCard
            label="Trend flat, text value"
            value="99.9%"
            trend={{ direction: 'flat', text: 'vs yesterday' }}
          />
        </div>
      </Section>

      <Section title="AttackFeedRow">
        <ul className="rounded-xs border border-line bg-panel">
          <AttackFeedRow
            attack={{
              timestamp: '2027-01-02T10:15:30.000Z',
              source_ip: '203.0.113.42',
              source_country: 'NL',
              protocol: 'ssh',
              severity: 'critical',
            }}
          />
          <AttackFeedRow
            attack={{
              timestamp: '2027-01-02T10:15:12.000Z',
              source_ip: '198.51.100.7',
              source_country: 'BR',
              protocol: 'telnet',
              severity: 'high',
            }}
          />
          <AttackFeedRow
            attack={{
              timestamp: '2027-01-02T10:14:58.000Z',
              source_ip: '2001:db8:85a3:8d3:1319:8a2e:370:7348',
              source_country: 'US',
              protocol: 'http',
              severity: 'medium',
            }}
          />
          <AttackFeedRow
            attack={{
              timestamp: '2027-01-02T10:14:41.000Z',
              source_ip: '192.0.2.190',
              source_country: '', // GeoIP found no country
              protocol: 'other',
              severity: 'low',
            }}
          />
        </ul>
      </Section>

      <Section title="NavSidebar">
        <div className="flex flex-wrap gap-8">
          <SidebarDemo caption="Expanded, signed in" user={SAMPLE_USER} startCollapsed={false} />
          <SidebarDemo caption="Collapsed, signed in" user={SAMPLE_USER} startCollapsed />
          <SidebarDemo caption="Expanded, signed out" user={null} startCollapsed={false} />
        </div>
      </Section>
    </div>
  );
}
