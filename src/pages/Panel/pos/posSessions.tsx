/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: POS session opening, closing, and cash reconciliation
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { ClipboardList, Printer, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import StatusFilter from '../../../components/panel/StatusFilter';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './posSessions.scss';

function money(value: unknown) {
  if (value == null || value === '') return '—';
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function when(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function todayTitle() {
  return `Morning Shift – ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`;
}

export default function PosSessionsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const canEdit = hasRight(rights, user, 'billing', 'edit');
  const canClose = canCreate || canEdit;

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [options, setOptions] = useState<any>({ cashiers: [], registers: [], can_manage: false });
  const [openForm, setOpenForm] = useState(false);
  const [closeRow, setCloseRow] = useState<any>(null);
  const [viewRow, setViewRow] = useState<any>(null);
  const [bills, setBills] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(todayTitle());
  const [cashierId, setCashierId] = useState('');
  const [registerName, setRegisterName] = useState('Main Counter – POS 01');
  const [openingCash, setOpeningCash] = useState('0');
  const [openingNotes, setOpeningNotes] = useState('Opening cash balance');
  const [actualCash, setActualCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [{ data }, optionRes] = await Promise.all([
        apiClient.get('/panel/pos/sessions'),
        apiClient.get('/panel/pos/sessions/options'),
      ]);
      setRows(data.items || []);
      setOptions(optionRes.data || { cashiers: [], registers: [] });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load POS sessions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (status && String(row.status) !== status) return false;
      if (!term) return true;
      return [row.session_no, row.title, row.cashier_name, row.register_name, row.status]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [rows, q, status]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const startOpen = () => {
    setTitle(todayTitle());
    setCashierId(String(options.current_user_id || user?.id || ''));
    setRegisterName(options.registers?.[0] || 'Main Counter – POS 01');
    setOpeningCash('0');
    setOpeningNotes('Opening cash balance');
    setOpenForm(true);
  };

  const submitOpen = async () => {
    setBusy(true);
    try {
      await apiClient.post('/panel/pos/sessions', {
        title,
        cashier_id: Number(cashierId),
        register_name: registerName,
        opening_cash: Number(openingCash || 0),
        opening_notes: openingNotes,
      });
      toast.success('Session opened');
      setOpenForm(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open session');
    } finally {
      setBusy(false);
    }
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/sessions/${row.id}`);
      setViewRow(data.session || row);
      setBills(data.bills || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load session');
    }
  };

  const submitClose = async () => {
    if (!closeRow) return;
    setBusy(true);
    try {
      await apiClient.post(`/panel/pos/sessions/${closeRow.id}/close`, {
        actual_cash: Number(actualCash),
        closing_notes: closingNotes,
      });
      toast.success('Session closed');
      setCloseRow(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not close session');
    } finally {
      setBusy(false);
    }
  };

  const approve = async (row: any) => {
    try {
      await apiClient.post(`/panel/pos/sessions/${row.id}/approve`);
      toast.success('Variance approved');
      await load();
      if (viewRow?.id === row.id) openView(row);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not approve variance');
    }
  };

  const printSession = (row: any) => {
    const html = `<!doctype html><html><head><title>${row.session_no}</title>
      <style>body{font-family:Segoe UI,sans-serif;padding:24px;color:#091f44} h1{margin:0 0 8px} table{width:100%;border-collapse:collapse;margin-top:12px} td,th{border:1px solid #dbe4f0;padding:8px;text-align:left} </style>
      </head><body>
      <h1>POS Session Closing Report</h1>
      <p>${row.session_no} · ${row.title}</p>
      <table>
        <tr><th>Cashier</th><td>${row.cashier_name || '—'}</td><th>Register</th><td>${row.register_name || '—'}</td></tr>
        <tr><th>Opening time</th><td>${when(row.opened_at)}</td><th>Closing time</th><td>${when(row.closed_at)}</td></tr>
        <tr><th>Opening cash</th><td>${money(row.opening_cash)}</td><th>Total sales</th><td>${money(row.total_sales)}</td></tr>
        <tr><th>Cash sales</th><td>${money(row.cash_sales)}</td><th>Cash in</th><td>${money(row.cash_in)}</td></tr>
        <tr><th>Cash out</th><td>${money(row.cash_out)}</td><th>Cash refunds</th><td>${money(row.cash_refunds)}</td></tr>
        <tr><th>Expected cash</th><td>${money(row.cash_expected ?? row.expected_cash)}</td><th>Actual cash</th><td>${money(row.cash_actual)}</td></tr>
        <tr><th>Difference</th><td>${money(row.cash_difference)}</td><th>Status</th><td>${row.status}</td></tr>
        <tr><th>UPI sales</th><td>${money(row.upi_sales)}</td><th>Card sales</th><td>${money(row.card_sales)}</td></tr>
      </table>
      <p>UPI and card collections are reconciled separately from the cash drawer.</p>
      </body></html>`;
    const win = window.open('', '_blank', 'width=800,height=700');
    if (!win) return toast.error('Allow pop-ups to print the closing report');
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };

  const exportCsv = () => {
    const header = ['Session ID', 'Cashier', 'Register', 'Opening Time', 'Closing Time', 'Opening Cash', 'Total Sales', 'Cash Expected', 'Cash Actual', 'Difference', 'Status'];
    const lines = visible.map((row) => [
      row.session_no,
      row.cashier_name,
      row.register_name,
      when(row.opened_at),
      when(row.closed_at),
      row.opening_cash,
      row.total_sales,
      row.cash_expected,
      row.cash_actual ?? '',
      row.cash_difference ?? '',
      row.status,
    ].map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pos-sessions.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const expectedPreview = closeRow ? Number(closeRow.cash_expected ?? closeRow.expected_cash ?? 0) : 0;
  const differencePreview = actualCash === '' ? null : Number(actualCash) - expectedPreview;
  const manage = Boolean(options.can_manage);

  return (
    <div className="ops-page pos-sessions-page">
      <section className="ops-panel">
        <PageHeader
          title="POS Sessions"
          icon={<ClipboardList size={16} strokeWidth={1.75} />}
          totalCount={rows.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Session, cashier or register"
          filterSlot={
            <StatusFilter
              value={status}
              onChange={setStatus}
              options={[
                { value: '', label: 'All status' },
                { value: 'open', label: 'Open' },
                { value: 'closed', label: 'Closed' },
              ]}
            />
          }
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          showExport
          onExport={exportCsv}
          showPrimaryAction={canCreate}
          primaryActionLabel="Add"
          onPrimaryAction={startOpen}
        />

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table pos-session-table">
              <thead>
                <tr>
                  <th>Session ID</th>
                  <th>Cashier</th>
                  <th>Register</th>
                  <th>Opening Time</th>
                  <th>Closing Time</th>
                  <th>Opening Cash</th>
                  <th>Total Sales</th>
                  <th>Cash Expected</th>
                  <th>Cash Actual</th>
                  <th>Difference</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr><td colSpan={12} className="ops-empty">No POS sessions yet</td></tr>
                )}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.session_no}</td>
                    <td>{row.cashier_name}</td>
                    <td>{row.register_name}</td>
                    <td>{when(row.opened_at)}</td>
                    <td>{when(row.closed_at)}</td>
                    <td>{money(row.opening_cash)}</td>
                    <td>{money(row.total_sales)}</td>
                    <td>{money(row.cash_expected)}</td>
                    <td>{money(row.cash_actual)}</td>
                    <td className={Number(row.cash_difference || 0) < 0 ? 'is-short' : ''}>{money(row.cash_difference)}</td>
                    <td><span className={`ops-status ${row.status === 'open' ? 'is-normal' : ''}`}>{row.status}</span></td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canClose && row.status === 'open' && (manage || Number(row.cashier_id) === Number(user?.id || options.current_user_id)) && (
                        <button type="button" className="ops-link" onClick={() => { setCloseRow(row); setActualCash(''); setClosingNotes(''); }}>Close</button>
                      )}
                      {row.status === 'closed' && (
                        <button type="button" className="ops-link" onClick={() => printSession(row)}><Printer size={13} /> Print</button>
                      )}
                      {manage && row.approval_status === 'pending' && (
                        <button type="button" className="ops-link" onClick={() => approve(row)}>Approve</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {total > 0 && (
            <TablePagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
          </div>
        )}
      </section>

      {openForm && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setOpenForm(false)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Add POS Session</h2>
              <button type="button" onClick={() => setOpenForm(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <label>
                Session Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label>
                Cashier
                <select value={cashierId} onChange={(e) => setCashierId(e.target.value)} disabled={!manage}>
                  <option value="">Select cashier</option>
                  {(options.cashiers || []).map((cashier: any) => (
                    <option key={cashier.id} value={cashier.id}>{cashier.name}</option>
                  ))}
                </select>
              </label>
              <label>
                POS Register
                <select value={registerName} onChange={(e) => setRegisterName(e.target.value)}>
                  {(options.registers || []).map((name: string) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Opening Cash Amount
                <input type="number" min={0} value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} />
              </label>
              <label>
                Opening Notes
                <textarea value={openingNotes} onChange={(e) => setOpeningNotes(e.target.value)} />
              </label>
              <label>
                Session Status
                <input value="Open" readOnly />
              </label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setOpenForm(false)}>Cancel</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={submitOpen}>Open session</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {closeRow && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setCloseRow(null)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Close POS Session</h2>
              <button type="button" onClick={() => setCloseRow(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <p className="pos-session-note">{closeRow.session_no} · {closeRow.cashier_name} · {closeRow.register_name}</p>
              <div className="pos-session-recon">
                <div><span>Opening cash</span><strong>{money(closeRow.opening_cash)}</strong></div>
                <div><span>Cash sales</span><strong>{money(closeRow.cash_sales)}</strong></div>
                <div><span>Cash in</span><strong>{money(closeRow.cash_in)}</strong></div>
                <div><span>Cash out</span><strong>{money(closeRow.cash_out)}</strong></div>
                <div><span>Cash refunds</span><strong>{money(closeRow.cash_refunds)}</strong></div>
                <div><span>Expected cash</span><strong>{money(expectedPreview)}</strong></div>
                <div><span>UPI sales</span><strong>{money(closeRow.upi_sales)}</strong></div>
                <div><span>Card sales</span><strong>{money(closeRow.card_sales)}</strong></div>
              </div>
              <label>
                Actual cash counted
                <input type="number" min={0} value={actualCash} onChange={(e) => setActualCash(e.target.value)} />
              </label>
              <label>
                Difference
                <input value={differencePreview == null ? '—' : money(differencePreview)} readOnly />
              </label>
              <label>
                Closing notes
                <textarea value={closingNotes} onChange={(e) => setClosingNotes(e.target.value)} />
              </label>
              <p className="pos-session-note">UPI and card collections stay outside the cash drawer total.</p>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setCloseRow(null)}>Cancel</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={submitClose}>Close session</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewRow && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setViewRow(null)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{viewRow.session_no}</h2>
              <button type="button" onClick={() => setViewRow(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <p className="pos-session-note">{viewRow.title}</p>
              <div className="pos-session-recon">
                <div><span>Cashier</span><strong>{viewRow.cashier_name}</strong></div>
                <div><span>Register</span><strong>{viewRow.register_name}</strong></div>
                <div><span>Opening</span><strong>{when(viewRow.opened_at)}</strong></div>
                <div><span>Closing</span><strong>{when(viewRow.closed_at)}</strong></div>
                <div><span>Opening cash</span><strong>{money(viewRow.opening_cash)}</strong></div>
                <div><span>Total sales</span><strong>{money(viewRow.total_sales)}</strong></div>
                <div><span>Expected cash</span><strong>{money(viewRow.cash_expected)}</strong></div>
                <div><span>Actual cash</span><strong>{money(viewRow.cash_actual)}</strong></div>
                <div><span>Difference</span><strong>{money(viewRow.cash_difference)}</strong></div>
                <div><span>Approval</span><strong>{String(viewRow.approval_status || '').replace(/_/g, ' ')}</strong></div>
                <div><span>UPI sales</span><strong>{money(viewRow.upi_sales)}</strong></div>
                <div><span>Card sales</span><strong>{money(viewRow.card_sales)}</strong></div>
              </div>
              <h3 className="pos-session-sub">Session bills</h3>
              {bills.length === 0 && <p className="pos-session-note">No bills linked to this session yet.</p>}
              {bills.map((bill) => (
                <div key={`${bill.invoice_no}-${bill.order_number}`} className="pos-session-bill">
                  <strong>{bill.invoice_no}</strong>
                  <span>{bill.payment_method || '—'} · {money(bill.total)}</span>
                </div>
              ))}
            </div>
            <div className="ops-drawer-foot">
              {viewRow.status === 'closed' && (
                <button type="button" className="ops-btn" onClick={() => printSession(viewRow)}>Print report</button>
              )}
              <button type="button" className="ops-btn ops-btn-primary" onClick={() => setViewRow(null)}>Close</button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
