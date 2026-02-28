'use client';

/**
 * Tour Button Component
 * 
 * Wiederverwendbarer Button um Feature-Tours zu starten
 */

import { useTourButton } from '@/hooks/useTour';
import { Button } from './button';
import { Compass, RefreshCw } from 'lucide-react';

interface TourButtonProps {
  tourId: string;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
  className?: string;
}

export function TourButton({ 
  tourId, 
  variant = 'outline',
  size = 'sm',
  className = ''
}: TourButtonProps) {
  const { onClick, disabled, label } = useTourButton(tourId);
  const isReplay = label.includes('nochmal');
  
  return (
    <Button
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={disabled}
      className={`border-primary/50 text-primary hover:bg-primary/10 hover:border-primary transition-all duration-200 ${className}`}
    >
      {isReplay ? (
        <RefreshCw className="w-4 h-4 mr-2" />
      ) : (
        <Compass className="w-4 h-4 mr-2" />
      )}
      {label}
    </Button>
  );
}
