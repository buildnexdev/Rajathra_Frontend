/**
 * Shared reports page — Common Report UI/UX Standard
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Users,
  ShoppingCart,
  ShoppingBag,
  Package,
  Warehouse,
  Building2,
  CircleDollarSign,
  ClipboardList,
  ShieldCheck,
  Phone,
  FileText as FileTextIcon,
  Tag,
  Undo2,
  X,
  Eye,
} from 'lucide-react';
import { reportServices } from '../../../../redux/report/report.services';
import type { DatePeriod } from '../../../../utils/datePeriod';
import { REPORT_MENU_ITEMS } from '../../../../utils/access';
import { Loader } from '../../../../components/ui/Loader';
import {
  ReportHeader,
  ReportKpis,
  ReportTable,
  downloadBlob,
  formatReportCell,
  moneyInr,
  rowsToCsv,
  statusLabel,
  statusTone,
  type ReportColumn,
} from './ui';

type Filters = {
  date_from: string;
  date_to: string;
  q: string;
  status: string;
  source: string;
  payment_status: string;
  payment_method: string;
  cashier: string;
  customer: string;
  warehouse: string;
  branch: string;
  active: string;
  city: string;
  min_orders: string;
};

const emptyFilters: Filters = {
  date_from: '',
  date_to: '',
  q: '',
  status: '',
  source: '',
  payment_status: '',
  payment_method: '',
  cashier: '',
  customer: '',
  warehouse: '',
  branch: '',
  active: '',
  city: '',
  min_orders: '',
};

const REPORT_ICONS: Record<string, React.ReactNode> = {
  users: <Users size={18} strokeWidth={1.75} />,
  sales: <ShoppingCart size={18} strokeWidth={1.75} />,
  product: <ShoppingBag size={18} strokeWidth={1.75} />,
  stock: <Package size={18} strokeWidth={1.75} />,
  warehouse: <Warehouse size={18} strokeWidth={1.75} />,
  branch: <Building2 size={18} strokeWidth={1.75} />,
  billing: <CircleDollarSign size={18} strokeWidth={1.75} />,
  invoice: <FileTextIcon size={18} strokeWidth={1.75} />,
  bill: <CircleDollarSign size={18} strokeWidth={1.75} />,
  refund: <Undo2 size={18} strokeWidth={1.75} />,
  month: <ClipboardList size={18} strokeWidth={1.75} />,
  day: <ClipboardList size={18} strokeWidth={1.75} />,
  upi: <CircleDollarSign size={18} strokeWidth={1.75} />,
  barcode: <Tag size={18} strokeWidth={1.75} />,
  auditlog: <ShieldCheck size={18} strokeWidth={1.75} />,
  auditing: <ShieldCheck size={18} strokeWidth={1.75} />,
};

/** Preferred preview columns; export still uses full API columns. */
const TABLE_PREVIEW_KEYS: Record<string, string[]> = {
  users: ['employee_code', 'name', 'email', 'role_name', 'phone', 'is_active', 'last_login'],
  sales: [
    'invoice_no', 'order_number', 'created_at', 'shipping_name', 'shipping_phone',
    'cashier_name', 'branch_name', 'item_qty', 'subtotal', 'total_discount',
    'tax_amount', 'payment_method', 'net_revenue',
  ],
  day: ['period', 'orders', 'gross_sales', 'total_discounts', 'refund_amount', 'net_revenue', 'avg_order_value'],
  product: ['product_name', 'sku', 'qty_sold', 'gross_sales', 'discounts', 'net_sales'],
  stock: ['product_name', 'sku', 'available_qty', 'reserved_qty', 'stock_status', 'warehouse_name', 'stock_value'],
  billing: ['invoice_no', 'customer_name', 'subtotal', 'discount', 'tax', 'total', 'paid_amount', 'outstanding', 'payment_status', 'created_at'],
  invoice: ['invoice_no', 'customer_name', 'subtotal', 'discount', 'tax', 'total', 'paid_amount', 'outstanding', 'payment_status', 'created_at'],
  bill: ['bill_no', 'supplier', 'purchase_amount', 'tax', 'payment_status', 'created_at'],
  refund: ['order_number', 'invoice_no', 'shipping_name', 'original_amount', 'refund_amount', 'refund_status', 'refund_date'],
  month: ['period', 'orders', 'gross_sales', 'total_discounts', 'refund_amount', 'net_revenue'],
  upi: ['invoice_no', 'order_number', 'customer', 'reference_no', 'amount', 'status', 'payment_date', 'cashier_name'],
  customers: ['name', 'phone', 'customer_group', 'credit_limit', 'total_sales', 'outstanding', 'avg_purchase', 'last_purchase', 'credit_util_pct'],
  barcode: ['product_name', 'sku', 'barcode', 'size', 'color', 'available_qty'],
  branch: ['name', 'city', 'is_active', 'orders', 'revenue'],
  warehouse: ['name', 'code', 'branch_name', 'skus', 'available_qty', 'reserved_qty', 'low_stock', 'stock_value'],
  auditlog: ['order_number', 'from_status', 'to_status', 'created_at'],
  auditing: ['order_number', 'from_status', 'to_status', 'created_at'],
};

