/**
 * Author: Nandhakumar
 * Version: 0.0.2
 * Desc: Access Utils for the Rajathra website — page-level ACL keys
 * Edit Date: 2026-12-18
 */
import { User, UserRight } from '../redux/auth/auth.types';

// This is Used to Get the Super Admin Module Keys
export const SUPER_ADMIN_MODULE_KEYS = new Set([
  'company',
  'payment_history',
  'invoice_agreement',
  'manage_ticket',
]);

type PanelModuleDef = {
  key: string;
  label: string;
  path: string;
  group: string;
  hideInMenu?: boolean;
  /** Coarse key used by API / legacy rights (defaults to key) */
  apiKey?: string;
};

// This is Used to Get the Panel Modules (unique ACL key per menu page)
export const PANEL_MODULES: PanelModuleDef[] = [
  { key: 'dashboard', label: 'Dashboard', path: '/panel', group: '', hideInMenu: true },
  { key: 'role', label: 'Role', path: '/panel/roles', group: 'User Control' },
  { key: 'access_control', label: 'Access Control', path: '/panel/access-control', group: 'User Control' },
  { key: 'staff', label: 'Staff', path: '/panel/staff', group: 'User Control' },
  { key: 'branch', label: 'Branch', path: '/panel/branches', group: 'User Control' },
  { key: 'warehouse', label: 'Warehouse', path: '/panel/warehouses', group: 'User Control' },
  { key: 'company', label: 'Company', path: '/panel/companies', group: '', hideInMenu: true },
  { key: 'payment_history', label: 'Payment History', path: '/panel/payment-history', group: '', hideInMenu: true },
  { key: 'invoice_agreement', label: 'Invoice & Agreement', path: '/panel/invoice-agreement', group: '', hideInMenu: true },
  { key: 'manage_ticket', label: 'Manage Ticket', path: '/panel/manage-tickets', group: '', hideInMenu: true },
  { key: 'product_type', label: 'Product Type', path: '/panel/product-types', group: 'Catalog' },
  { key: 'category', label: 'Category', path: '/panel/categories', group: 'Catalog' },
  { key: 'brand', label: 'Brand', path: '/panel/brands', group: 'Catalog' },
  { key: 'material_type', label: 'Material Type', path: '/panel/material-types', group: 'Catalog' },
  { key: 'supplier', label: 'Supplier', path: '/panel/suppliers', group: 'Catalog' },
  { key: 'catalog', label: 'Products', path: '/panel/products', group: 'Catalog' },
  { key: 'product', label: 'Stock', path: '/panel/stock', group: 'Catalog' },
  { key: 'purchase_orders', label: 'Purchase Orders', path: '/panel/purchase/orders', group: 'Procurement', apiKey: 'purchase' },
  { key: 'purchase_grn', label: 'Goods Receipt (GRN)', path: '/panel/purchase/grn', group: 'Procurement', apiKey: 'purchase' },
  { key: 'purchase_invoices', label: 'Purchase Invoice', path: '/panel/purchase/invoices', group: 'Procurement', apiKey: 'purchase' },
  { key: 'purchase_returns', label: 'Purchase Returns', path: '/panel/purchase/returns', group: 'Procurement', apiKey: 'purchase' },
  { key: 'purchase_payments', label: 'Supplier Payments', path: '/panel/purchase/payments', group: 'Procurement', apiKey: 'purchase' },
  { key: 'purchase_history', label: 'Purchase History', path: '/panel/purchase/history', group: 'Procurement', apiKey: 'purchase' },
  { key: 'inventory_transfer', label: 'Stock Transfer', path: '/panel/inventory/transfer', group: 'Inventory', apiKey: 'inventory' },
  { key: 'inventory_adjustment', label: 'Stock Adjustment', path: '/panel/inventory/adjustment', group: 'Inventory', apiKey: 'inventory' },
  { key: 'inventory_taking', label: 'Stock Taking', path: '/panel/inventory/taking', group: 'Inventory', apiKey: 'inventory' },
  { key: 'inventory_low_stock', label: 'Low Stock Alerts', path: '/panel/inventory/low-stock', group: 'Inventory', apiKey: 'inventory' },
  { key: 'inventory_damaged', label: 'Damaged Stock', path: '/panel/inventory/damaged', group: 'Inventory', apiKey: 'inventory' },
  { key: 'inventory_movement', label: 'Stock Movement', path: '/panel/inventory/movement', group: 'Inventory', apiKey: 'inventory' },
  { key: 'inventory_barcodes', label: 'Barcode Management', path: '/panel/inventory/barcodes', group: 'Inventory', apiKey: 'inventory' },
  { key: 'inventory_reorder', label: 'Reorder Management', path: '/panel/inventory/reorder', group: 'Inventory', apiKey: 'inventory' },
  { key: 'order', label: 'Order', path: '/panel/orders', group: 'Sales' },
  { key: 'order_notifications', label: 'Order Notifications', path: '/panel/order-notifications', group: 'Sales', apiKey: 'order' },
  { key: 'customer', label: 'Customer', path: '/panel/customers', group: 'Sales' },
  { key: 'pos_details', label: 'POS Details', path: '/panel/pos', group: 'POS', apiKey: 'billing' },
  { key: 'pos_billing', label: 'POS Billing', path: '/panel/billing', group: 'POS', apiKey: 'billing' },
  { key: 'pos_sessions', label: 'POS Sessions', path: '/panel/pos/sessions', group: 'POS', apiKey: 'billing' },
  { key: 'pos_held_bills', label: 'Held Bills', path: '/panel/pos/held-bills', group: 'POS', apiKey: 'billing' },
  { key: 'pos_returns', label: 'Sales Returns', path: '/panel/pos/returns', group: 'POS', apiKey: 'billing' },
  { key: 'pos_exchange', label: 'Exchange Management', path: '/panel/pos/exchange', group: 'POS', apiKey: 'billing' },
  { key: 'pos_cash', label: 'Cash In / Out', path: '/panel/pos/cash', group: 'POS', apiKey: 'billing' },
  { key: 'pos_eod', label: 'End of Day (EOD)', path: '/panel/pos/day-closing', group: 'POS', apiKey: 'billing' },
  { key: 'pos_settings', label: 'POS Settings', path: '/panel/pos/settings', group: 'POS', apiKey: 'billing' },
  { key: 'pos_quotations', label: 'Quotation Management', path: '/panel/pos/quotations', group: 'POS', apiKey: 'billing' },
  { key: 'pos_credit', label: 'Credit Sales Management', path: '/panel/pos/credit', group: 'POS', apiKey: 'billing' },
  { key: 'crm_groups', label: 'Customer Groups Management', path: '/panel/crm/groups', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_addresses', label: 'Customer Addresses', path: '/panel/crm/addresses', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_history', label: 'Purchase History', path: '/panel/crm/history', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_loyalty', label: 'Loyalty Points', path: '/panel/crm/loyalty', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_loyalty_settings', label: 'Loyalty Settings', path: '/panel/crm/loyalty-settings', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_membership', label: 'Membership', path: '/panel/crm/membership', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_membership_plans', label: 'Membership Plans', path: '/panel/crm/membership-plans', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_gift_cards', label: 'Gift Cards', path: '/panel/crm/gift-cards', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_gift_card_tx', label: 'Gift Card Transactions', path: '/panel/crm/gift-card-transactions', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_feedback', label: 'Customer Feedback', path: '/panel/crm/feedback', group: 'CRM', apiKey: 'customer' },
  { key: 'crm_outstanding', label: 'Customer Outstanding', path: '/panel/crm/outstanding', group: 'CRM', apiKey: 'customer' },
  { key: 'ecom_details', label: 'Ecommerce Details', path: '/panel/ecommerce', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_orders', label: 'Online Orders', path: '/panel/ecommerce/orders', group: 'Ecommerce', apiKey: 'order' },
  { key: 'order_tracking', label: 'Order Tracking', path: '/panel/order-tracking', group: 'Ecommerce' },
  { key: 'ecom_stock', label: 'Ecommerce Stocks', path: '/panel/ecommerce/stock', group: 'Ecommerce', apiKey: 'product' },
  { key: 'ecom_settings', label: 'Website Settings', path: '/panel/ecommerce/settings', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_banners', label: 'Banner Management', path: '/panel/ecommerce/banners', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_promotions', label: 'Promotions', path: '/panel/ecommerce/promotions', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_coupons', label: 'Coupon Management', path: '/panel/ecommerce/coupons', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_shipping', label: 'Shipping Management', path: '/panel/ecommerce/shipping', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_delivery', label: 'Delivery Tracking', path: '/panel/ecommerce/delivery', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_returns', label: 'Return Requests', path: '/panel/ecommerce/returns', group: 'Ecommerce', apiKey: 'order' },
  { key: 'ecom_reviews', label: 'Reviews', path: '/panel/ecommerce/reviews', group: 'Ecommerce', apiKey: 'order' },
  { key: 'fin_dashboard', label: 'Finance Dashboard', path: '/panel/accounts/dashboard', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_expense_categories', label: 'Expense Categories', path: '/panel/accounts/expense-categories', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_expenses', label: 'Expense Entry', path: '/panel/accounts/expenses', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_income', label: 'Income Entry', path: '/panel/accounts/income', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_pos_entries', label: 'POS Entry', path: '/panel/accounts/pos-entries', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_ecom_entries', label: 'Ecommerce Entry', path: '/panel/accounts/ecommerce-entries', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_cash_book', label: 'Cash Book', path: '/panel/accounts/cash-book', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_bank_book', label: 'Bank Book', path: '/panel/accounts/bank-book', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_reconciliation', label: 'Payment Reconciliation', path: '/panel/accounts/reconciliation', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_customer_ledger', label: 'Customer Ledger', path: '/panel/accounts/customer-ledger', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_supplier_ledger', label: 'Supplier Ledger', path: '/panel/accounts/supplier-ledger', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_tax', label: 'Tax Summary', path: '/panel/accounts/tax', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_profit_loss', label: 'Profit & Loss', path: '/panel/accounts/profit-loss', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_balance_sheet', label: 'Balance Sheet', path: '/panel/accounts/balance-sheet', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_payable', label: 'Accounts Payable', path: '/panel/accounts/payable', group: 'Finance', apiKey: 'finance' },
  { key: 'fin_receivable', label: 'Accounts Receivable', path: '/panel/accounts/receivable', group: 'Finance', apiKey: 'finance' },
  { key: 'sec_activity', label: 'Activity Logs', path: '/panel/security/activity', group: 'Security & Audit', apiKey: 'audit' },
  { key: 'sec_audit', label: 'Audit Logs', path: '/panel/security/audit', group: 'Security & Audit', apiKey: 'audit' },
  { key: 'sec_login', label: 'Login History', path: '/panel/security/login', group: 'Security & Audit', apiKey: 'audit' },
  { key: 'sec_failed', label: 'Failed Login Attempts', path: '/panel/security/failed', group: 'Security & Audit', apiKey: 'audit' },
  { key: 'sec_exports', label: 'Data Export History', path: '/panel/security/exports', group: 'Security & Audit', apiKey: 'audit' },
  { key: 'dropshipping', label: 'Dropshipping', path: '/panel/dropshipping', group: 'Sales', hideInMenu: true },
  { key: 'report', label: 'Report', path: '/panel/reports/sales', group: 'Report', hideInMenu: true },
  { key: 'finance', label: 'Finance', path: '/panel/reports/finance', group: 'Report', hideInMenu: true },
  { key: 'support', label: 'Help & Support', path: '/panel/support', group: 'Support', hideInMenu: true },
  { key: 'payment_gateway', label: 'Payment Gateway', path: '/panel/payment-gateway', group: 'Sales', hideInMenu: true },
];

/** Sidebar support links — gated by `support` right */
export const SUPPORT_MENU_ITEMS = [
  { key: 'support_help', label: 'Help Center', path: '/panel/support', type: 'help' },
  { key: 'support_new', label: 'Create Ticket', path: '/panel/support/tickets/new', type: 'new' },
  { key: 'support_tickets', label: 'My Tickets', path: '/panel/support/tickets', type: 'tickets' },
  { key: 'support_manage', label: 'Manage Tickets', path: '/panel/support/manage', type: 'manage', adminOnly: true },
  { key: 'support_settings', label: 'Support Settings', path: '/panel/support/settings', type: 'settings', adminOnly: true },
] as const;

export type ReportEngine = 'report' | 'finance';

export type ReportMenuItem = {
  key: string;
  label: string;
  path: string;
  type: string;
  /** Which page engine renders this report */
  engine: ReportEngine;
  /** Type passed to FinanceBooksView when different from `type` */
  financeType?: string;
};

/**
 * All sidebar report links under Report (Finance section removed).
 * `engine: 'finance'` uses FinanceBooksView; others use ReportsView.
 */
export const REPORT_MENU_ITEMS: ReportMenuItem[] = [
  { key: 'report_users', label: 'User Report', path: '/panel/reports/users', type: 'users', engine: 'report' },
  { key: 'report_customers', label: 'Customer Report', path: '/panel/reports/customers', type: 'customers', engine: 'report' },
  { key: 'report_stock', label: 'Stock Report', path: '/panel/reports/stock', type: 'stock', engine: 'report' },
  { key: 'report_product', label: 'Product Report', path: '/panel/reports/product', type: 'product', engine: 'report' },
  { key: 'report_invoice', label: 'Invoice Report', path: '/panel/reports/invoice', type: 'invoice', engine: 'report' },
  { key: 'report_bill', label: 'Bill Report', path: '/panel/reports/bill', type: 'bill', engine: 'report' },
  { key: 'report_refund', label: 'Refund Report', path: '/panel/reports/refund', type: 'refund', engine: 'report' },
  { key: 'report_sales', label: 'Sales Report', path: '/panel/reports/sales', type: 'sales', engine: 'report' },
  { key: 'report_month', label: 'Monthwise Report', path: '/panel/reports/month', type: 'month', engine: 'report' },
  { key: 'report_day', label: 'Daywise Report', path: '/panel/reports/day', type: 'day', engine: 'report' },
  { key: 'report_finance', label: 'Finance Report', path: '/panel/reports/finance', type: 'finance', engine: 'finance', financeType: 'accounts' },
  { key: 'report_bank', label: 'Bank Transaction Report', path: '/panel/reports/bank', type: 'bank', engine: 'finance' },
  { key: 'report_cash', label: 'Cash Transaction Report', path: '/panel/reports/cash', type: 'cash', engine: 'finance' },
  { key: 'report_upi', label: 'UPI Transaction Report', path: '/panel/reports/upi', type: 'upi', engine: 'report' },
  { key: 'report_branch', label: 'Branchwise Report', path: '/panel/reports/branch', type: 'branch', engine: 'report' },
  { key: 'report_warehouse', label: 'Warehouse Report', path: '/panel/reports/warehouse', type: 'warehouse', engine: 'report' },
  { key: 'report_barcode', label: 'Barcode Report', path: '/panel/reports/barcode', type: 'barcode', engine: 'report' },
  { key: 'report_daybook', label: 'Daybook Report', path: '/panel/reports/daybook', type: 'daybook', engine: 'finance' },
  { key: 'report_ledger', label: 'Ledger Report', path: '/panel/reports/ledger', type: 'ledger', engine: 'finance' },
  { key: 'report_auditlog', label: 'Audit Log Report', path: '/panel/reports/auditlog', type: 'auditlog', engine: 'report' },
  { key: 'report_auditing', label: 'Audit Report', path: '/panel/reports/auditing', type: 'auditing', engine: 'report' },
  { key: 'report_expense', label: 'Expense Report', path: '/panel/reports/expense', type: 'expense', engine: 'finance' },
];

/** Resolve page ACL key → coarse API / legacy module key */
export function resolveApiModuleKey(moduleKey: string): string {
  const found = PANEL_MODULES.find((m) => m.key === moduleKey);
  if (found?.apiKey) return found.apiKey;
  const report = REPORT_MENU_ITEMS.find((r) => r.key === moduleKey);
  if (report) return report.engine === 'finance' ? 'finance' : 'report';
  if (moduleKey.startsWith('report_')) return 'report';
  if (moduleKey.startsWith('sec_')) return 'audit';
  if (moduleKey.startsWith('fin_')) return 'finance';
  return moduleKey;
}

/** @deprecated Finance sidebar removed — kept for FinanceBooksView type labels */
export const FINANCE_MENU_ITEMS = [
  { key: 'fin_accounts', label: 'Finance Report', path: '/panel/reports/finance', type: 'accounts' },
  { key: 'fin_bank', label: 'Bank Transaction Report', path: '/panel/reports/bank', type: 'bank' },
  { key: 'fin_cash', label: 'Cash Transaction Report', path: '/panel/reports/cash', type: 'cash' },
  { key: 'fin_ledger', label: 'Ledger Report', path: '/panel/reports/ledger', type: 'ledger' },
  { key: 'fin_journal', label: 'Journal transaction', path: '/panel/reports/journal', type: 'journal' },
  { key: 'fin_daybook', label: 'Daybook Report', path: '/panel/reports/daybook', type: 'daybook' },
  { key: 'fin_expense', label: 'Expense Report', path: '/panel/reports/expense', type: 'expense' },
  { key: 'fin_spent', label: 'Spent Report', path: '/panel/reports/spent', type: 'spent' },
  { key: 'fin_billing', label: 'Billing Report', path: '/panel/reports/billing', type: 'billing' },
] as const;

// This is Used to Get the Report Menu Item
export function getReportMenuItem(type: string) {
  return REPORT_MENU_ITEMS.find((r) => r.type === type);
}

// This is Used to Check if the Report Type is Finance
export function isFinanceReportType(type: string) {
  const item = getReportMenuItem(type);
  if (item?.engine === 'finance') return true;
  return FINANCE_MENU_ITEMS.some((m) => m.type === type);
}

// This is Used to Resolve the Finance View Type
export function resolveFinanceViewType(type: string) {
  const item = getReportMenuItem(type);
  if (item?.engine === 'finance') return item.financeType || item.type;
  if (FINANCE_MENU_ITEMS.some((m) => m.type === type)) return type;
  return type;
}

// This is Used to Check if the Value is On
function flagOn(v: unknown): boolean {
  return v === true || v === 1 || v === '1';
}

// This is Used to Check if the User is Super Admin
export function isSuperAdminUser(
  user?: Pick<User, 'isAdmin' | 'isSuperAdmin'> | null
): boolean {
  return !!user && flagOn(user.isSuperAdmin) && flagOn(user.isAdmin);
}

// This is Used to Check if the User is Company Admin
export function isCompanyAdminUser(
  user?: Pick<User, 'isAdmin' | 'isSuperAdmin' | 'role'> | null
): boolean {
  if (!user || isSuperAdminUser(user)) return false;
  return flagOn(user.isAdmin) || user.role === 'admin';
}

// This is Used to Check if the User is Panel User
export function isPanelUser(
  user?: Pick<User, 'role' | 'isAdmin' | 'isSuperAdmin'> | null
): boolean {
  if (!user) return false;
  if (isSuperAdminUser(user) || isCompanyAdminUser(user)) return true;
  return ['admin', 'staff'].includes(String(user.role || ''));
}

function rightAllows(row: UserRight | undefined, action: 'view' | 'create' | 'edit' | 'delete') {
  if (!row) return false;
  const map = {
    view: row.can_view,
    create: row.can_create,
    edit: row.can_edit,
    delete: row.can_delete,
  };
  return !!map[action];
}

/**
 * Pass the full user (preferred) so Super Admin is limited to platform pages.
 * Page keys: use exact row when present; otherwise inherit legacy coarse apiKey.
 * Coarse keys (billing, purchase, …): exact row OR any child page row.
 */
export function hasRight(
  rights: UserRight[],
  userOrRole: User | string | undefined | null,
  moduleKey: string,
  action: 'view' | 'create' | 'edit' | 'delete' = 'view'
) {
  const user =
    typeof userOrRole === 'object' && userOrRole !== null
      ? userOrRole
      : ({ role: userOrRole || undefined } as User);

  const apiKey = resolveApiModuleKey(moduleKey);

  // Super Admin → platform pages only
  if (isSuperAdminUser(user)) {
    return SUPER_ADMIN_MODULE_KEYS.has(moduleKey) || SUPER_ADMIN_MODULE_KEYS.has(apiKey);
  }

  // Company Admin → full panel except Super Admin–only pages
  if (isCompanyAdminUser(user) || user.role === 'admin') {
    return !SUPER_ADMIN_MODULE_KEYS.has(moduleKey) && !SUPER_ADMIN_MODULE_KEYS.has(apiKey);
  }

  const exact = rights.find((r) => r.module_key === moduleKey);
  if (exact) return rightAllows(exact, action);

  // Legacy: page key with no row yet → inherit coarse parent
  if (apiKey !== moduleKey) {
    const parent = rights.find((r) => r.module_key === apiKey);
    if (rightAllows(parent, action)) return true;
  }

  // Coarse API key → any assigned child page
  const childHit = PANEL_MODULES.some((m) => {
    const parent = m.apiKey || m.key;
    if (parent !== moduleKey || m.key === moduleKey) return false;
    return rightAllows(
      rights.find((r) => r.module_key === m.key),
      action
    );
  });
  if (childHit) return true;

  const reportHit = REPORT_MENU_ITEMS.some((r) => {
    const parent = r.engine === 'finance' ? 'finance' : 'report';
    if (parent !== moduleKey) return false;
    return rightAllows(
      rights.find((row) => row.module_key === r.key),
      action
    );
  });
  return reportHit;
}
