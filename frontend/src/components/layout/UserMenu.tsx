'use client';

/**
 * User Menu Component - KISS Version
 * Simple dropdown without deep design system dependencies
 */

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { 
  HelpCircle, 
  LogOut, 
  User,
  ChevronDown,
  Moon,
  Sun,
  Settings,
  ExternalLink,
} from 'lucide-react';
import type { MojoUser } from '@/types';

interface UserMenuProps {
  user: MojoUser;
  onLogout?: () => void;
  className?: string;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function UserMenu({ user, onLogout, className }: UserMenuProps) {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = resolvedTheme === 'dark';

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const handleHelpClick = () => {
    setOpen(false);
    router.push('/help');
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            'h-9 gap-2 rounded-full px-2 hover:bg-accent',
            className
          )}
        >
          <Avatar className="h-7 w-7">
            {user.imageUrl && (
              <AvatarImage src={user.imageUrl} alt={user.name} />
            )}
            <AvatarFallback className="bg-primary/10 text-primary text-xs">
              {getInitials(user.name)}
            </AvatarFallback>
          </Avatar>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {/* User Info */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              {user.imageUrl && (
                <AvatarImage src={user.imageUrl} alt={user.name} />
              )}
              <AvatarFallback className="bg-primary/10 text-primary">
                {getInitials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="text-sm font-medium">{user.name}</span>
              <span className="text-xs text-muted-foreground truncate max-w-[160px]">
                {user.email}
              </span>
            </div>
          </div>
        </div>
        
        <DropdownMenuSeparator />
        
        {/* Profile */}
        <DropdownMenuItem asChild>
          <Link href="/profile" className="flex items-center gap-3 cursor-pointer">
            <User className="h-4 w-4 text-muted-foreground" />
            <span>Profil</span>
          </Link>
        </DropdownMenuItem>
        
        {/* Account Management */}
        <DropdownMenuItem asChild>
          <a 
            href="https://auth.mojo-institut.de" 
            target="_blank" 
            rel="noopener noreferrer"
            className="flex items-center gap-3 cursor-pointer"
          >
            <Settings className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1">Konto verwalten</span>
            <ExternalLink className="h-3 w-3 text-muted-foreground" />
          </a>
        </DropdownMenuItem>
        
        <DropdownMenuSeparator />
        
        {/* Help */}
        <DropdownMenuItem onClick={handleHelpClick} className="flex items-center gap-3 cursor-pointer">
          <HelpCircle className="h-4 w-4 text-muted-foreground" />
          <span>Hilfe & Support</span>
        </DropdownMenuItem>
        
        {/* Dark Mode Toggle */}
        <DropdownMenuItem 
          onClick={toggleTheme}
          className="flex items-center gap-3 cursor-pointer"
        >
          {mounted && isDark ? (
            <Moon className="h-4 w-4 text-muted-foreground" />
          ) : (
            <Sun className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="flex-1">Dark Mode</span>
          <Switch
            checked={mounted && isDark}
            onCheckedChange={toggleTheme}
            className="scale-75"
          />
        </DropdownMenuItem>
        
        <DropdownMenuSeparator />
        
        {/* Logout */}
        <DropdownMenuItem 
          onClick={onLogout}
          className="flex items-center gap-3 cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          <span>Abmelden</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
