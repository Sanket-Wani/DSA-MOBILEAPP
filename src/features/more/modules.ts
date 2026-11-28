import {
  Building2,
  ChartLine,
  FileCheck2,
  FileSpreadsheet,
  Landmark,
  Settings,
  Users,
} from 'lucide-react-native';
import type { ComponentType } from 'react';

/**
 * The modules listed on the More tab (the web sidebar's items that do not have their own tab).
 * One place: a new module adds its entry here and its route under `src/app/(tabs)/more/`.
 */
export type MoreModule = {
  /** Route segment under /more. */
  route: string;
  title: string;
  description: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
};

export const MORE_MODULES: MoreModule[] = [
  {
    route: 'gst',
    title: 'GST report',
    description: 'Statutory GST outward supply and collection, by firm and month.',
    Icon: FileSpreadsheet,
  },
  {
    route: 'tds',
    title: 'TDS report',
    description: 'Statutory TDS deductions and recovery reconciliation, by firm and month.',
    Icon: Landmark,
  },
  {
    route: 'pnl',
    title: 'P&L',
    description: 'Profit and loss statement for a financial year, by month, quarter or year.',
    Icon: ChartLine,
  },
  {
    route: 'compliance',
    title: 'Compliance',
    description: 'Repository of TDS, GST and ITR filings with upload and verification status.',
    Icon: FileCheck2,
  },
  {
    route: 'banking',
    title: 'Banking',
    description: 'Bank accounts, statement upload, and transactions with ledger heads and remarks.',
    Icon: Building2,
  },
  {
    route: 'users',
    title: 'Users',
    description: 'Team logins: create, activate, deactivate and delete.',
    Icon: Users,
  },
  {
    route: 'settings',
    title: 'Settings',
    description: 'Bank accounts, and which modules are switched on.',
    Icon: Settings,
  },
];
