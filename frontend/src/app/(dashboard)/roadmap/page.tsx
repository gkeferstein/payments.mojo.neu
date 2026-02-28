'use client';

/**
 * Roadmap Page (versionsbasiert)
 * Kundenansprechende Showcase-Seite mit klarem Fokus auf Kundenwert
 */

import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui';
import {
  CheckCircle2,
  Milestone,
  FileText,
  Calculator,
  Smartphone,
  ScanLine,
  TabletSmartphone,
  Sparkles,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ============================================================================
// Roadmap Data (collocated - nur hier verwendet)
// ============================================================================

type RoadmapVersion = {
  version: `v${number}.${number}`;
  title: string;
  customerValue: number;
  customerPerspective: string;
  goals: string[];
  icon?: string;
  timeline?: string;
  status?: 'next' | 'planned' | 'future';
};

const ROADMAP_VERSIONS: RoadmapVersion[] = [
  {
    version: 'v0.4',
    title: 'Alles läuft stabil und zuverlässig',
    customerValue: 3,
    customerPerspective: 'Die Basis muss einfach funktionieren',
    goals: [
      'Alle bisherigen Funktionen laufen stabil und fehlerfrei',
      'Dein Online-Shop ist vollständig integriert – alle Bestellungen werden automatisch erfasst',
      'Du siehst jederzeit eine klare Übersicht über deine Einnahmen',
    ],
    icon: 'CheckCircle2',
    timeline: 'Q1 2026',
    status: 'next',
  },
  {
    version: 'v0.5',
    title: 'Dein Steuerberater bekommt alles automatisch',
    customerValue: 5,
    customerPerspective: 'Mein Steuerberater beschwert sich nicht mehr – alles läuft automatisch',
    goals: [
      'Monatlich bekommt dein Steuerberater automatisch eine E-Mail mit allen Unterlagen',
      'Alles ist rechtssicher und buchhaltungsfertig – ein Klick, fertig',
      'Keine manuelle Arbeit mehr – du musst nichts mehr vorbereiten',
    ],
    icon: 'FileText',
    timeline: 'Q1 2026',
    status: 'planned',
  },
  {
    version: 'v0.6',
    title: 'Du siehst immer, wie viel Steuer du zahlen musst',
    customerValue: 4,
    customerPerspective: 'Ich weiß immer, wie viel ich zurücklegen muss – keine Überraschungen mehr',
    goals: [
      'Automatische Berechnung deiner Steuern basierend auf deinen Einnahmen',
      'Du siehst sofort, wie viel du monatlich zurücklegen solltest',
      'Finanzplanung wird einfach und übersichtlich – keine bösen Überraschungen mehr',
      'Alles läuft spürbar schneller – Seiten laden blitzschnell, keine Wartezeiten mehr',
    ],
    icon: 'Calculator',
    timeline: 'Q1 2026',
    status: 'planned',
  },
  {
    version: 'v0.7',
    title: 'Zahlungen per Handy & Rechnungen automatisch',
    customerValue: 5,
    customerPerspective: 'Zahlungen überall per Handy – Rechnungen gehen automatisch raus',
    goals: [
      'Zahlungen direkt mit deinem Handy oder Tablet annehmen – kein Kartenterminal nötig',
      'Rechnungen werden automatisch per E-Mail an deine Kunden verschickt',
      'Perfekt für Hausbesuche – funktioniert überall, wo du bist',
    ],
    icon: 'Smartphone',
    timeline: 'Q2 2026',
    status: 'planned',
  },
  {
    version: 'v0.8',
    title: 'Belege fotografieren – der Rest passiert automatisch',
    customerValue: 5,
    customerPerspective: 'Belege fotografieren, der Rest passiert automatisch',
    goals: [
      'Einfach Belege mit dem Handy fotografieren – alles wird automatisch erkannt und sortiert',
      'Dein Steuerberater bekommt alle Belege automatisch zugeschickt – perfekt sortiert und vorbereitet',
      'Keine manuelle Eingabe mehr – einfach fotografieren und fertig',
    ],
    icon: 'ScanLine',
    timeline: 'Q2 2026',
    status: 'planned',
  },
  {
    version: 'v0.9',
    title: 'Alles auf dem Handy – auch ohne Internet',
    customerValue: 4,
    customerPerspective: 'Alles auf dem Handy – auch ohne Internet',
    goals: [
      'Eigene App für iPhone und Android – alles was du brauchst, immer dabei',
      'Zahlungen auch ohne Internet möglich – funktioniert überall',
      'Du wirst sofort benachrichtigt, wenn eine neue Zahlung eingeht',
    ],
    icon: 'TabletSmartphone',
    timeline: 'Q2 2026',
    status: 'planned',
  },
  {
    version: 'v1.0',
    title: 'Die komplette Lösung – alles läuft automatisch',
    customerValue: 5,
    customerPerspective: 'Ich muss nichts mehr machen – alles läuft automatisch',
    goals: [
      'Alle Features perfekt aufeinander abgestimmt und optimiert',
      'Zahlungen überall: Handy, im Laden, Online-Shop – alles in einer App',
      'Komplette Buchhaltung automatisch: Einnahmen und Ausgaben werden automatisch erfasst',
      'Dein Steuerberater bekommt alles automatisch – du musst nichts mehr machen',
    ],
    icon: 'Sparkles',
    timeline: 'Q3 2026',
    status: 'planned',
  },
];

// Icon mapping
const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  CheckCircle2,
  FileText,
  Calculator,
  Smartphone,
  ScanLine,
  TabletSmartphone,
  Sparkles,
};

