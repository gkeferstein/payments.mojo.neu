'use client'

import * as React from 'react'
import { Input } from './input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'
import { cn } from '@/lib/utils'
import { Search } from 'lucide-react'

export interface FilterOption {
  value: string
  label: string
}

export interface FilterBarProps {
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  filters?: {
    id?: string
    key?: string
    label: string
    options: FilterOption[]
    value?: string
    onChange?: (value: string) => void
  }[]
  className?: string
  showChips?: boolean
}

/**
 * FilterBar - Simple filter bar with search and filter dropdowns
 * KISS: No deep design system dependencies
 */
export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Suchen...',
  filters,
  className,
}: FilterBarProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-4', className)}>
      {onSearchChange && (
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="pl-9"
          />
        </div>
      )}
      {filters?.map((filter) => (
        <Select
          key={filter.id || filter.key}
          value={filter.value}
          onValueChange={filter.onChange}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={filter.label} />
          </SelectTrigger>
          <SelectContent>
            {filter.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
    </div>
  )
}