const DETAIL_KINDS: Record<string, (row: any) => { kind: string; id: string } | null> = {
  users: (row) => (row.id ? { kind: 'user', id: String(row.id) } : null),
  customers: (row) => (row.name ? { kind: 'customer', id: encodeURIComponent(String(row.name)) } : null),
  sales: (row) => (row.id || row.orderID ? { kind: 'order', id: String(row.id || row.orderID) } : null),
  invoice: (row) => (row.id || row.orderID ? { kind: 'invoice', id: String(row.id || row.orderID) } : null),
  billing: (row) => (row.id || row.orderID ? { kind: 'invoice', id: String(row.id || row.orderID) } : null),
  refund: (row) => (row.id || row.orderID ? { kind: 'order', id: String(row.id || row.orderID) } : null),
};

const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
];

const CORE_SERVER_TYPES = new Set([
  'users', 'customers', 'stock', 'product', 'invoice', 'bill', 'refund', 'sales', 'month', 'day', 'billing',
  'upi', 'branch', 'warehouse', 'barcode', 'auditlog', 'auditing',
]);

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

function datePreset(key: string): { date_from: string; date_to: string } {
  const today = new Date();
  const to = ymd(today);
  if (key === 'today') return { date_from: to, date_to: to };
  if (key === 'yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    const s = ymd(y);
    return { date_from: s, date_to: s };
  }
  if (key === 'week') {
    const s = new Date(today);
    s.setDate(s.getDate() - 6);
    return { date_from: ymd(s), date_to: to };
  }
  if (key === 'month') {
    const s = new Date(today.getFullYear(), today.getMonth(), 1);
    return { date_from: ymd(s), date_to: to };
  }
  if (key === 'last_month') {
    const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const e = new Date(today.getFullYear(), today.getMonth(), 0);
    return { date_from: ymd(s), date_to: ymd(e) };
  }
  return { date_from: '', date_to: '' };
}

function datePeriodPresetKey(period: DatePeriod): string {
  if (period === 'this_week') return 'week';
  if (period === 'this_month') return 'month';
  if (period === 'today' || period === 'yesterday') return period;
  return '';
}

function presetKeyToDatePeriod(key: string): DatePeriod {
  if (key === 'week') return 'this_week';
  if (key === 'month') return 'this_month';
  if (key === 'today' || key === 'yesterday') return key;
  return '';
}

function initials(name: unknown) {
  const parts = String(name || 'S').trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'S';
}

function titleFor(type: string) {
  return REPORT_MENU_ITEMS.find((r) => r.type === type)?.label || 'Report';
}

