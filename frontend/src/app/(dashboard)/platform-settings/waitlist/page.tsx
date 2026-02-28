'use client';

/**
 * Waitlist Management Page
 * 
 * Platform Admin Seite zur Verwaltung der Warteliste
 */

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AppContext';
import { useRouter } from 'next/navigation';
import { 
  getWaitlistEntries, 
  getWaitlistStats, 
  removeWaitlistEntry, 
  inviteWaitlistEntry,
  inviteWaitlistEntries,
  type WaitlistEntry,
  type WaitlistStats
} from '@/lib/waitlist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button } from '@/components/ui';
import {
  Users,
  Mail,
  Trash2,
  Send,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Hash,
} from 'lucide-react';
// Removed @tanstack/react-query dependency - using useState/useEffect instead

export default function WaitlistManagementPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [selectedEntries, setSelectedEntries] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [filterInvited, setFilterInvited] = useState<boolean | undefined>(undefined);
  const limit = 20;
  
  // State for waitlist data
  const [entriesData, setEntriesData] = useState<{ entries: WaitlistEntry[]; total: number; page: number; limit: number } | null>(null);
  const [stats, setStats] = useState<WaitlistStats | null>(null);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [isBatchInviting, setIsBatchInviting] = useState(false);

  // Initialize loading states based on auth status
  useEffect(() => {
    if (!authLoading) {
      if (!user?.is_platform_admin) {
        // User is not a platform admin - stop loading immediately
        setEntriesLoading(false);
        setStatsLoading(false);
      }
    }
  }, [authLoading, user]);

  // Redirect non-admins
  useEffect(() => {
    if (!authLoading && user && !user.is_platform_admin) {
      router.push('/dashboard');
    }
  }, [authLoading, user, router]);

  // Fetch waitlist entries
  const fetchEntries = useCallback(async () => {
    if (!user?.is_platform_admin) {
      setEntriesLoading(false);
      return;
    }
    try {
      setEntriesLoading(true);
      const data = await getWaitlistEntries({ page, limit, invited: filterInvited });
      setEntriesData(data);
    } catch (error: unknown) {
      // Silently handle 403 errors for non-admins (expected behavior)
      const err = error as { status?: number; statusCode?: number };
      if (err?.status === 403 || err?.statusCode === 403) {
        // User is not a platform admin - this is expected, don't log as error
        setEntriesData(null);
      } else {
        console.error('Error fetching waitlist entries:', error);
      }
    } finally {
      setEntriesLoading(false);
    }
  }, [user?.is_platform_admin, page, limit, filterInvited]);

  // Fetch waitlist stats
  const fetchStats = useCallback(async () => {
    if (!user?.is_platform_admin) {
      setStatsLoading(false);
      return;
    }
    try {
      setStatsLoading(true);
      const data = await getWaitlistStats();
      setStats(data);
    } catch (error: unknown) {
      // Silently handle 403 errors for non-admins (expected behavior)
      const err = error as { status?: number; statusCode?: number };
      if (err?.status === 403 || err?.statusCode === 403) {
        // User is not a platform admin - this is expected, don't log as error
        setStats(null);
      } else {
        console.error('Error fetching waitlist stats:', error);
      }
    } finally {
      setStatsLoading(false);
    }
  }, [user?.is_platform_admin]);

  useEffect(() => {
    // Only fetch if user is authenticated and is platform admin
    if (!authLoading && user?.is_platform_admin) {
      fetchEntries();
    } else if (!authLoading && user && !user.is_platform_admin) {
      // User is authenticated but not admin - stop loading
      setEntriesLoading(false);
    }
  }, [authLoading, user, page, filterInvited, fetchEntries]);

  useEffect(() => {
    // Only fetch if user is authenticated and is platform admin
    if (!authLoading && user?.is_platform_admin) {
      fetchStats();
    } else if (!authLoading && user && !user.is_platform_admin) {
      // User is authenticated but not admin - stop loading
      setStatsLoading(false);
    }
  }, [authLoading, user, fetchStats]);

  const refetchEntries = fetchEntries;
  const refetchStats = fetchStats;

  const handleSelectEntry = (id: string) => {
    setSelectedEntries(prev => 
      prev.includes(id) 
        ? prev.filter(e => e !== id)
        : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedEntries.length === entriesData?.entries.length) {
      setSelectedEntries([]);
    } else {
      setSelectedEntries(entriesData?.entries.map(e => e.id) || []);
    }
  };

  const handleRemove = async (id: string) => {
    if (confirm('Möchtest du diesen Eintrag wirklich entfernen?')) {
      try {
        setIsRemoving(true);
        await removeWaitlistEntry(id);
        setSelectedEntries([]);
        await fetchEntries();
        await fetchStats();
      } catch (error) {
        console.error('Error removing entry:', error);
        alert('Fehler beim Entfernen des Eintrags');
      } finally {
        setIsRemoving(false);
      }
    }
  };

  const handleInvite = async (id: string) => {
    if (confirm('Möchtest du diesen Eintrag als eingeladen markieren?')) {
      try {
        setIsInviting(true);
        await inviteWaitlistEntry(id);
        setSelectedEntries([]);
        await fetchEntries();
        await fetchStats();
      } catch (error) {
        console.error('Error inviting entry:', error);
        alert('Fehler beim Markieren des Eintrags');
      } finally {
        setIsInviting(false);
      }
    }
  };

  const handleBatchInvite = async () => {
    if (selectedEntries.length === 0) return;
    if (confirm(`Möchtest du ${selectedEntries.length} Einträge als eingeladen markieren?`)) {
      try {
        setIsBatchInviting(true);
        await inviteWaitlistEntries(selectedEntries);
        setSelectedEntries([]);
        await fetchEntries();
        await fetchStats();
      } catch (error) {
        console.error('Error batch inviting entries:', error);
        alert('Fehler beim Markieren der Einträge');
      } finally {
        setIsBatchInviting(false);
      }
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('de-DE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (authLoading || entriesLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user?.is_platform_admin) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Zugriff verweigert
            </CardTitle>
            <CardDescription>
              Du hast keine Berechtigung für den Platform Admin Bereich.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const totalPages = entriesData ? Math.ceil(entriesData.total / limit) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/platform-settings')}
            className="mb-2"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Zurück zu Platform Settings
          </Button>
          <h1 className="text-3xl font-bold">Wartelisten-Verwaltung</h1>
          <p className="text-muted-foreground mt-1">
            Verwalte Einträge auf der Warteliste
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            refetchEntries();
            refetchStats();
          }}
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Aktualisieren
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Gesamt</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground mt-1">Einträge insgesamt</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Eingeladen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.invited}</div>
              <p className="text-xs text-muted-foreground mt-1">Bereits eingeladen</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Ausstehend</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">{stats.pending}</div>
              <p className="text-xs text-muted-foreground mt-1">Warten auf Einladung</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Nächster Batch</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{stats.nextBatchSize}</div>
              <p className="text-xs text-muted-foreground mt-1">Kunden pro Batch</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters and Actions */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Wartelisten-Einträge</CardTitle>
              <CardDescription>
                {entriesData?.total || 0} Einträge insgesamt
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilterInvited(undefined)}
                className={filterInvited === undefined ? 'bg-primary/10' : ''}
              >
                Alle
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilterInvited(false)}
                className={filterInvited === false ? 'bg-primary/10' : ''}
              >
                Ausstehend
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilterInvited(true)}
                className={filterInvited === true ? 'bg-primary/10' : ''}
              >
                Eingeladen
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {selectedEntries.length > 0 && (
            <div className="mb-4 p-3 bg-primary/10 rounded-lg flex items-center justify-between">
              <span className="text-sm font-medium">
                {selectedEntries.length} Einträge ausgewählt
              </span>
              <Button
                size="sm"
                onClick={handleBatchInvite}
                disabled={isBatchInviting}
              >
                <Send className="w-4 h-4 mr-2" />
                Als eingeladen markieren
              </Button>
            </div>
          )}

          {entriesData && entriesData.entries.length > 0 ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center gap-2 p-2 border-b">
                  <input
                    type="checkbox"
                    checked={selectedEntries.length === entriesData.entries.length && entriesData.entries.length > 0}
                    onChange={handleSelectAll}
                    className="rounded"
                  />
                  <div className="flex-1 grid grid-cols-12 gap-4 text-sm font-medium text-muted-foreground">
                    <div className="col-span-1">#</div>
                    <div className="col-span-4">E-Mail</div>
                    <div className="col-span-2">Position</div>
                    <div className="col-span-2">Eingetragen</div>
                    <div className="col-span-2">Status</div>
                    <div className="col-span-1">Aktionen</div>
                  </div>
                </div>
                {entriesData.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-2 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEntries.includes(entry.id)}
                      onChange={() => handleSelectEntry(entry.id)}
                      className="rounded"
                    />
                    <div className="flex-1 grid grid-cols-12 gap-4 items-center text-sm">
                      <div className="col-span-1 font-mono text-muted-foreground">
                        {entry.position}
                      </div>
                      <div className="col-span-4 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">{entry.email}</span>
                      </div>
                      <div className="col-span-2 flex items-center gap-1">
                        <Hash className="w-4 h-4 text-muted-foreground" />
                        <span>#{entry.position}</span>
                      </div>
                      <div className="col-span-2 flex items-center gap-1 text-muted-foreground">
                        <Calendar className="w-4 h-4" />
                        <span>{formatDate(entry.createdAt)}</span>
                      </div>
                      <div className="col-span-2">
                        {entry.invitedAt ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-500/10 text-green-600">
                            <CheckCircle2 className="w-3 h-3" />
                            Eingeladen
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-amber-500/10 text-amber-600">
                            <Clock className="w-3 h-3" />
                            Ausstehend
                          </span>
                        )}
                      </div>
                      <div className="col-span-1 flex items-center gap-1">
                        {!entry.invitedAt && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleInvite(entry.id)}
                            disabled={isInviting}
                            className="h-8 w-8 p-0"
                            title="Als eingeladen markieren"
                          >
                            <Send className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemove(entry.id)}
                          disabled={isRemoving}
                          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                          title="Entfernen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Seite {page} von {totalPages}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      Zurück
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      Weiter
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Keine Einträge gefunden</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}



