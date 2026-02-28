'use client';

/**
 * Footer Component
 * Displays version information at the bottom of every page
 */

import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';

export function Footer() {
  const [version, setVersion] = useState<string>('v0.0.0');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/version')
      .then(res => res.json())
      .then(data => {
        setVersion(data.version || 'v0.0.0');
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load version:', err);
        setLoading(false);
      });
  }, []);

  return (
    <footer className="border-t border-border/40 bg-background/80 backdrop-blur-xl mt-auto">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <span className="font-mono font-medium">{loading ? 'v0.0.0' : version}</span>
          <span>made with</span>
          <Heart className="h-4 w-4 text-red-500 fill-red-500" />
          <span>by</span>
          <span className="font-semibold text-foreground">MOJO</span>
        </div>
      </div>
    </footer>
  );
}
