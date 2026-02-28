'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

export interface MojoBackgroundProps {
  noise?: boolean
  orbs?: boolean
  grid?: boolean
  gridVariant?: 'lines' | 'dots'
  className?: string
  children?: React.ReactNode
}

/**
 * MojoBackground - Renders the signature MOJO visual effects
 * 
 * KISS: Simple gradient background with optional effects
 */
export function MojoBackground({
  noise = true,
  orbs = true,
  grid = false,
  gridVariant = 'lines',
  className,
  children,
}: MojoBackgroundProps) {
  return (
    <div className={cn('relative min-h-screen bg-background', className)}>
      {/* Noise texture overlay */}
      {noise && (
        <div 
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.015]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
          }}
        />
      )}

      {/* Grid Background */}
      {grid && (
        <div
          className={cn(
            'pointer-events-none fixed inset-0 z-0',
            gridVariant === 'dots' 
              ? 'bg-[radial-gradient(circle,_rgba(102,221,153,0.1)_1px,_transparent_1px)] bg-[size:24px_24px]'
              : 'bg-[linear-gradient(rgba(102,221,153,0.05)_1px,_transparent_1px),_linear-gradient(90deg,_rgba(102,221,153,0.05)_1px,_transparent_1px)] bg-[size:24px_24px]'
          )}
        />
      )}

      {/* Gradient Orbs */}
      {orbs && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div 
            className="absolute -left-[10%] top-[20%] h-[400px] w-[400px] rounded-full opacity-20 blur-[100px]"
            style={{ background: 'radial-gradient(circle, #66dd99 0%, transparent 70%)' }}
          />
          <div 
            className="absolute -right-[5%] top-[60%] h-[300px] w-[300px] rounded-full opacity-15 blur-[80px]"
            style={{ background: 'radial-gradient(circle, #8b5cf6 0%, transparent 70%)' }}
          />
          <div 
            className="absolute left-[30%] top-[10%] h-[250px] w-[250px] rounded-full opacity-10 blur-[60px]"
            style={{ background: 'radial-gradient(circle, #22d3ee 0%, transparent 70%)' }}
          />
        </div>
      )}

      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  )
}
