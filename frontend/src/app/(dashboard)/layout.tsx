import type { ReactNode } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

// KISS: DashboardLayout rendern - Provider werden vom RootLayout geladen

export default function Layout({
  children,
}: {
  children: ReactNode;
}) {
  return <DashboardLayout>{children}</DashboardLayout>;
}

