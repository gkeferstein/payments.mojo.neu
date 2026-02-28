'use client';

/**
 * Tenant Switcher Component - KISS Version
 * Simple dropdown for switching between tenants
 */

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { Check, ChevronDown, Building2 } from 'lucide-react';
import type { Tenant } from '@/types';

interface TenantSwitcherProps {
  currentTenant: Tenant;
  tenants: Tenant[];
  onTenantChange: (tenant: Tenant) => void | Promise<void>;
  className?: string;
}

export function TenantSwitcher({
  currentTenant,
  tenants,
  onTenantChange,
  className,
}: TenantSwitcherProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className={cn('gap-2', className)}>
          <Avatar className="h-5 w-5">
            {currentTenant.imageUrl && (
              <AvatarImage src={currentTenant.imageUrl} alt={currentTenant.name} />
            )}
            <AvatarFallback className="text-[10px]">
              {currentTenant.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="max-w-[120px] truncate font-medium">
            {currentTenant.name}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="start">
        <DropdownMenuLabel>Arbeitsbereich wählen</DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          {tenants.map((tenant) => (
            <DropdownMenuItem
              key={tenant.id}
              onClick={() => onTenantChange(tenant)}
              className={cn(
                'flex items-center gap-2',
                currentTenant.id === tenant.id && 'bg-accent'
              )}
            >
              <Avatar className="h-5 w-5">
                {tenant.imageUrl && (
                  <AvatarImage src={tenant.imageUrl} alt={tenant.name} />
                )}
                <AvatarFallback className="text-[10px]">
                  <Building2 className="h-3 w-3" />
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <span className="block truncate">{tenant.name}</span>
                {tenant.role && (
                  <span className="text-xs text-muted-foreground">
                    {tenant.role}
                  </span>
                )}
              </div>
              {currentTenant.id === tenant.id && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
