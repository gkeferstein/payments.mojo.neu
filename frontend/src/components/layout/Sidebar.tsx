'use client';

/**
 * Sidebar Component - KISS Version
 * Simple sidebar without deep design system dependencies
 */

import { usePathname, useRouter } from 'next/navigation';
import { useAuth, useTenant } from '@/contexts/AppContext';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  LayoutDashboard,
  ShoppingCart,
  CreditCard,
  Users,
  UserCircle,
  Radio,
  Wallet,
  FileText,
  BarChart3,
  Receipt,
  Map,
  Settings2,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Clock,
  BookOpen,
  Smartphone,
} from 'lucide-react';
import { isFeatureEnabled } from '@/lib/features';

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  href: string;
}

interface NavSection {
  id: string;
  title?: string;
  items: NavItem[];
  defaultCollapsed?: boolean;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const { user } = useAuth();
  const { isPlatformView } = useTenant();
  const pathname = usePathname();
  const router = useRouter();
  const sidebarRef = useRef<HTMLDivElement>(null);

  const isPlatformAdmin = user?.is_platform_admin === true;
  const showAdminSection = isPlatformAdmin && isPlatformView;

  // Intercept navigation clicks for smooth transitions
  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar) return;

    const handleClick = async (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const link = target.closest('a[href]');
      if (!link) return;

      const href = link.getAttribute('href');
      if (!href) return;

      if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//')) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      router.push(href);
    };

    sidebar.addEventListener('click', handleClick, true);
    return () => {
      sidebar.removeEventListener('click', handleClick, true);
    };
  }, [router]);

  // Build navigation sections (feature-flag controlled)
  const tagesgeschaeftItems: NavItem[] = [
    { id: 'payments', label: 'Zahlungen', icon: <Smartphone className="h-5 w-5" />, href: '/payments' },
    ...(isFeatureEnabled('orders') ? [{ id: 'orders', label: 'Buchungen', icon: <ShoppingCart className="h-5 w-5" />, href: '/orders' }] : []),
    { id: 'invoices', label: 'Rechnungen', icon: <FileText className="h-5 w-5" />, href: '/invoices' },
    { id: 'customers', label: 'Kunden', icon: <UserCircle className="h-5 w-5" />, href: '/customers' },
  ];

  const monatsabrechnungItems: NavItem[] = [
    ...(isFeatureEnabled('stats') ? [{ id: 'stats', label: 'Einnahmen', icon: <BarChart3 className="h-5 w-5" />, href: '/stats' }] : []),
    { id: 'statements', label: 'Abrechnungen', icon: <Receipt className="h-5 w-5" />, href: '/statements' },
  ];

  const settingsItems: NavItem[] = [
    ...(isFeatureEnabled('channels') ? [{ id: 'settings-channels', label: 'Zahlungswege', icon: <Radio className="h-5 w-5" />, href: '/settings/channels' }] : []),
    ...(isFeatureEnabled('paymentProviders') ? [{ id: 'settings-providers', label: 'Zahlungsanbieter', icon: <Wallet className="h-5 w-5" />, href: '/settings/payment-providers' }] : []),
    ...(isFeatureEnabled('helpCenter') ? [{ id: 'help', label: 'Hilfe', icon: <HelpCircle className="h-5 w-5" />, href: '/help' }] : []),
  ];

  const baseSections: NavSection[] = [
    {
      id: 'dashboard',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-5 w-5" />, href: '/dashboard' },
      ],
    },
    {
      id: 'tagesgeschaeft',
      title: 'Tagesgeschäft',
      items: tagesgeschaeftItems,
    },
    {
      id: 'monatsabrechnung',
      title: 'Monatsabrechnung',
      defaultCollapsed: true,
      items: monatsabrechnungItems,
    },
    // Only show settings section if it has any items
    ...(settingsItems.length > 0 ? [{
      id: 'settings',
      title: 'Einstellungen',
      defaultCollapsed: true,
      items: settingsItems,
    }] : []),
  ];

  const adminSection: NavSection | null = showAdminSection ? {
    id: 'admin',
    title: 'Administration',
    items: [
      { id: 'tenants', label: 'Mandanten', icon: <Users className="h-5 w-5" />, href: '/tenants' },
      { id: 'waitlist', label: 'Warteliste', icon: <Clock className="h-5 w-5" />, href: '/platform-settings/waitlist' },
      { id: 'platform-settings', label: 'Plattform-Einstellungen', icon: <Settings2 className="h-5 w-5" />, href: '/platform-settings' },
      { id: 'api-docs', label: 'API Dokumentation', icon: <BookOpen className="h-5 w-5" />, href: '/api-docs' },
      { id: 'roadmap', label: 'Roadmap', icon: <Map className="h-5 w-5" />, href: '/roadmap' },
      { id: 'changelog', label: 'Changelog', icon: <Sparkles className="h-5 w-5" />, href: '/changelog' },
    ],
  } : null;

  const sections: NavSection[] = adminSection
    ? [...baseSections, adminSection]
    : baseSections;

  return (
    <div ref={sidebarRef} className="h-full overflow-y-auto flex flex-col">
      <TooltipProvider delayDuration={0}>
        {/* Logo */}
        <div className="flex h-14 items-center border-b px-4">
          {collapsed ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#66dd99]">
              <CreditCard className="h-5 w-5 text-black" />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#66dd99]">
                <CreditCard className="h-5 w-5 text-black" />
              </div>
              <span className="text-sm font-bold tracking-widest uppercase opacity-80">payments.mojo</span>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-2">
          {sections.map((section, index) => (
            <SidebarSection
              key={section.id}
              section={section}
              collapsed={collapsed}
              pathname={pathname}
              showSeparator={index > 0}
            />
          ))}
        </nav>

        {/* Collapse Toggle */}
        <div className="border-t p-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="w-full"
            aria-label={collapsed ? 'Sidebar ausklappen' : 'Sidebar einklappen'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>
      </TooltipProvider>
    </div>
  );
}

interface SidebarSectionProps {
  section: NavSection;
  collapsed: boolean;
  pathname: string;
  showSeparator: boolean;
}

function SidebarSection({ section, collapsed, pathname, showSeparator }: SidebarSectionProps) {
  const isCollapsible = section.defaultCollapsed !== undefined && section.title;
  const [isSectionCollapsed, setIsSectionCollapsed] = useState(section.defaultCollapsed ?? false);
  const showItems = collapsed || !isSectionCollapsed;

  return (
    <div>
      {showSeparator && <Separator className="my-2" />}
      {section.title && !collapsed && (
        isCollapsible ? (
          <button
            type="button"
            onClick={() => setIsSectionCollapsed(!isSectionCollapsed)}
            className="flex items-center justify-between w-full mb-2 px-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>{section.title}</span>
            <ChevronDown 
              className={cn(
                "h-3 w-3 transition-transform duration-200",
                isSectionCollapsed && "-rotate-90"
              )} 
            />
          </button>
        ) : (
          <p className="mb-2 px-2 text-xs font-medium text-muted-foreground">
            {section.title}
          </p>
        )
      )}
      {showItems && (
        <div className="space-y-1">
          {section.items.map((item) => (
            <SidebarNavItem
              key={item.id}
              item={item}
              collapsed={collapsed}
              active={pathname === item.href || pathname?.startsWith(`${item.href}/`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface SidebarNavItemProps {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
}

function SidebarNavItem({ item, collapsed, active }: SidebarNavItemProps) {
  const buttonContent = (
    <Button
      variant={active ? 'secondary' : 'ghost'}
      className={cn(
        'w-full justify-start gap-3',
        collapsed && 'justify-center px-2',
        active && 'bg-primary/10 text-primary hover:bg-primary/15'
      )}
      asChild
    >
      <a
        href={item.href}
        className={cn(
          'flex items-center gap-3 w-full',
          collapsed && 'justify-center'
        )}
      >
        {item.icon}
        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      </a>
    </Button>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{buttonContent}</TooltipTrigger>
        <TooltipContent side="right" className="flex items-center gap-2">
          {item.label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return buttonContent;
}
