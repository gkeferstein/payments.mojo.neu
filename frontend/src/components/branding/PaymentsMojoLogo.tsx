'use client';

import { CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * PaymentsMojoLogo - Simple branding for payments.mojo
 * KISS: No deep design system dependencies
 */
export interface PaymentsMojoLogoProps {
  productName?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showProductName?: boolean;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
  variant?: 'light' | 'dark';
}

const sizeConfig = {
  sm: { iconBox: 'w-5 h-5', icon: 'w-3 h-3', brandText: 'text-xs', gap: 'gap-1.5' },
  md: { iconBox: 'w-6 h-6', icon: 'w-4 h-4', brandText: 'text-sm', gap: 'gap-2' },
  lg: { iconBox: 'w-8 h-8', icon: 'w-5 h-5', brandText: 'text-base', gap: 'gap-2.5' },
  xl: { iconBox: 'w-10 h-10', icon: 'w-6 h-6', brandText: 'text-lg', gap: 'gap-3' },
};

export function PaymentsMojoLogo({
  productName,
  size = 'md',
  showProductName = true,
  className,
  orientation = 'horizontal',
  variant = 'dark',
}: PaymentsMojoLogoProps) {
  const currentSize = sizeConfig[size];
  const textColor = variant === 'light' ? 'text-white' : 'text-foreground';

  return (
    <div className={cn(
      'flex items-center',
      currentSize.gap,
      orientation === 'vertical' && 'flex-col',
      className
    )}>
      <div 
        className={cn(
          currentSize.iconBox, 
          'rounded bg-[#66dd99] flex items-center justify-center shrink-0'
        )}
      >
        <CreditCard className={cn(currentSize.icon, 'text-black')} />
      </div>
      <div className="flex flex-col">
        <span className={cn(
          currentSize.brandText, 
          'font-bold tracking-widest uppercase', 
          textColor, 
          'opacity-80'
        )}>
          payments.mojo
        </span>
        {productName && showProductName && (
          <span className={cn('font-bold tracking-tight', textColor, 'mt-1')}>
            {productName}
          </span>
        )}
      </div>
    </div>
  );
}
