/**
 * Security & Monitoring — Activity / Audit / Login / Failed Login pages.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  Activity,
  Shield,
  LogIn,
  ShieldAlert,
  FileDown,
  Eye,
  X,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import TablePagination from '../../../components/panel/TablePagination';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import './security.scss';

type Kind = 'activity' | 'audit' | 'login' | 'failed' | 'exports';

const META: Record<Kind, { title: string; path: string; subtitle: string; icon: any; tone: string }> = {
  activity: {
    title: 'Activity Logs',
    path: '/panel/security/activity',
    subtitle: 'Create, update, delete, export and configuration actions',
    icon: Activity,
    tone: 'is-activity',
  },
  audit: {
    title: 'Audit Logs',
    path: '/panel/security/audit',
    subtitle: 'Immutable business-record audit trail (read-only)',
    icon: Shield,
    tone: 'is-audit',
  },
  login: {
    title: 'Login History',
    path: '/panel/security/login',
    subtitle: 'Successful sign-in and sign-out events',
    icon: LogIn,
    tone: 'is-login',
  },
  failed: {
    title: 'Failed Login Attempts',
    path: '/panel/security/failed',
    subtitle: 'Failed authentication, lockouts and suspicious IPs',
    icon: ShieldAlert,
    tone: 'is-failed',
  },
  exports: {
    title: 'Data Export History',
    path: '/panel/security/exports',
    subtitle: 'Recorded CSV and report export events',
    icon: FileDown,
    tone: 'is-login',
  },
};

function fmtWhen(v: any) {
  if (!v) return '—';
  try {
    return new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  } catch {
    return String(v);
  }
}

export default function SecurityLogsPage({ kind }: { kind: Kind }) {
  const meta = META[kind];
  const Icon = meta.icon;
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [pagination, setPagination] = useState({ page: 1, page_size: 15, total: 0, total_pages: 1 });
  const [filterMeta, setFilterMeta] = useState<{ actions: string[]; modules: string[]; users: any[] }>({
    actions: [],
    modules: [],
    users: [],
  });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [userId, setUserId] = useState('');
  const [action, setAction] = useState('');
  const [module, setModule] = useState('');
  const [page, setPage] = useState(1);
  const [listPageSize, setListPageSize] = useState(15);
  const [viewRow, setViewRow] = useState<any | null>(null);

  const load = async (
    pageOverride?: number,
    dates?: { from?: string; to?: string },
    pageSizeOverride?: number,
  ) => {
    setLoading(true);
    const p = pageOverride ?? page;
    const ps = pageSizeOverride ?? listPageSize;
    const df = dates?.from ?? dateFrom;
    const dt = dates?.to ?? dateTo;
    try {
      const { data } = await apiClient.get(meta.path, {
        params: {
          q: q.trim() || undefined,
          date_from: df || undefined,
          date_to: dt || undefined,
          user_id: userId || undefined,
          action: action || undefined,
          module: module || undefined,
          page: p,
          page_size: ps,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
      setPagination(data.pagination || { page: p, page_size: 15, total: 0, total_pages: 1 });
      setFilterMeta(data.filters || { actions: [], modules: [], users: [] });
      setPage(data.pagination?.page || p);
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || `Failed to load ${meta.title}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const exportCsv = () => {
    const header = ['When', 'User', 'Module', 'Action', 'Identifier', 'Description', 'IP', 'Browser', 'Device'];
    const lines = items.map((r) =>
      [fmtWhen(r.created_at), r.username, r.module, r.action, r.identifier, r.description, r.ip_address, r.browser, r.device]
        .map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind}-security-logs.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    const w = window.open('', '_blank');
    if (!w) {
      toast.error('Popup blocked');
      return;
    }
    const rows = items
      .map(
        (r) =>
          `<tr><td>${fmtWhen(r.created_at)}</td><td>${r.username || ''}</td><td>${r.module || ''}</td><td>${r.action || ''}</td><td>${r.identifier || ''}</td><td>${r.ip_address || ''}</td></tr>`
      )
      .join('');
    w.document.write(`<!doctype html><html><head><title>${meta.title}</title>
      <style>body{font-family:sans-serif;padding:16px}table{width:100%;border-collapse:collapse;font-size:12px}
      th,td{border:1px solid #ddd;padding:6px;text-align:left}th{background:#f1f5f9}</style></head><body>
      <h1>${meta.title}</h1><p>${new Date().toLocaleString('en-IN')}</p>
      <table><thead><tr><th>When</th><th>User</th><th>Module</th><th>Action</th><th>Identifier</th><th>IP</th></tr></thead>
      <tbody>${rows}</tbody></table></body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="sec-page">
      <div className="sec-panel">
        <PageHeader
          title={meta.title}
          icon={<Icon size={16} strokeWidth={1.75} />}
          subtitle={meta.subtitle}
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load(1)}
          searchPlaceholder="Search…"
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
            setPage(1);
            load(1, { from: range.from, to: range.to });
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          filterSlot={
            <>
              <select
                className="panel-page-header-select"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              >
                <option value="">All users</option>
                {(filterMeta.users || []).map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
              <select
                className="panel-page-header-select"
                value={action}
                onChange={(e) => setAction(e.target.value)}
              >
                <option value="">All actions</option>
                {(filterMeta.actions || []).map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <select
                className="panel-page-header-select"
                value={module}
                onChange={(e) => setModule(e.target.value)}
              >
                <option value="">All modules</option>
                {(filterMeta.modules || []).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </>
          }
          showExport
          exportHandlers={{
            onExcel: exportCsv,
            onPdf: exportPdf,
          }}
        />

        <div className="sec-dash">
          <div className="sec-dash-card tone-entries"><span>Total (filtered)</span><strong>{Number(summary.total || pagination.total || 0).toLocaleString('en-IN')}</strong></div>
          <div className="sec-dash-card tone-net"><span>Page</span><strong>{pagination.page} / {pagination.total_pages}</strong></div>
          {kind === 'failed' && (
            <>
              <div className="sec-dash-card tone-expense"><span>Failed ({summary.window_minutes || 15}m)</span><strong>{Number(summary.recent_failed || 0)}</strong></div>
              <div className="sec-dash-card tone-pending"><span>Lock threshold</span><strong>{summary.lock_threshold || 5}</strong></div>
              <div className="sec-dash-card tone-cat"><span>Suspicious IPs</span><strong>{(summary.suspicious_ips || []).length}</strong></div>
            </>
          )}
        </div>

        {kind === 'failed' && (summary.suspicious_ips || []).length > 0 && (
          <>
            <p className="sec-section-label">Suspicious IPs (recent window)</p>
            <div className="sec-dash">
              {(summary.suspicious_ips || []).map((row: any) => (
                <div key={row.ip_address} className="sec-dash-card tone-expense">
                  <span>{row.ip_address}</span>
                  <strong>{row.attempts} attempts</strong>
                </div>
              ))}
            </div>
          </>
        )}

        {loading ? (
          <div className="sec-loading"><Loader /></div>
        ) : items.length === 0 ? (
          <div className="sec-empty">
            <div className="sec-empty-icon"><Icon size={28} /></div>
            <h3>No log entries</h3>
            <p>Real events from authentication and admin actions appear here.</p>
          </div>
        ) : (
          <>
            <div className="panel-table-shell">
            <div className="sec-table-wrap sec-desktop-only">
              <table className="sec-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>User</th>
                    <th>Module</th>
                    <th>Action</th>
                    <th>Identifier</th>
                    <th>Description</th>
                    <th>IP</th>
                    {(kind === 'login' || kind === 'failed') && <th>Browser</th>}
                    {(kind === 'login' || kind === 'failed') && <th>Device</th>}
                    <th>View</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id}>
                      <td>{fmtWhen(row.created_at)}</td>
                      <td>{row.username}</td>
                      <td>{row.module || '—'}</td>
                      <td><span className="sec-badge is-info">{row.action || '—'}</span></td>
                      <td className="mono">{row.identifier || '—'}</td>
                      <td>{row.description || '—'}</td>
                      <td className="mono">{row.ip_address || '—'}</td>
                      {(kind === 'login' || kind === 'failed') && <td>{row.browser}</td>}
                      {(kind === 'login' || kind === 'failed') && <td>{row.device}</td>}
                      <td>
                        <div className="sec-actions">
                          <button type="button" className="act-view" title="View" onClick={() => setViewRow(row)}><Eye size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sec-mobile-list">
              {items.map((row) => (
                <article key={row.id} className="sec-mobile-card">
                  <div className="sec-mobile-card-head">
                    <div>
                      <strong>{row.action || 'Event'}</strong>
                      <div className="sec-muted">{fmtWhen(row.created_at)}</div>
                    </div>
                    <span className="sec-badge is-info">{row.module || kind}</span>
                  </div>
                  <div className="sec-mobile-card-grid">
                    <div><span>User</span><strong>{row.username}</strong></div>
                    <div><span>IP</span><strong className="mono">{row.ip_address || '—'}</strong></div>
                    <div><span>Identifier</span><strong className="mono">{row.identifier || '—'}</strong></div>
                    <div><span>Detail</span><strong>{row.description || '—'}</strong></div>
                  </div>
                  <div className="sec-actions">
                    <button type="button" className="act-view" onClick={() => setViewRow(row)}><Eye size={14} /></button>
                  </div>
                </article>
              ))}
            </div>
            {pagination.total > 0 && (
              <TablePagination
                page={pagination.page}
                pageSize={pagination.page_size}
                total={pagination.total}
                onPageChange={(p) => load(p)}
                onPageSizeChange={(size) => {
                  setListPageSize(size);
                  load(1, undefined, size);
                }}
              />
            )}
            </div>
          </>
        )}
      </div>

      {viewRow && createPortal(
        <div className="sec-overlay">
          <button type="button" className="sec-backdrop" aria-label="Close" onClick={() => setViewRow(null)} />
          <aside className="sec-drawer">
            <button type="button" className="sec-close" onClick={() => setViewRow(null)}><X size={16} /></button>
            <div className="sec-drawer-head">
              <h2>{viewRow.action || 'Log detail'}</h2>
              <p>{fmtWhen(viewRow.created_at)} · IDs never include passwords or tokens</p>
            </div>
            <div className="sec-form">
              <div className="sec-meta">
                <div><span>User</span><strong>{viewRow.username}</strong></div>
                <div><span>Module</span><strong>{viewRow.module || '—'}</strong></div>
                <div><span>Action</span><strong>{viewRow.action || '—'}</strong></div>
                <div><span>Identifier</span><strong className="mono">{viewRow.identifier || '—'}</strong></div>
                <div><span>IP</span><strong className="mono">{viewRow.ip_address || '—'}</strong></div>
                <div><span>Browser</span><strong>{viewRow.browser}</strong></div>
                <div><span>Device</span><strong>{viewRow.device}</strong></div>
                <div><span>Description</span><strong>{viewRow.description || '—'}</strong></div>
              </div>
              {kind === 'audit' && (
                <>
                  <div className="sec-zone-card">
                    <strong>Previous values</strong>
                    <pre style={{ whiteSpace: 'pre-wrap', margin: '0.4rem 0 0', fontSize: '0.75rem' }}>
                      {viewRow.before_values || '—'}
                    </pre>
                  </div>
                  <div className="sec-zone-card">
                    <strong>Updated values</strong>
                    <pre style={{ whiteSpace: 'pre-wrap', margin: '0.4rem 0 0', fontSize: '0.75rem' }}>
                      {viewRow.after_values || '—'}
                    </pre>
                  </div>
                </>
              )}
              {(kind === 'login' || kind === 'failed') && viewRow.user_agent ? (
                <div className="sec-zone-card">
                  <strong>User agent</strong>
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.78rem', wordBreak: 'break-all' }}>{viewRow.user_agent}</p>
                </div>
              ) : null}
              {kind === 'audit' && (
                <p className="sec-muted">Audit records cannot be edited or deleted by admins.</p>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}

export function ActivityLogsPage() {
  return <SecurityLogsPage kind="activity" />;
}
export function AuditLogsPage() {
  return <SecurityLogsPage kind="audit" />;
}
export function LoginHistoryPage() {
  return <SecurityLogsPage kind="login" />;
}
export function FailedLoginsPage() {
  return <SecurityLogsPage kind="failed" />;
}
export function ExportHistoryPage() {
  return <SecurityLogsPage kind="exports" />;
}
