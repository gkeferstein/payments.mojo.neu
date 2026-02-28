'use client';

/**
 * Changelog Page - Platform Admin Only
 * Zeigt automatisch generierte Änderungshistorie aus Git-Commits
 */

import { useEffect, useState } from 'react';
import { GitCommit, Calendar, User, Sparkles, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface ChangelogEntry {
  id: string;
  hash: string;
  type: 'feature' | 'fix' | 'improvement' | 'documentation' | 'other';
  subject: string;
  author: string;
  date: string;
}

export default function ChangelogPage() {
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    fetch('/api/changelog')
      .then(res => res.json())
      .then(data => {
        setChangelog(data.changelog || []);
        setLastUpdated(data.lastUpdated || null);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load changelog:', err);
        setLoading(false);
      });
  }, []);

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'feature': return 'bg-green-500/10 text-green-600 border-green-500/20';
      case 'fix': return 'bg-red-500/10 text-red-600 border-red-500/20';
      case 'improvement': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
      case 'documentation': return 'bg-gray-500/10 text-gray-600 border-gray-500/20';
      default: return 'bg-gray-500/10 text-gray-600 border-gray-500/20';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'feature': return '✨ Feature';
      case 'fix': return '🐛 Fix';
      case 'improvement': return '⚡ Improvement';
      case 'documentation': return '📝 Docs';
      default: return '📌 Other';
    }
  };

  const filteredChangelog = filter === 'all' 
    ? changelog 
    : changelog.filter(entry => entry.type === filter);

  // Gruppiere nach Datum
  const groupedByDate = filteredChangelog.reduce((acc, entry) => {
    const date = new Date(entry.date).toLocaleDateString('de-DE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(entry);
    return acc;
  }, {} as Record<string, ChangelogEntry[]>);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Changelog wird geladen...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Zurück
              </Button>
            </Link>
          </div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Sparkles className="h-8 w-8 text-primary" />
            Changelog
          </h1>
          {lastUpdated && (
            <p className="text-sm text-muted-foreground mt-1">
              Zuletzt aktualisiert: {new Date(lastUpdated).toLocaleString('de-DE')}
            </p>
          )}
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {['all', 'feature', 'fix', 'improvement', 'documentation'].map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setFilter(type)}
            className={cn(
              'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
              filter === type
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            )}
          >
            {type === 'all' ? 'Alle' : getTypeLabel(type)}
          </button>
        ))}
      </div>

      {/* Changelog Entries */}
      {Object.keys(groupedByDate).length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Keine Changelog-Einträge verfügbar</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedByDate).map(([date, entries]) => (
            <div key={date}>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                {date}
              </h2>
              <div className="space-y-3">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="border rounded-lg p-4 hover:border-primary/50 transition-colors bg-card"
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex items-center gap-3 flex-1">
                        <span className={cn('px-2 py-1 rounded text-xs font-medium border', getTypeColor(entry.type))}>
                          {getTypeLabel(entry.type)}
                        </span>
                        <span className="text-sm text-muted-foreground font-mono">
                          {entry.id}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <User className="h-4 w-4" />
                        <span>{entry.author}</span>
                      </div>
                    </div>
                    <p className="text-foreground">{entry.subject}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
