'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { MojoBackground } from '@/components/branding/MojoBackground'

export interface ShellProps {
  sidebar?: React.ReactNode
  topbar?: React.ReactNode
  children: React.ReactNode
  showBackground?: boolean
  noise?: boolean
  orbs?: boolean
  grid?: boolean
  sidebarCollapsed?: boolean
  className?: string
}

/**
 * Shell - Simple app layout with sidebar, topbar and main content
 * KISS: No complex dependencies, just a clean layout
 */
export function Shell({
  sidebar,
  topbar,
  children,
  showBackground = true,
  noise = true,
  orbs = true,
  grid = false,
  sidebarCollapsed = false,
  className,
}: ShellProps) {
  const content = (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      {sidebar && (
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-30 flex flex-col border-r bg-card/50 backdrop-blur-xl transition-all duration-300',
            sidebarCollapsed ? 'w-16' : 'w-64'
          )}
        >
          {sidebar}
        </aside>
      )}

      {/* Main area */}
      <div
        className={cn(
          'flex flex-1 flex-col transition-all duration-300',
          sidebar && (sidebarCollapsed ? 'ml-16' : 'ml-64')
        )}
      >
        {/* Topbar */}
        {topbar && (
          <header className="sticky top-0 z-20 flex h-14 items-center border-b bg-background/80 backdrop-blur-md">
            {topbar}
          </header>
        )}

        {/* Main content */}
        <main className={cn('flex-1', className)}>
          {children}
        </main>
      </div>
    </div>
  )

  if (showBackground) {
    return (
      <MojoBackground noise={noise} orbs={orbs} grid={grid}>
        {content}
      </MojoBackground>
    )
  }

  return content
}
