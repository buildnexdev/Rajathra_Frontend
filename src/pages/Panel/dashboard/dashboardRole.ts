/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Dashboard persona presets + ACL intersection helpers
 * Edit Date: 2026-12-18
 */
import type { User, UserRight } from '../../../redux/auth/auth.types';
import { hasRight, isCompanyAdminUser, isSuperAdminUser } from '../../../utils/access';

export type DashPersona =
  | 'owner_admin'
  | 'store_manager'
  | 'inventory'
  | 'order_manager'
  | 'sales'
  | 'viewer';

export type DashKpiId =
  | 'stocks'
  | 'product'
  | 'branch'
  | 'customer'
  | 'sale'
  | 'order'
  | 'pos_bill'
  | 'cash_bank'
  | 'low_stock'
  | 'out_of_stock';

export type DashChartId = 'sale_analysis' | 'pos_vs_online' | 'best_product' | 'revenue';

type DashUser = Pick<
  User,
  'role' | 'roleCode' | 'roleName' | 'roleLevel' | 'isAdmin' | 'isSuperAdmin'
>;

const KPI_MODULE: Record<DashKpiId, string | string[]> = {
  stocks: 'product',
  product: 'catalog',
  branch: 'branch',
  customer: 'customer',
  sale: ['report', 'order'],
  order: 'order',
  pos_bill: 'billing',
  cash_bank: 'finance',
  low_stock: 'product',
  out_of_stock: 'product',
};

const CHART_MODULE: Record<DashChartId, string | string[]> = {
  sale_analysis: ['report', 'order'],
  pos_vs_online: 'billing',
  best_product: ['catalog', 'report'],
  revenue: ['report', 'order', 'finance'],
};

const PRESETS: Record<DashPersona, { kpis: DashKpiId[]; charts: DashChartId[] }> = {
  owner_admin: {
    kpis: ['stocks', 'product', 'branch', 'customer', 'sale', 'order', 'pos_bill', 'cash_bank'],
    charts: ['sale_analysis', 'pos_vs_online', 'best_product', 'revenue'],
  },
  store_manager: {
    kpis: ['stocks', 'product', 'branch', 'customer', 'sale', 'order', 'pos_bill', 'cash_bank'],
    charts: ['sale_analysis', 'pos_vs_online', 'best_product', 'revenue'],
  },
  inventory: {
    kpis: ['stocks', 'product', 'branch', 'low_stock', 'out_of_stock'],
    charts: ['best_product'],
  },
  order_manager: {
    kpis: ['order', 'sale', 'pos_bill', 'customer'],
    charts: ['sale_analysis', 'pos_vs_online'],
  },
  sales: {
    kpis: ['customer', 'sale', 'order', 'pos_bill'],
    charts: ['sale_analysis', 'best_product'],
  },
  viewer: {
    kpis: ['sale', 'order', 'stocks', 'customer'],
    charts: ['revenue'],
  },
};

function flagOn(v: unknown) {
  return v === true || v === 1 || v === '1';
}

export function resolveDashPersona(user?: DashUser | null): DashPersona {
  if (!user) return 'viewer';

  if (isSuperAdminUser(user) || isCompanyAdminUser(user) || user.role === 'admin') {
    return 'owner_admin';
  }

  const code = String(user.roleCode || '').toLowerCase();
  const level = Number(user.roleLevel);
  const hasLevel = Number.isFinite(level);

  if (code.includes('owner') || code.includes('admin') || (hasLevel && level <= 2)) {
    return 'owner_admin';
  }
  if (code.includes('store_manager') || code.includes('store') || (hasLevel && level === 3)) {
    return 'store_manager';
  }
  if (code.includes('inventory') || (hasLevel && level === 4)) {
    return 'inventory';
  }
  if (code.includes('order') || (hasLevel && level === 5)) {
    return 'order_manager';
  }
  if (code.includes('sales') || code.includes('executive') || (hasLevel && level === 6)) {
    return 'sales';
  }
  if (flagOn(user.isAdmin)) return 'owner_admin';
  return 'viewer';
}

export function roleDisplayName(user?: DashUser | null): string {
  if (!user) return 'Staff';
  if (user.roleName) return String(user.roleName);
  if (isSuperAdminUser(user)) return 'Super Admin';
  if (isCompanyAdminUser(user) || user.role === 'admin') return 'Admin';
  const code = String(user.roleCode || '').trim();
  if (code) {
    return code
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return user.role === 'admin' ? 'Admin' : 'Staff';
}

function canViewModule(
  rights: UserRight[],
  user: User | null | undefined,
  moduleKey: string | string[]
) {
  const keys = Array.isArray(moduleKey) ? moduleKey : [moduleKey];
  return keys.some((key) => hasRight(rights, user, key, 'view'));
}

/** Full access for company/super admins — staff uses ACL intersection. */
function bypassAcl(user?: User | null) {
  return isSuperAdminUser(user) || isCompanyAdminUser(user) || user?.role === 'admin';
}

export function resolveDashboardWidgets(
  user: User | null | undefined,
  rights: UserRight[]
): { persona: DashPersona; roleLabel: string; kpis: DashKpiId[]; charts: DashChartId[] } {
  const persona = resolveDashPersona(user);
  const preset = PRESETS[persona];
  const roleLabel = roleDisplayName(user);

  if (bypassAcl(user)) {
    return { persona, roleLabel, kpis: [...preset.kpis], charts: [...preset.charts] };
  }

  const kpis = preset.kpis.filter((id) => canViewModule(rights, user, KPI_MODULE[id]));
  const charts = preset.charts.filter((id) => canViewModule(rights, user, CHART_MODULE[id]));

  return { persona, roleLabel, kpis, charts };
}