function kpiEntries(summary: Record<string, any>, type?: string) {
  const salesOrder = [
    'orders', 'gross_sales', 'net_revenue', 'avg_order_value', 'total_discounts', 'total_tax', 'refund_amount', 'items_sold',
  ];
  const order =
    type === 'sales' || type === 'day' || type === 'month' || type === 'refund'
      ? salesOrder
      : type === 'users'
        ? ['staff', 'active', 'inactive', 'roles']
        : type === 'customers'
          ? ['customers', 'new_customers', 'active_customers', 'orders', 'revenue', 'outstanding']
          : type === 'stock'
            ? ['products', 'skus', 'available', 'reserved', 'low_stock', 'out_of_stock', 'stock_value']
            : type === 'upi'
              ? ['total_upi', 'successful', 'failed', 'pending', 'collected', 'refund_amount']
              : type === 'branch'
                ? ['branches', 'active', 'inactive', 'orders', 'revenue']
                : type === 'warehouse'
                  ? ['warehouses', 'skus', 'available', 'reserved', 'low_stock', 'amount']
                  : type === 'barcode'
                    ? ['products', 'skus', 'barcodes', 'available', 'duplicate_barcodes', 'missing_barcodes']
                    : type === 'invoice' || type === 'billing'
                      ? ['invoices', 'paid', 'unpaid', 'partial_paid', 'cancelled', 'total', 'tax', 'outstanding']
                      : [
                          'staff', 'roles', 'customers', 'orders', 'revenue', 'avg_spend', 'avg_ticket', 'paid',
                          'products', 'qty', 'amount', 'skus', 'available', 'low_stock', 'out_of_stock',
                          'warehouses', 'reserved', 'branches', 'active', 'inactive', 'cities',
                          'invoices', 'tax', 'events', 'transitions', 'outstanding',
                        ];
  const labels: Record<string, string> = {
    staff: 'Total Staff',
    roles: 'Total Roles',
    customers: 'Total Customers',
    new_customers: 'New Customers (30d)',
    active_customers: 'Active Customers (90d)',
    orders: 'Total Orders',
    gross_sales: 'Gross Sales',
    net_revenue: 'Net Revenue',
    avg_order_value: 'Average Order Value',
    total_discounts: 'Total Discounts',
    total_tax: 'Total Tax',
    items_sold: 'Items Sold',
    refund_amount: 'Refund Amount',
    revenue: 'Revenue',
    avg_spend: 'Avg spend',
    avg_ticket: 'Avg ticket',
    paid: 'Paid',
    products: 'Products',
    qty: 'Qty sold',
    amount: 'Amount',
    skus: 'SKUs',
    available: 'Available',
    low_stock: 'Low stock',
    out_of_stock: 'Out of stock',
    warehouses: 'Warehouses',
    reserved: 'Reserved',
    branches: 'Branches',
    active: 'Active',
    inactive: 'Inactive',
    cities: 'Cities',
    invoices: 'Total Invoices',
    tax: 'Tax',
    outstanding: 'Outstanding',
    unpaid: 'Unpaid',
    partial_paid: 'Partially Paid',
    cancelled: 'Cancelled',
    events: 'Events',
    transitions: 'Transitions',
    stock_value: 'Stock Value',
    total_upi: 'UPI Txns',
    successful: 'Successful',
    failed: 'Failed',
    pending: 'Pending',
    collected: 'UPI Collection',
    barcodes: 'Barcodes',
    duplicate_barcodes: 'Duplicate Barcodes',
    missing_barcodes: 'Missing Barcodes',
  };
  const moneyKeys = [
    'revenue', 'avg_spend', 'avg_ticket', 'amount', 'tax', 'total',
    'gross_sales', 'net_revenue', 'avg_order_value', 'total_discounts', 'refund_amount', 'outstanding',
    'stock_value', 'collected', 'total_tax',
  ];
  const limit = 8;
  const items = order
    .filter((k) => summary[k] != null)
    .slice(0, limit)
    .map((k) => ({
      key: k,
      label: labels[k] || k,
      value: moneyKeys.includes(k) ? moneyInr(summary[k]) : String(summary[k]),
    }));

  if (!items.length && summary) {
    return [{ key: 'records', label: 'Total Records', value: String(summary.orders ?? summary.events ?? 0) }];
  }
  return items;
}

function renderUsersCell(key: string, row: any, formatted: string) {
  if (key === 'name') {
    return (
      <div className="rs-person">
        <span className="rs-avatar">{initials(row.name)}</span>
        <div>
          <strong>{formatted}</strong>
          {row.email ? <small>{String(row.email)}</small> : null}
        </div>
      </div>
    );
  }
  if (key === 'role_name') return <span className="rs-chip">{formatted}</span>;
  if (key === 'is_active') {
    const on = Number(row.is_active) === 1;
    return <span className={`rs-chip ${on ? 'on' : 'off'}`}>{on ? 'Active' : 'Inactive'}</span>;
  }
  if (key === 'phone') {
    return (
      <span className="rs-inline">
        <Phone size={13} /> {formatted}
      </span>
    );
  }
  if (key === 'employee_code') return <span className="rs-code">{formatted}</span>;
  return formatted;
}

function renderSalesCell(key: string, row: any, formatted: string) {
  if (key === 'order_number' || key === 'invoice_no') return <span className="rs-code">{formatted}</span>;
  if (key === 'shipping_name') {
    return (
      <div className="rs-person">
        <span className="rs-avatar">{initials(row.shipping_name)}</span>
        <div><strong>{formatted}</strong></div>
      </div>
    );
  }
  if (key === 'shipping_phone') {
    return (
      <span className="rs-inline">
        <Phone size={13} /> {formatted}
      </span>
    );
  }
  if (key === 'status' || key === 'fulfillment_status' || key === 'payment_status') {
    return (
      <span className={`rs-chip rs-status is-${statusTone(row[key] || formatted)}`}>
        {statusLabel(row[key], formatted)}
      </span>
    );
  }
  if (key === 'payment_method') return <span className="rs-chip">{String(row.payment_method || '—').toUpperCase()}</span>;
  if (['total', 'subtotal', 'total_discount', 'tax_amount'].includes(key)) {
    return <strong className="rs-money">{formatted}</strong>;
  }
  return formatted;
}