// Render stars for customer value
function CustomerValueStars({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn(
            'w-4 h-4',
            i < value
              ? 'fill-primary text-primary'
              : 'fill-muted text-muted-foreground'
          )}
        />
      ))}
    </div>
  );
}

export default function RoadmapPage() {
  // Sortiere nach Version (v0.4, v0.5, etc.)
  const sortedVersions = [...ROADMAP_VERSIONS].sort((a, b) => {
    const aNum = parseFloat(a.version.replace('v', ''));
    const bNum = parseFloat(b.version.replace('v', ''));
    return aNum - bNum;
  });

  return (
    <div className="flex flex-col space-y-12 max-w-6xl mx-auto pb-12">
      {/* Hero Section */}
      <div className="space-y-4 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary">
          <Milestone className="w-4 h-4" />
          <span className="text-sm font-medium">Neue Features</span>
        </div>

        <h1 className="text-4xl md:text-5xl font-bold">
          <span className="mojo-text-gradient">Was als Nächstes kommt</span>
        </h1>

        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
          Wir entwickeln payments.mojo mit Fokus auf <strong>dich</strong> als
          Gesundheitsdienstleister. Jede neue Version bringt Features, die dir <strong>Zeit sparen</strong> und
          deine <strong>Buchhaltung automatisch</strong> erledigen – damit du dich auf das konzentrieren kannst, was wirklich zählt.
        </p>
      </div>

      {/* All Versions - Sorted */}
      <div className="space-y-6">
        {sortedVersions.map((entry) => {
          const Icon = entry.icon && iconMap[entry.icon] ? iconMap[entry.icon] : Milestone;
          const isNext = entry.status === 'next';
          
          // Timeline Badge Color basierend auf Status
          const getTimelineBadgeColor = () => {
            if (isNext) {
              return 'bg-primary/20 text-primary border-primary/30';
            }
            // Unterschiedliche Farben für verschiedene Quartale
            if (entry.timeline?.includes('2024')) {
              return 'bg-blue-500/20 text-blue-600 border-blue-500/30';
            }
            if (entry.timeline?.includes('Q1 2025') || entry.timeline?.includes('Q2 2025')) {
              return 'bg-green-500/20 text-green-600 border-green-500/30';
            }
            if (entry.timeline?.includes('Q3 2025')) {
              return 'bg-yellow-500/20 text-yellow-600 border-yellow-500/30';
            }
            if (entry.timeline?.includes('2026')) {
              return 'bg-purple-500/20 text-purple-600 border-purple-500/30';
            }
            return 'bg-muted text-muted-foreground border-border';
          };

          return (
            <Card
              key={entry.version}
              className={cn(
                'mojo-glass-card transition-colors',
                isNext
                  ? 'border-2 border-primary/30 relative overflow-hidden'
                  : 'border-border/60 hover:border-border'
              )}
            >
              {isNext && (
                <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 via-primary/10 to-primary/20 rounded-2xl blur-sm opacity-50 -z-10"></div>
              )}
              <CardHeader className={cn('pb-3', isNext && 'bg-gradient-to-br from-primary/5 to-primary/10')}>
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <Badge variant="outline" className="font-mono text-xs">
                        {entry.version}
                      </Badge>
                      {entry.timeline && (
                        <Badge className={getTimelineBadgeColor()}>
                          {entry.timeline}
                        </Badge>
                      )}
                      {isNext && (
                        <Badge className="bg-primary/20 text-primary border-primary/30">
                          Als Nächstes
                        </Badge>
                      )}
                      <CustomerValueStars value={entry.customerValue} />
                    </div>
                    <CardTitle className={cn('mb-2', isNext ? 'text-2xl' : 'text-lg')}>
                      {entry.title}
                    </CardTitle>
                  </div>
                  <div className={cn('p-2 rounded-lg shrink-0', isNext ? 'bg-primary/10' : 'bg-muted')}>
                    <Icon className={cn('w-5 h-5', isNext ? 'text-primary' : 'text-muted-foreground')} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className={cn('p-3 rounded-lg', isNext ? 'bg-muted/50 border border-primary/20' : 'bg-muted/20')}>
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Das bedeutet für dich
                  </p>
                  <p className={cn('italic text-foreground', isNext ? 'text-base' : 'text-sm')}>
                    &quot;{entry.customerPerspective}&quot;
                  </p>
                </div>
                <div className="space-y-1.5">
                  {entry.goals.map((goal, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs">
                      <CheckCircle2
                        className={cn(
                          'w-3.5 h-3.5 shrink-0 mt-0.5',
                          isNext ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                      <span className="text-muted-foreground">{goal}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Info Card */}
      <Card className="mojo-glass-card border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Wie wir neue Features entwickeln</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            Wir arbeiten die neuen Features <strong>Schritt für Schritt</strong> ab. Sobald ein Feature fertig ist, 
            wird es automatisch für dich verfügbar – ohne dass du etwas tun musst.
          </p>
          <p>
            Unser Fokus liegt auf <strong>deinen Bedürfnissen</strong> als Gesundheitsdienstleister. 
            Jedes neue Feature soll dir Zeit sparen und deine Buchhaltung automatisch erledigen – 
            damit du dich auf das konzentrieren kannst, was wirklich wichtig ist: deine Patienten.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
