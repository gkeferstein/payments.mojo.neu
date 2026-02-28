'use client';

/**
 * Team Page
 * Organization and team management
 * 
 * Features:
 * - Create organization (inline form)
 * - View organization details from TenantContext
 * - Basic tenant information display
 */

import { useState } from 'react';
import { 
  Card, CardContent, CardHeader, CardTitle, CardDescription,
  Badge, Button, Input, Label,
} from '@/components/ui';
import { useTenant } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AppContext';
import { useClerk } from '@clerk/nextjs';
import { 
  Building2, Users, Crown, Shield, User as UserIcon,
  Info, ArrowRight, Plus, Loader2, CheckCircle2, AlertCircle
} from 'lucide-react';

export default function TeamPage() {
  const { activeTenant, tenants, isLoading, switchToTenant } = useTenant();
  const { user } = useAuth();
  const clerk = useClerk();
  
  // Form state for creating organization
  const [businessName, setBusinessName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  
  // Check if user has any organizations (not just personal tenants)
  const organizations = tenants.filter(t => t.type === 'organization');
  const hasAnyOrganization = organizations.length > 0;
  const hasActiveOrganization = activeTenant?.type === 'organization';
  const isOwner = activeTenant?.role === 'owner';
  const isAdmin = activeTenant?.role === 'admin' || activeTenant?.role === 'owner';
  
  // Handle organization creation
  const handleCreateOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!businessName.trim() || businessName.length < 2) {
      setCreateError('Bitte gib einen gültigen Business-Namen ein (min. 2 Zeichen)');
      return;
    }
    
    setIsCreating(true);
    setCreateError(null);
    
    try {
      if (!clerk.user) {
        setCreateError('Nicht angemeldet. Bitte melde dich erneut an.');
        return;
      }
      
      // Create organization directly via Clerk
      const organization = await clerk.createOrganization({
        name: businessName.trim(),
      });
      
      if (!organization) {
        setCreateError('Fehler beim Erstellen der Organisation');
        return;
      }
      
      // Success!
      setCreateSuccess(true);
      
      // Redirect to dashboard (full reload to refresh all contexts)
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1500);
      
    } catch (err) {
      console.error('Create organization error:', err);
      setCreateError('Verbindungsfehler. Bitte versuche es erneut.');
    } finally {
      setIsCreating(false);
    }
  };
  
  // Loading state
  if (isLoading) {
    return (
      <div className="flex flex-col space-y-6">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold mojo-text-gradient">Team</h1>
          <p className="text-muted-foreground">Laden...</p>
        </div>
        <Card className="mojo-glass-card">
          <CardContent className="p-8 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // No active organization - show existing orgs OR create form
  if (!hasActiveOrganization) {
    // User has existing organizations - show them with option to create new
    if (hasAnyOrganization && !showCreateForm) {
      return (
        <div className="flex flex-col space-y-6">
          <div className="flex flex-col space-y-2">
            <h1 className="text-4xl font-bold mojo-text-gradient">Business auswählen</h1>
            <p className="text-muted-foreground">
              Wähle ein Business aus oder erstelle ein neues
            </p>
          </div>
          
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Deine Businesses
              </CardTitle>
              <CardDescription>
                Du hast Zugriff auf {organizations.length} Business{organizations.length !== 1 ? 'es' : ''}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {organizations.map((org) => (
                <button
                  key={org.id}
                  onClick={() => switchToTenant(org.id)}
                  className="w-full flex items-center justify-between p-4 rounded-lg border bg-muted/30 border-border/50 hover:bg-primary/10 hover:border-primary/30 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium">{org.name}</div>
                      <div className="text-xs text-muted-foreground">{org.slug}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {org.role === 'owner' && (
                      <Badge variant="outline" className="border-amber-500/30 text-amber-500">
                        <Crown className="w-3 h-3 mr-1" />
                        Owner
                      </Badge>
                    )}
                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                </button>
              ))}
              
              {/* Button to create new */}
              <button
                onClick={() => setShowCreateForm(true)}
                className="w-full flex items-center justify-center gap-2 p-4 rounded-lg border border-dashed border-border/50 hover:bg-primary/5 hover:border-primary/30 transition-colors text-muted-foreground hover:text-foreground"
              >
                <Plus className="w-4 h-4" />
                Neues Business erstellen
              </button>
            </CardContent>
          </Card>
        </div>
      );
    }
    
    // No organizations OR user clicked "create new" - show create form
    return (
      <div className="flex flex-col space-y-6">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold mojo-text-gradient">
            {hasAnyOrganization ? 'Neues Business erstellen' : 'Business einrichten'}
          </h1>
          <p className="text-muted-foreground">
            {hasAnyOrganization 
              ? 'Erstelle ein weiteres Business'
              : 'Erstelle dein Business, um Zahlungen zu empfangen'}
          </p>
        </div>
        
        <Card className="mojo-glass-card max-w-xl">
          <CardContent className="p-8">
            {createSuccess ? (
              <div className="text-center py-4">
                <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-8 h-8 text-green-500" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Business erstellt!</h3>
                <p className="text-muted-foreground">
                  Du wirst weitergeleitet...
                </p>
              </div>
            ) : (
              <form onSubmit={handleCreateOrganization} className="space-y-6">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Building2 className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">
                    {hasAnyOrganization ? 'Weiteres Business' : 'Dein erstes Business'}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    Gib deinem Business einen Namen. Du kannst ihn später ändern.
                  </p>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="businessName">Business-Name</Label>
                  <Input
                    id="businessName"
                    type="text"
                    placeholder="z.B. Mein Unternehmen"
                    value={businessName}
                    onChange={(e) => {
                      setBusinessName(e.target.value);
                      setCreateError(null);
                    }}
                    disabled={isCreating}
                    className="h-12"
                    autoFocus
                  />
                </div>
                
                {createError && (
                  <div className="flex items-center gap-2 text-sm text-red-500 bg-red-500/10 p-3 rounded-lg">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {createError}
                  </div>
                )}
                
                <Button 
                  type="submit" 
                  className="w-full h-12"
                  disabled={isCreating || !businessName.trim()}
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Wird erstellt...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 mr-2" />
                      Business erstellen
                    </>
                  )}
                </Button>
                
                {hasAnyOrganization && (
                  <Button 
                    type="button"
                    variant="ghost"
                    className="w-full"
                    onClick={() => setShowCreateForm(false)}
                  >
                    ← Zurück zur Auswahl
                  </Button>
                )}
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // Has organization - show info and migration notice
  return (
    <div className="flex flex-col space-y-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-4xl font-bold mojo-text-gradient">Team</h1>
        <p className="text-muted-foreground">
          Verwalte dein Team und Zugriffsrechte
        </p>
      </div>
      
      {/* Organization Info */}
      <Card className="mojo-glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Building2 className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle>{activeTenant?.name}</CardTitle>
                <CardDescription>
                  {activeTenant?.slug}
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isOwner && (
                <Badge variant="outline" className="border-amber-500/30 text-amber-500">
                  <Crown className="w-3 h-3 mr-1" />
                  Owner
                </Badge>
              )}
              {isAdmin && !isOwner && (
                <Badge variant="outline" className="border-blue-500/30 text-blue-500">
                  <Shield className="w-3 h-3 mr-1" />
                  Admin
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>
      
      {/* Current User Info */}
      <Card className="mojo-glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="w-5 h-5" />
            Dein Account
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            {user?.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.image_url}
                alt={user.name}
                className="w-12 h-12 rounded-full object-cover"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <UserIcon className="w-6 h-6 text-primary" />
              </div>
            )}
            <div>
              <div className="font-medium">{user?.name}</div>
              <div className="text-sm text-muted-foreground">{user?.email}</div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Your Tenants */}
      {tenants.length > 1 && (
        <Card className="mojo-glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Deine Businesses
            </CardTitle>
            <CardDescription>
              Du hast Zugriff auf {tenants.length} Businesses
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {tenants.map((tenant) => (
              <div
                key={tenant.id}
                className={`flex items-center justify-between p-3 rounded-lg border ${
                  tenant.id === activeTenant?.id 
                    ? 'bg-primary/10 border-primary/30' 
                    : 'bg-muted/30 border-border/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    tenant.type === 'platform' ? 'bg-blue-500/10' : 'bg-primary/10'
                  }`}>
                    {tenant.type === 'platform' ? (
                      <UserIcon className="w-5 h-5 text-blue-500" />
                    ) : (
                      <Building2 className="w-5 h-5 text-primary" />
                    )}
                  </div>
                  <div>
                    <div className="font-medium">{tenant.name}</div>
                    <div className="text-xs text-muted-foreground">{tenant.slug}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {tenant.role === 'owner' && (
                    <Badge variant="outline" className="border-amber-500/30 text-amber-500">
                      <Crown className="w-3 h-3 mr-1" />
                      Owner
                    </Badge>
                  )}
                  {tenant.role === 'admin' && (
                    <Badge variant="outline" className="border-blue-500/30 text-blue-500">
                      Admin
                    </Badge>
                  )}
                  {tenant.role === 'member' && (
                    <Badge variant="outline">Mitglied</Badge>
                  )}
                  {tenant.id === activeTenant?.id && (
                    <Badge variant="default" className="bg-primary">Aktiv</Badge>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      
      {/* Migration Notice */}
      <Card className="mojo-glass-subtle border-blue-500/20">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
              <Info className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <h3 className="font-medium mb-1">Team-Verwaltung</h3>
              <p className="text-sm text-muted-foreground">
                Die Funktionen zum Einladen von Team-Mitgliedern und zur Rollenverwaltung 
                werden in einem zukünftigen Update verfügbar sein. Aktuell kannst du 
                Team-Mitglieder über auth.mojo verwalten.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