export default function ReportsPage() {
  const { type: typeParam } = useParams();
  const type = (typeParam || 'sales').toLowerCase();
  const dlRef = useRef<HTMLDivElement>(null);

  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [dlOpen, setDlOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [activePreset, setActivePreset] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<any>(null);

  const heading = useMemo(() => titleFor(type), [type]);
  const icon = REPORT_ICONS[type] || <BarChart3 size={18} strokeWidth={1.75} />;
  const useServerPaging = CORE_SERVER_TYPES.has(type);
  const canViewDetail = Boolean(DETAIL_KINDS[type]);

  useEffect(() => {
    setSearch('');
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setDlOpen(false);
    setPage(1);
    setActivePreset('');
    setDatePeriod('');
    setDateFrom('');
    setDateTo('');
    setDetailOpen(false);
    setDetailData(null);
  }, [type]);

  useEffect(() => {
    if (detailOpen) {
      requestAnimationFrame(() => setDetailVisible(true));
      document.body.style.overflow = 'hidden';
    } else {
      setDetailVisible(false);
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [detailOpen]);

  useEffect(() => {
    if (filtersOpen) {
      requestAnimationFrame(() => setFiltersVisible(true));
      document.body.style.overflow = 'hidden';
    } else {
      setFiltersVisible(false);
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [filtersOpen]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!dlRef.current?.contains(e.target as Node)) setDlOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reportServices.http
      .get('/panel/reports', {
        params: {
          type,
          q: applied.q || undefined,
          date_from: applied.date_from || undefined,
          date_to: applied.date_to || undefined,
          status: applied.status || undefined,
          source: applied.source || undefined,
          payment_status: applied.payment_status || undefined,
          payment_method: applied.payment_method || undefined,
          cashier: applied.cashier || undefined,
          customer: applied.customer || undefined,
          warehouse: applied.warehouse || undefined,
          branch: applied.branch || undefined,
          active: applied.active || undefined,
          city: applied.city || undefined,
          min_orders: applied.min_orders || undefined,
          page: useServerPaging ? page : undefined,
          page_size: useServerPaging ? pageSize : undefined,
        },
      })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((e) => {
        if (!cancelled) {
          setData(null);
          toast.error(e.response?.data?.message || 'Failed to load report');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [type, applied, page, pageSize, useServerPaging]);

  const columns: ReportColumn[] = data?.columns || [];
  const rows = data?.rows || [];
  const tableColumns = useMemo(() => {
    const keys = TABLE_PREVIEW_KEYS[type];
    if (!keys?.length || !columns.length) return columns;
    const picked = keys
      .map((key) => columns.find((c) => c.key === key))
      .filter(Boolean) as ReportColumn[];
    return picked.length ? picked : columns.slice(0, 8);
  }, [type, columns]);

  const totalRecords = Number(data?.pagination?.total ?? rows.length);

  const kpis = useMemo(() => {
    const base = kpiEntries(data?.summary || {}, type);
    if (!base.find((k) => k.key === 'records')) {
      return [{ key: 'records', label: 'Total Records', value: String(totalRecords) }, ...base].slice(0, 8);
    }
    return base.slice(0, 8);
  }, [data?.summary, type, totalRecords]);

  const filterOptions = data?.filter_options || null;
  const fileBase = `${type}-report-${new Date().toISOString().slice(0, 10)}`;

  const activeFilterCount = Object.entries(applied).filter(([key, value]) => {
    if (key === 'q') return false;
    return Boolean(value);
  }).length;

  const runSearch = () => {
    setPage(1);
    setApplied((prev) => ({ ...prev, q: search.trim() }));
  };
  const openFilters = () => {
    setDraft({ ...applied });
    setFiltersOpen(true);
  };
  const applyFilters = () => {
    setPage(1);
    setApplied({ ...draft, q: search.trim() });
    setFiltersOpen(false);
    toast.success('Filters applied');
  };
  const clearFilters = () => {
    setPage(1);
    setDraft(emptyFilters);
    setApplied({ ...emptyFilters, q: search.trim() });
    setFiltersOpen(false);
    toast.success('Filters cleared');
  };
  const clearAll = () => {
    setSearch('');
    setPage(1);
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setActivePreset('');
    setDatePeriod('');
    setDateFrom('');
    setDateTo('');
    setFiltersOpen(false);
    toast.success('All filters cleared');
  };

  const openDetail = async (row: any) => {
    const resolver = DETAIL_KINDS[type];
    if (!resolver) return;
    const target = resolver(row);
    if (!target) return toast.error('No detail available for this row');
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const { data: payload } = await reportServices.http.get(
        `/panel/reports/detail/${target.kind}/${target.id}`
      );
      setDetailData(payload);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load details');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const exportColumns = columns.length ? columns : tableColumns;

  const fetchExportRows = async () => {
    if (!useServerPaging) return rows;
    const res = await reportServices.http.get('/panel/reports', {
      params: {
        type,
        q: applied.q || undefined,
        date_from: applied.date_from || undefined,
        date_to: applied.date_to || undefined,
        status: applied.status || undefined,
        source: applied.source || undefined,
        payment_status: applied.payment_status || undefined,
        payment_method: applied.payment_method || undefined,
        cashier: applied.cashier || undefined,
        customer: applied.customer || undefined,
        warehouse: applied.warehouse || undefined,
        branch: applied.branch || undefined,
        active: applied.active || undefined,
        city: applied.city || undefined,
        export: 1,
        page: 1,
        page_size: 5000,
      },
    });
    return res.data?.rows || [];
  };

  const downloadCsv = async () => {
    try {
      const exportRows = await fetchExportRows();
      if (!exportRows.length) return toast.error('No rows to export');
      downloadBlob(`${fileBase}.csv`, rowsToCsv(exportColumns, exportRows), 'text/csv;charset=utf-8');
      setDlOpen(false);
      toast.success('CSV downloaded');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Export failed');
    }
  };

  const downloadExcel = async () => {
    try {
      const exportRows = await fetchExportRows();
      if (!exportRows.length) return toast.error('No rows to export');
      const sheetRows = exportRows.map((row: any) => {
        const out: Record<string, string> = {};
        exportColumns.forEach((c) => {
          out[c.label] = formatReportCell(c.key, row[c.key]);
        });
        return out;
      });
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Report');
      XLSX.writeFile(wb, `${fileBase}.xlsx`);
      setDlOpen(false);
      toast.success('Excel downloaded');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Export failed');
    }
  };

  const openPrintable = async () => {
    try {
      const exportRows = await fetchExportRows();
      if (!exportRows.length) return toast.error('No rows to export');
      const head = exportColumns.map((c) => `<th>${c.label}</th>`).join('');
      const body = exportRows
        .slice(0, 2000)
        .map((row: any) => `<tr>${exportColumns.map((c) => `<td>${formatReportCell(c.key, row[c.key])}</td>`).join('')}</tr>`)
        .join('');
      const kpiHtml = kpis.map((k) => `<div class="kpi"><span>${k.label}</span><strong>${k.value}</strong></div>`).join('');
      const html = `<!doctype html><html><head><title>${heading}</title>
      <style>
        body{font-family:Segoe UI,Arial,sans-serif;padding:24px;color:#111}
        h1{margin:0 0 8px;font-size:18px}
        .meta{color:#666;font-size:12px;margin-bottom:16px}
        .kpis{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}
        .kpi{border:1px solid #999;padding:8px 12px;min-width:110px}
        .kpi span{display:block;font-size:11px;color:#666}
        table{width:100%;border-collapse:collapse;font-size:11px}
        th,td{border:1px solid #444;padding:6px 8px;text-align:left}
        th{background:#e5e5e5}
      </style></head><body>
      <h1>${heading}</h1>
      <div class="meta">Generated ${new Date().toLocaleString('en-IN')} · ${exportRows.length} rows · filters match on-screen report</div>
      <div class="kpis">${kpiHtml}</div>
      <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
      <script>window.onload=()=>window.print()</script>
      </body></html>`;
      const w = window.open('', '_blank', 'width=1100,height=800');
      if (!w) return toast.error('Allow popups for print / PDF');
      w.document.write(html);
      w.document.close();
      setDlOpen(false);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'PDF export failed');
    }
  };

  const showDate = ['users', 'sales', 'day', 'month', 'product', 'billing', 'invoice', 'bill', 'refund', 'upi', 'auditing', 'auditlog', 'customers', 'branch'].includes(type);
  const showStatus = ['sales', 'day', 'month', 'stock', 'billing', 'invoice', 'bill', 'refund', 'auditing', 'auditlog', 'upi'].includes(type);
  const showSource = ['sales', 'day', 'month', 'refund'].includes(type);
  const showPayment = ['sales', 'day', 'month', 'refund', 'upi'].includes(type);
  const showPaymentMethod = ['sales', 'day', 'month', 'refund'].includes(type);
  const showCashier = ['sales', 'day', 'month', 'refund', 'upi'].includes(type);
  const showCustomer = ['sales', 'refund', 'invoice', 'bill'].includes(type);
  const showWarehouse = type === 'stock';
  const showBranch = ['sales', 'day', 'month', 'refund', 'upi'].includes(type);
  const showActive = ['users', 'branch'].includes(type);
  const showCity = ['users', 'branch'].includes(type);

  const isUsers = type === 'users';
  const isSales = type === 'sales';

  const footerTotals = useMemo(() => {
    const s = data?.summary || {};
    const map: Record<string, string> = {};
    const money = (v: any) => moneyInr(v);
    if (type === 'sales' || type === 'month' || type === 'day') {
      if (s.gross_sales != null) map.gross_sales = money(s.gross_sales);
      if (s.total_discounts != null) map.total_discounts = money(s.total_discounts);
      if (s.total_discount != null) map.total_discount = money(s.total_discounts ?? s.total_discount);
      if (s.refund_amount != null) map.refund_amount = money(s.refund_amount);
      if (s.net_revenue != null) map.net_revenue = money(s.net_revenue);
      if (s.orders != null) map.orders = String(s.orders);
    }
    if (type === 'invoice' || type === 'billing') {
      if (s.total != null) map.total = money(s.total);
      if (s.tax != null) map.tax = money(s.tax);
      if (s.outstanding != null) map.outstanding = money(s.outstanding);
    }
    if (type === 'bill') {
      if (s.total != null) map.purchase_amount = money(s.total);
      if (s.tax != null) map.tax = money(s.tax);
    }
    if (type === 'product') {
      if (s.qty != null) map.qty_sold = String(s.qty);
      if (s.amount != null) map.net_sales = money(s.amount);
      if (s.gross_sales != null) map.gross_sales = money(s.gross_sales);
    }
    if (type === 'customers') {
      if (s.revenue != null) map.total_sales = money(s.revenue);
      if (s.outstanding != null) map.outstanding = money(s.outstanding);
    }
    if (type === 'refund' && s.refund_amount != null) map.refund_amount = money(s.refund_amount);
    return map;
  }, [data?.summary, type]);

  return (
    <div className="rs-page">
      <div className="rs-panel">
        <ReportHeader
          title={heading}
          subtitle={`Total count: ${totalRecords}`}
          icon={icon}
          search={search}
          onSearchChange={setSearch}
          onSearchSubmit={runSearch}
          searchPlaceholder={
            isUsers
              ? 'Search name, phone, emp id…'
              : isSales
                ? 'Invoice / Order ID, customer, phone…'
                : type === 'bill'
                  ? 'Bill no, supplier…'
                  : 'Search report…'
          }
          filterCount={activeFilterCount}
          onOpenFilters={openFilters}
          downloadOpen={dlOpen}
          onToggleDownload={() => setDlOpen((v) => !v)}
          downloadRef={dlRef}
          onExcel={downloadExcel}
          onCsv={downloadCsv}
          onPdf={openPrintable}
          onPrint={openPrintable}
          onClearAll={clearAll}
          clearDisabled={!search && !activeFilterCount}
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            if (!p) {
              setDatePeriod('');
              setDateFrom('');
              setDateTo('');
              setActivePreset('');
              setPage(1);
              const cleared = { date_from: '', date_to: '' };
              setDraft((f) => ({ ...f, ...cleared }));
              setApplied((prev) => ({ ...prev, ...cleared, q: search.trim() }));
              return;
            }
            if (p === 'custom') {
              setDatePeriod('custom');
              setDateFrom(range.from);
              setDateTo(range.to);
              setActivePreset('');
              setPage(1);
              const next = { date_from: range.from, date_to: range.to };
              setDraft((f) => ({ ...f, ...next }));
              setApplied((prev) => ({ ...prev, ...next, q: search.trim() }));
              return;
            }
            const presetKey = datePeriodPresetKey(p);
            const presetRange = datePreset(presetKey);
            setDatePeriod(p);
            setDateFrom(presetRange.date_from);
            setDateTo(presetRange.date_to);
            setActivePreset(presetKey);
            setPage(1);
            setDraft((f) => ({ ...f, ...presetRange }));
            setApplied((prev) => ({ ...prev, ...presetRange, q: search.trim() }));
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={(v) => {
            setDatePeriod('custom');
            setDateFrom(v);
            setActivePreset('');
            setPage(1);
            const next = { date_from: v, date_to: dateTo };
            setDraft((f) => ({ ...f, ...next }));
            setApplied((prev) => ({ ...prev, ...next, q: search.trim() }));
          }}
          onDateToChange={(v) => {
            setDatePeriod('custom');
            setDateTo(v);
            setActivePreset('');
            setPage(1);
            const next = { date_from: dateFrom, date_to: v };
            setDraft((f) => ({ ...f, ...next }));
            setApplied((prev) => ({ ...prev, ...next, q: search.trim() }));
          }}
        />

        <div className="rs-body">
          {loading ? (
            <div className="rs-loading"><Loader /><p>Loading report…</p></div>
          ) : !data ? (
            <div className="rs-empty">Could not load this report.</div>
          ) : (
            <>
              <ReportKpis items={kpis} />
              <ReportTable
                title={heading}
                columns={tableColumns}
                rows={rows}
                emptyText="No records match these filters."
                serverPaging={
                  useServerPaging && data?.pagination
                    ? {
                        page: data.pagination.page || page,
                        page_size: data.pagination.page_size || pageSize,
                        total: data.pagination.total || 0,
                        total_pages: data.pagination.total_pages || 1,
                        onPageChange: setPage,
                        onPageSizeChange: (n) => {
                          setPageSize(n);
                          setPage(1);
                        },
                        footerTotals,
                      }
                    : null
                }
                renderCell={(key, row, formatted) =>
                  isUsers
                    ? renderUsersCell(key, row, formatted)
                    : isSales
                      ? renderSalesCell(key, row, formatted)
                      : formatted
                }
                renderActions={
                  canViewDetail
                    ? (row) => (
                        <button
                          type="button"
                          className="rs-view-btn"
                          title="View details"
                          onClick={() => openDetail(row)}
                        >
                          <Eye size={14} />
                        </button>
                      )
                    : undefined
                }
              />
            </>
          )}
        </div>
      </div>

      {filtersOpen &&
        createPortal(
          <div className={`rs-overlay ${filtersVisible ? 'is-open' : ''}`}>
            <div className="rs-backdrop" onClick={() => setFiltersOpen(false)} />
            <aside className="rs-offcanvas" role="dialog" aria-modal="true">
              <button type="button" className="rs-oc-close" onClick={() => setFiltersOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
              <div className="rs-oc-head">
                <h2>Filters</h2>
                <p>Set conditions, then apply</p>
              </div>
              <div className="rs-oc-body">
                {showDate && (
                  <>
                    <div className="rs-date-presets">
                      {DATE_PRESETS.map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          className={activePreset === p.key ? 'is-active' : ''}
                          onClick={() => {
                            const range = datePreset(p.key);
                            setActivePreset(p.key);
                            setDraft((f) => ({ ...f, ...range }));
                          }}
                        >
                          {p.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setActivePreset('');
                          setDraft((f) => ({ ...f, date_from: '', date_to: '' }));
                        }}
                      >
                        Custom
                      </button>
                    </div>
                    <div className="rs-oc-dates">
                      <label>From date
                        <input
                          className="rs-input"
                          type="date"
                          value={draft.date_from}
                          onChange={(e) => {
                            setActivePreset('');
                            setDraft((f) => ({ ...f, date_from: e.target.value }));
                          }}
                        />
                      </label>
                      <label>To date
                        <input
                          className="rs-input"
                          type="date"
                          value={draft.date_to}
                          onChange={(e) => {
                            setActivePreset('');
                            setDraft((f) => ({ ...f, date_to: e.target.value }));
                          }}
                        />
                      </label>
                    </div>
                  </>
                )}
                {showStatus && (
                  <label>Status
                    <select className="rs-input" value={draft.status} onChange={(e) => setDraft((f) => ({ ...f, status: e.target.value }))}>
                      <option value="">All</option>
                      {type === 'stock' && (
                        <>
                          <option value="in_stock">In stock</option>
                          <option value="low_stock">Low stock</option>
                          <option value="out_of_stock">Out of stock</option>
                          <option value="reserved">Reserved</option>
                        </>
                      )}
                      {(type === 'billing' || type === 'invoice') && (
                        <>
                          <option value="draft">Draft</option>
                          <option value="sent">Sent</option>
                          <option value="paid">Paid</option>
                          <option value="overdue">Overdue</option>
                          <option value="cancelled">Cancelled</option>
                        </>
                      )}
                      {type === 'bill' && (
                        <>
                          <option value="unpaid">Unpaid</option>
                          <option value="partial">Partial</option>
                          <option value="paid">Paid</option>
                          <option value="posted">Posted</option>
                        </>
                      )}
                      {['sales', 'day', 'month', 'refund', 'auditing', 'auditlog'].includes(type) && (
                        <>
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="processing">Processing</option>
                          <option value="packed">Packed</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="returned">Returned</option>
                          <option value="refunded">Refunded</option>
                        </>
                      )}
                    </select>
                  </label>
                )}
                {showSource && (
                  <label>Order Source
                    <select className="rs-input" value={draft.source} onChange={(e) => setDraft((f) => ({ ...f, source: e.target.value }))}>
                      <option value="">All</option>
                      {(filterOptions?.order_sources || ['pos', 'online', 'admin']).map((s: string) => (
                        <option key={s} value={s}>{String(s).toUpperCase()}</option>
                      ))}
                    </select>
                  </label>
                )}
                {showPayment && (
                  <label>Payment Status
                    <select className="rs-input" value={draft.payment_status} onChange={(e) => setDraft((f) => ({ ...f, payment_status: e.target.value }))}>
                      <option value="">All</option>
                      {(filterOptions?.payment_statuses || ['pending', 'paid', 'failed', 'refund_pending', 'refunded']).map((s: string) => (
                        <option key={s} value={s}>{String(s).replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </label>
                )}
                {showPaymentMethod && (
                  <label>Payment Method
                    <select className="rs-input" value={draft.payment_method} onChange={(e) => setDraft((f) => ({ ...f, payment_method: e.target.value }))}>
                      <option value="">All</option>
                      {(filterOptions?.payment_methods || ['cash', 'upi', 'card', 'credit', 'online', 'cod', 'split']).map((s: string) => (
                        <option key={s} value={s}>{String(s).toUpperCase()}</option>
                      ))}
                    </select>
                  </label>
                )}
                {showCashier && (
                  <label>Cashier / Staff
                    {filterOptions?.cashiers?.length ? (
                      <select className="rs-input" value={draft.cashier} onChange={(e) => setDraft((f) => ({ ...f, cashier: e.target.value }))}>
                        <option value="">All</option>
                        {filterOptions.cashiers.map((c: any) => (
                          <option key={c.id} value={String(c.id)}>{c.name}</option>
                        ))}
                      </select>
                    ) : (
                      <input className="rs-input" value={draft.cashier} onChange={(e) => setDraft((f) => ({ ...f, cashier: e.target.value }))} placeholder="Cashier name" />
                    )}
                  </label>
                )}
                {showCustomer && (
                  <label>Customer
                    <input className="rs-input" value={draft.customer} onChange={(e) => setDraft((f) => ({ ...f, customer: e.target.value }))} placeholder="Name or phone" />
                  </label>
                )}
                {showWarehouse && (
                  <label>Warehouse
                    <input className="rs-input" value={draft.warehouse} onChange={(e) => setDraft((f) => ({ ...f, warehouse: e.target.value }))} placeholder="Warehouse name" />
                  </label>
                )}
                {showBranch && (
                  <label>Branch
                    {filterOptions?.branches?.length ? (
                      <select className="rs-input" value={draft.branch} onChange={(e) => setDraft((f) => ({ ...f, branch: e.target.value }))}>
                        <option value="">All</option>
                        {filterOptions.branches.map((b: any) => (
                          <option key={b.id} value={b.name}>{b.name}{b.code ? ` (${b.code})` : ''}</option>
                        ))}
                      </select>
                    ) : (
                      <input className="rs-input" value={draft.branch} onChange={(e) => setDraft((f) => ({ ...f, branch: e.target.value }))} placeholder="Branch name or code" />
                    )}
                  </label>
                )}
                {showCity && (
                  <label>City
                    <input className="rs-input" value={draft.city} onChange={(e) => setDraft((f) => ({ ...f, city: e.target.value }))} placeholder="City" />
                  </label>
                )}
                {showActive && (
                  <label>Active
                    <select className="rs-input" value={draft.active} onChange={(e) => setDraft((f) => ({ ...f, active: e.target.value }))}>
                      <option value="">All</option>
                      <option value="1">Active</option>
                      <option value="0">Inactive</option>
                    </select>
                  </label>
                )}
              </div>
              <div className="rs-oc-footer">
                <button type="button" className="rs-btn-ghost" onClick={clearFilters}>Clear</button>
                <button type="button" className="rs-btn-primary" onClick={applyFilters}>Apply Filters</button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      {detailOpen &&
        createPortal(
          <div className={`rs-overlay ${detailVisible ? 'is-open' : ''}`}>
            <div className="rs-backdrop" onClick={() => setDetailOpen(false)} />
            <aside className="rs-offcanvas rs-detail-drawer" role="dialog" aria-modal="true">
              <button type="button" className="rs-oc-close" onClick={() => setDetailOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
              <div className="rs-oc-head">
                <h2>{detailData?.title || 'Details'}</h2>
                <p>{detailData?.kind ? String(detailData.kind).replace(/_/g, ' ') : 'Record details'}</p>
              </div>
              <div className="rs-oc-body">
                {detailLoading ? (
                  <div className="rs-loading"><Loader /><p>Loading details…</p></div>
                ) : !detailData ? (
                  <div className="rs-empty">No details found.</div>
                ) : (
                  <>
                    {detailData.item && (
                      <div className="rs-detail-grid">
                        {Object.entries(detailData.item)
                          .filter(([k]) => !['password', 'token'].includes(k))
                          .slice(0, 24)
                          .map(([k, v]) => (
                            <div key={k} className="rs-detail-row">
                              <span>{k.replace(/_/g, ' ')}</span>
                              <strong>{formatReportCell(k, v)}</strong>
                            </div>
                          ))}
                      </div>
                    )}
                    {Array.isArray(detailData.items) && detailData.items.length > 0 && (
                      <div className="rs-detail-list">
                        <h3>History / Lines</h3>
                        <table className="rs-table">
                          <thead>
                            <tr>
                              {Object.keys(detailData.items[0]).slice(0, 6).map((k) => (
                                <th key={k}>{k.replace(/_/g, ' ')}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {detailData.items.slice(0, 50).map((row: any, idx: number) => (
                              <tr key={row.id || idx}>
                                {Object.keys(detailData.items[0]).slice(0, 6).map((k) => (
                                  <td key={k}>{formatReportCell(k, row[k])}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}
