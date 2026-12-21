/**
 * Author: Nandhakumar
 * Version: 0.0.3
 * Desc: Role + ACL aware panel dashboard
 * Edit Date: 2026-12-18
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Package,
  ShoppingCart,
  Users,
  IndianRupee,
  Boxes,
  LayoutDashboard,
  Building2,
  Receipt,
  Wallet,
  AlertTriangle,
  Ban,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { RootState } from '../../../redux/store';
import type { User, UserRight } from '../../../redux/auth/auth.types';
import { dashboardServices } from '../../../redux/dashboard/dashboard.services';
import { Loader } from '../../../components/ui/Loader';
import { resolveDatePeriod } from '../../../utils/datePeriod';
import {
  resolveDashboardWidgets,
  type DashChartId,
  type DashKpiId,
} from './dashboardRole';
import './dashboard.scss';

const PIE_COLORS = ['#0f2744', '#c9a227', '#3b82f6', '#10b981'];

type SaleMode = 'week' | 'month';

function money(n: unknown) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function buildKpiDefs(stats: Record<string, unknown>) {
  const defs: Record<
    DashKpiId,
    { label: string; value: string; icon: typeof Boxes; tone: string; href: string }
  > = {
    stocks: {
      label: 'Total Stocks',
      value: Number(stats.available_qty || stats.skus || 0).toLocaleString('en-IN'),
      icon: Boxes,
      tone: 'teal',
      href: '/panel/stock',
    },
    product: {
      label: 'Total Product',
      value: Number(stats.products || 0).toLocaleString('en-IN'),
      icon: Package,
      tone: 'blue',
      href: '/panel/products',
    },
    branch: {
      label: 'Total Branch',
      value: Number(stats.branches || 0).toLocaleString('en-IN'),
      icon: Building2,
      tone: 'violet',
      href: '/panel/branches',
    },
    customer: {
      label: 'Total Customer',
      value: Number(stats.customers || 0).toLocaleString('en-IN'),
      icon: Users,
      tone: 'blue',
      href: '/panel/customers',
    },
    sale: {
      label: 'Total Sale',
      value: money(stats.period_revenue ?? stats.revenue),
      icon: IndianRupee,
      tone: 'amber',
      href: '/panel/reports/sales',
    },
    order: {
      label: 'Total Order',
      value: Number(stats.period_orders ?? stats.orders ?? 0).toLocaleString('en-IN'),
      icon: ShoppingCart,
      tone: 'emerald',
      href: '/panel/orders',
    },
    pos_bill: {
      label: 'Total POS Bill',
      value: Number(stats.pos_bills || stats.pos_orders || 0).toLocaleString('en-IN'),
      icon: Receipt,
      tone: 'rose',
      href: '/panel/billing',
    },
    cash_bank: {
      label: 'Total Cash and Bank',
      value: money(
        stats.cash_and_bank ?? Number(stats.cash_balance || 0) + Number(stats.bank_balance || 0)
      ),
      icon: Wallet,
      tone: 'teal',
      href: '/panel/accounts/cash-book',
    },
    low_stock: {
      label: 'Low Stock',
      value: Number(stats.low_stock || 0).toLocaleString('en-IN'),
      icon: AlertTriangle,
      tone: 'amber',
      href: '/panel/inventory/low-stock',
    },
    out_of_stock: {
      label: 'Out of Stock',
      value: Number(stats.out_of_stock || 0).toLocaleString('en-IN'),
      icon: Ban,
      tone: 'rose',
      href: '/panel/stock',
    },
  };
  return defs;
}

export default function DashboardPage() {
  const authUser = useSelector((s: RootState) => s.auth?.user) as User | null;
  const rights = useSelector((s: RootState) => s.auth?.rights || []) as UserRight[];

  const employeeName =
    authUser?.name || (authUser as any)?.fullName || authUser?.email || 'User';

  const widgets = useMemo(
    () => resolveDashboardWidgets(authUser, rights),
    [authUser, rights]
  );

  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saleMode, setSaleMode] = useState<SaleMode>('week');

  const range = useMemo(() => resolveDatePeriod('this_month'), []);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    dashboardServices
      .list({
        date_from: range.from || undefined,
        date_to: range.to || undefined,
      })
      .then((res) => setData(res))
      .catch((e: any) => setError(e?.response?.data?.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, [range.from, range.to]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = data?.stats || {};
  const charts = data?.charts || {};

  const saleSeries = useMemo(() => {
    const rows = saleMode === 'week' ? charts.revenueByWeek || [] : charts.revenueByMonth || [];
    return rows.map((row: any) => ({
      label: row.label,
      revenue: Number(row.revenue) || 0,
      orders: Number(row.orders) || 0,
    }));
  }, [charts.revenueByWeek, charts.revenueByMonth, saleMode]);

  const revenueSeries = useMemo(
    () =>
      (charts.revenueByDay || []).slice(-30).map((row: any) => ({
        label: row.label,
        revenue: Number(row.revenue) || 0,
      })),
    [charts.revenueByDay]
  );

  const posVsOnline = useMemo(() => {
    const rows = charts.posVsOnline || [];
    if (rows.length) {
      return rows.map((row: any) => ({
        name: row.name,
        value: Number(row.revenue) || Number(row.orders) || 0,
        orders: Number(row.orders) || 0,
        revenue: Number(row.revenue) || 0,
      }));
    }
    return [
      {
        name: 'POS',
        value: Number(stats.pos_revenue || 0),
        orders: Number(stats.pos_orders || 0),
        revenue: Number(stats.pos_revenue || 0),
      },
      {
        name: 'Online',
        value: Number(stats.online_revenue || 0),
        orders: Number(stats.online_orders || 0),
        revenue: Number(stats.online_revenue || 0),
      },
    ].filter((r) => r.value > 0 || r.orders > 0);
  }, [charts.posVsOnline, stats]);

  const topProducts = useMemo(
    () =>
      (charts.topProducts || []).slice(0, 8).map((row: any) => ({
        name: String(row.name || 'Product').slice(0, 22),
        sold: Number(row.sold) || 0,
        amount: Number(row.amount) || 0,
      })),
    [charts.topProducts]
  );

  const kpiDefs = useMemo(() => buildKpiDefs(stats), [stats]);
  const visibleKpis = widgets.kpis.map((id) => ({ id, ...kpiDefs[id] }));
  const kpiCols = Math.min(Math.max(visibleKpis.length, 1), 8);
  const showChart = (id: DashChartId) => widgets.charts.includes(id);
  const hasWidgets = visibleKpis.length > 0 || widgets.charts.length > 0;

  if (error && !data) {
    return (
      <div className="dash-page">
        <div className="dash-error">
          <p>{error}</p>
          <button type="button" className="dash-btn-primary" onClick={load}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="dash-loading">
        <Loader />
        <p>Loading dashboard…</p>
      </div>
    );
  }

  return (
    <div className="dash-page dash-page-simple">
      <header className="dash-simple-head">
        <span className="dash-simple-icon">
          <LayoutDashboard size={18} strokeWidth={1.75} />
        </span>
        <div className="dash-simple-copy">
          <div className="dash-simple-title-row">
            <h1>Dashboard</h1>
            <span className="dash-role-chip">{widgets.roleLabel}</span>
          </div>
          <p>
            hey <strong>{employeeName}</strong>
          </p>
        </div>
      </header>

      {!hasWidgets ? (
        <div className="dash-empty-access">
          <p>No dashboard widgets for your access.</p>
        </div>
      ) : null}

      {visibleKpis.length ? (
        <section className={`dash-kpi-grid cols-${kpiCols}`}>
          {visibleKpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link key={kpi.id} to={kpi.href} className={`dash-kpi tone-${kpi.tone} compact`}>
                <div className="dash-kpi-top">
                  <span className={`dash-kpi-icon tone-${kpi.tone}`}>
                    <Icon size={16} />
                  </span>
                </div>
                <p className="dash-kpi-label">{kpi.label}</p>
                <p className="dash-kpi-value">{kpi.value}</p>
              </Link>
            );
          })}
        </section>
      ) : null}

      {widgets.charts.length ? (
        <section
          className={`dash-chart-grid dash-chart-grid-2${
            widgets.charts.length === 1 ? ' dash-chart-grid-1' : ''
          }`}
        >
          {showChart('sale_analysis') ? (
            <article className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>Sale Analysis</h2>
                  <p>Week / month sales overview</p>
                </div>
                <div className="dash-segment">
                  <button
                    type="button"
                    className={saleMode === 'week' ? 'is-on' : ''}
                    onClick={() => setSaleMode('week')}
                  >
                    Week
                  </button>
                  <button
                    type="button"
                    className={saleMode === 'month' ? 'is-on' : ''}
                    onClick={() => setSaleMode('month')}
                  >
                    Month
                  </button>
                </div>
              </div>
              <div className="dash-chart-box tall">
                {saleSeries.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={saleSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#64748b', fontSize: 10 }}
                        interval="preserveStartEnd"
                        minTickGap={8}
                      />
                      <YAxis width={48} tick={{ fill: '#64748b', fontSize: 10 }} />
                      <Tooltip
                        formatter={(value: any, name: string) =>
                          name === 'revenue' ? money(value) : value
                        }
                      />
                      <Legend />
                      <Bar dataKey="revenue" name="Sale" fill="#0f2744" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="orders" name="Orders" fill="#c9a227" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="dash-empty">No sale data</p>
                )}
              </div>
            </article>
          ) : null}

          {showChart('pos_vs_online') ? (
            <article className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>POS vs Online</h2>
                  <p>Channel revenue split</p>
                </div>
              </div>
              <div className="dash-chart-box tall">
                {posVsOnline.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={posVsOnline}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        {posVsOnline.map((entry, i) => (
                          <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: any, _n: any, item: any) => [
                          `${money(item?.payload?.revenue ?? v)} · ${item?.payload?.orders || 0} orders`,
                          item?.payload?.name,
                        ]}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="dash-empty">No channel sales yet</p>
                )}
              </div>
            </article>
          ) : null}

          {showChart('best_product') ? (
            <article className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>Best Product Sale</h2>
                  <p>Top products by units</p>
                </div>
                <Link to="/panel/reports/product" className="dash-text-link">
                  View all
                </Link>
              </div>
              <div className="dash-chart-box tall">
                {topProducts.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topProducts} layout="vertical" margin={{ left: 4, right: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={100}
                        tick={{ fill: '#64748b', fontSize: 10 }}
                      />
                      <Tooltip
                        formatter={(value: any, name: string) =>
                          name === 'amount' ? money(value) : value
                        }
                      />
                      <Bar dataKey="sold" name="Units" fill="#c9a227" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="dash-empty">No product sales yet</p>
                )}
              </div>
            </article>
          ) : null}

          {showChart('revenue') ? (
            <article className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>Revenue</h2>
                  <p>Last 30 days net revenue</p>
                </div>
                <Link to="/panel/reports/sales" className="dash-text-link">
                  Sales report
                </Link>
              </div>
              <div className="dash-chart-box tall">
                {revenueSeries.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={revenueSeries}>
                      <defs>
                        <linearGradient id="revFillSimple" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#c9a227" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#c9a227" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#64748b', fontSize: 10 }}
                        interval="preserveStartEnd"
                        minTickGap={16}
                      />
                      <YAxis width={48} tick={{ fill: '#64748b', fontSize: 10 }} />
                      <Tooltip formatter={(value: any) => money(value)} />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        name="Revenue"
                        stroke="#0f2744"
                        fill="url(#revFillSimple)"
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="dash-empty">No revenue data</p>
                )}
              </div>
            </article>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
