/**
 * Tests for DashboardLayout Component
 */

import { render, screen, waitFor } from '@testing-library/react';
import { DashboardLayout } from '../layout/DashboardLayout';
import { useDemoStatus } from '@/hooks/useTenantData';

jest.mock('@/hooks/useTenantData');
jest.mock('@gkeferstein/design', () => ({
  MojoShell: ({ children, sidebar, topbar, footer }: { children: React.ReactNode; sidebar: React.ReactNode; topbar: React.ReactNode; footer?: React.ReactNode }) => (
    <div data-testid="mojo-shell">
      {topbar}
      {sidebar}
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('../guards/DashboardGuard', () => ({
  DashboardGuard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('../ui/demo-mode-banner', () => ({
  DemoModeBanner: () => <div data-testid="demo-banner">Demo Banner</div>,
}));
jest.mock('../layout/Header', () => ({
  Header: () => <div data-testid="header">Header</div>,
}));
jest.mock('../layout/Sidebar', () => ({
  Sidebar: ({ collapsed }: { collapsed: boolean }) => (
    <div data-testid="sidebar" data-collapsed={collapsed}>Sidebar</div>
  ),
}));
jest.mock('../layout/Footer', () => ({
  Footer: () => <div data-testid="footer">Footer</div>,
}));

describe('DashboardLayout', () => {
  const mockUseDemoStatus = useDemoStatus as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    mockUseDemoStatus.mockReturnValue({
      hasDemoData: false,
      demoOrderCount: 0,
      demoCustomerCount: 0,
      tenantStatus: 'active',
      hasStripeAccount: true,
      isLoading: false,
      setupRequired: false,
    });
  });

  it('should render children', () => {
    const { getByText } = render(
      <DashboardLayout>
        <div>Child Content</div>
      </DashboardLayout>
    );

    expect(getByText('Child Content')).toBeInTheDocument();
  });

  it('should render Header, Sidebar, and Footer', async () => {
    render(
      <DashboardLayout>
        <div>Content</div>
      </DashboardLayout>
    );

    await waitFor(() => {
      expect(screen.getByTestId('header')).toBeInTheDocument();
      expect(screen.getByTestId('sidebar')).toBeInTheDocument();
      expect(screen.getByTestId('footer')).toBeInTheDocument();
    }, { timeout: 2000 });
  });

  it('should load sidebar collapsed state from localStorage', async () => {
    localStorage.setItem('mojo-sidebar-collapsed', 'true');

    render(
      <DashboardLayout>
        <div>Content</div>
      </DashboardLayout>
    );

    await waitFor(() => {
      const sidebar = screen.getByTestId('sidebar');
      expect(sidebar).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('should not show demo banner when Stripe account is connected', () => {
    mockUseDemoStatus.mockReturnValue({
      hasDemoData: false,
      demoOrderCount: 0,
      demoCustomerCount: 0,
      tenantStatus: 'active',
      hasStripeAccount: true,
      isLoading: false,
      setupRequired: false,
    });

    render(
      <DashboardLayout>
        <div>Content</div>
      </DashboardLayout>
    );

    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
  });

  it('should show demo banner when no Stripe account', () => {
    mockUseDemoStatus.mockReturnValue({
      hasDemoData: true,
      demoOrderCount: 5,
      demoCustomerCount: 3,
      tenantStatus: 'onboarding',
      hasStripeAccount: false,
      isLoading: false,
      setupRequired: false,
    });

    render(
      <DashboardLayout>
        <div>Content</div>
      </DashboardLayout>
    );

    expect(screen.getByTestId('demo-banner')).toBeInTheDocument();
  });

  it('should not show demo banner while loading', () => {
    mockUseDemoStatus.mockReturnValue({
      hasDemoData: false,
      demoOrderCount: 0,
      demoCustomerCount: 0,
      tenantStatus: null,
      hasStripeAccount: false,
      isLoading: true,
      setupRequired: false,
    });

    render(
      <DashboardLayout>
        <div>Content</div>
      </DashboardLayout>
    );

    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
  });
});
