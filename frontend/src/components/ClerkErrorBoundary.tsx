'use client';

/**
 * Clerk Error Boundary
 * 
 * Fängt ChunkLoadErrors von Clerk ab und bietet Retry-Option
 */

import { Component, ReactNode } from 'react';
import { Button } from './ui/button';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  retryCount: number;
}

export class ClerkErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      retryCount: 0,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    // Prüfe ob es ein ChunkLoadError ist
    const isChunkError = 
      error.name === 'ChunkLoadError' ||
      error.message?.includes('Loading chunk') ||
      error.message?.includes('ERR_NETWORK_CHANGED');
    
    if (isChunkError) {
      return {
        hasError: true,
        error,
        retryCount: 0,
      };
    }
    
    // Andere Fehler weiterwerfen
    return {
      hasError: false,
      error: null,
      retryCount: 0,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Clerk Error Boundary caught:', error, errorInfo);
    
    // Nur ChunkLoadErrors behandeln
    const isChunkError = 
      error.name === 'ChunkLoadError' ||
      error.message?.includes('Loading chunk') ||
      error.message?.includes('ERR_NETWORK_CHANGED');
    
    if (isChunkError) {
      this.setState({
        hasError: true,
        error,
      });
    }
  }

  handleRetry = () => {
    // Hard reload um alle Chunks neu zu laden
    if (this.state.retryCount < 3) {
      this.setState(prev => ({ retryCount: prev.retryCount + 1 }));
      window.location.reload();
    } else {
      // Nach 3 Versuchen: Clear Cache und reload
      if ('caches' in window) {
        caches.keys().then(names => {
          names.forEach(name => caches.delete(name));
        });
      }
      window.location.href = window.location.href;
    }
  };

  handleDirectSignIn = () => {
    // Direkt zur Sign-In Seite navigieren (ohne Clerk Component)
    window.location.href = '/sign-in';
  };

  render() {
    if (this.state.hasError && this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-background">
          <Card className="max-w-md w-full">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <CardTitle>Verbindungsproblem</CardTitle>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Beim Laden der Anmeldung ist ein Fehler aufgetreten. 
                Dies passiert manchmal bei Netzwerkproblemen.
              </p>
              
              <div className="flex flex-col gap-2">
                <Button
                  onClick={this.handleRetry}
                  className="w-full"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Erneut versuchen
                </Button>
                
                <Button
                  variant="outline"
                  onClick={this.handleDirectSignIn}
                  className="w-full"
                >
                  Zur Anmeldeseite
                </Button>
              </div>
              
              {this.state.retryCount > 0 && (
                <p className="text-xs text-muted-foreground text-center">
                  Versuch {this.state.retryCount} von 3
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
