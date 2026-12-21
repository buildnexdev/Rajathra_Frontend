/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: End of Day POS cash reconciliation
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Printer, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './endOfDay.scss';

function money(value: unknown) {
  if (value == null || value === '') return '—';
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function when(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function differenceText(value: unknown) {
  const amount = Number(value || 0);
  if (amount > 0.009) return `Over ${money(amount)}`;
  if (amount < -0.009) return `Short ${money(Math.abs(amount))}`;
  return money(0);
}

export default function EndOfDayPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const canEdit = hasRight(rights, user, 'billing', 'edit');

  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [cashiers, setCashiers] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [date, setDate] = useState(today());
  const [cashierId, setCashierId] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [actualCash, setActualCash] = useState('');
  const [notes, setNotes] = useState('');
  const [nextNo, setNextNo] = useState('EOD-0001');
  const [view, setView] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const selected = sessions.find((row) => String(row.session_id) === String(sessionId)) || null;
  const difference = selected && actualCash !== '' ? Number(actualCash) - Number(selected.expected_cash || 0) : null;

  const load = async () => {
    setLoading(true);
    try {
      const [{ data }, sessionRes] = await Promise.all([
        apiClient.get('/panel/pos/eod', { params: { date, cashier_id: cashierId || undefined } }),
        apiClient.get('/panel/pos/eod/sessions'),
      ]);
      setRows(data.items || []);
      setSummary(data.summary || {});
      setCashiers(data.cashiers || []);
      setSessions(sessionRes.data.items || []);
      setNextNo(sessionRes.data.next_no || data.next_no || 'EOD-0001');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load End of Day');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [date, cashierId]);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.eod_no, row.session_no, row.cashier_name, row.business_date, row.approval_status]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }, [rows, q]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const openForm = () => {
    const first = sessions[0];
    setSessionId(first ? String(first.session_id) : '');
    setActualCash(first?.actual_cash != null ? String(first.actual_cash) : '');
    setNotes('');
    setFormOpen(true);
  };

  const chooseSession = (id: string) => {
    const row = sessions.find((item) => String(item.session_id) === id);
    setSessionId(id);
    setActualCash(row?.actual_cash != null ? String(row.actual_cash) : '');
  };

  const complete = async () => {
    if (!sessionId) {
      toast.error('Select a POS session');
      return;
    }
    if (actualCash === '' || Number(actualCash) < 0) {
      toast.error('Enter the actual cash counted');
      return;
    }
    setBusy(true);
    try {
      const { data } = await apiClient.post('/panel/pos/eod', {
        session_id: Number(sessionId),
        business_date: date,
        actual_cash: Number(actualCash),
        notes,
      });
      toast.success('End of Day completed');
      setFormOpen(false);
      setView(data.item);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not complete End of Day');
    } finally {
      setBusy(false);
    }
  };

  const approve = async (row: any) => {
    setBusy(true);
    try {
      await apiClient.post(`/panel/pos/eod/${row.id}/approve`);
      toast.success('Cash difference approved');
      setView(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not approve cash difference');
    } finally {
      setBusy(false);
    }
  };

  const printEod = (row: any) => {
    const html = `<!doctype html><html><head><title>${row.eod_no}</title>
      <style>body{font-family:Segoe UI,sans-serif;padding:24px;color:#091f44} h1{margin:0 0 8px} table{width:100%;border-collapse:collapse;margin-top:12px} td,th{border:1px solid #dbe4f0;padding:8px;text-align:left}</style>
      </head><body>
      <h1>End of Day Report</h1>
      <p>${row.eod_no} · ${when(row.business_date)} · ${row.session_no}</p>
      <table>
        <tr><th>Cashier</th><td>${row.cashier_name}</td><th>Opening cash</th><td>${money(row.opening_cash)}</td></tr>
        <tr><th>Total bills</th><td>${row.total_bills}</td><th>Total sales</th><td>${money(row.total_sales)}</td></tr>
        <tr><th>Cash sales</th><td>${money(row.cash_sales)}</td><th>Cash collection</th><td>${money(row.cash_collection)}</td></tr>
        <tr><th>UPI collection</th><td>${money(row.upi_sales)}</td><th>Card collection</th><td>${money(row.card_sales)}</td></tr>
        <tr><th>Cash in</th><td>${money(row.cash_in)}</td><th>Cash out</th><td>${money(row.cash_out)}</td></tr>
        <tr><th>Cash refunds</th><td>${money(row.cash_refunds)}</td><th>Expected cash</th><td>${money(row.expected_cash)}</td></tr>
        <tr><th>Actual cash</th><td>${money(row.actual_cash)}</td><th>Difference</th><td>${differenceText(row.cash_difference)}</td></tr>
        <tr><th>Approval</th><td>${row.approval_status}</td><th>Status</th><td>${row.status}</td></tr>
      </table>
      <p>Expected cash = opening cash + cash sales + cash in - cash out - cash refunds.</p>
      <p>UPI and card collections are not counted as physical cash.</p>
      <p>Notes: ${row.notes || '—'}</p>
      </body></html>`;
    const win = window.open('', '_blank', 'width=800,height=700');
    if (!win) return toast.error('Allow pop-ups to print the End of Day report');
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };

  const cards = [
    ['Total Bills', String(summary.total_bills || 0)],
    ['Total Sales', money(summary.total_sales)],
    ['Cash Sales', money(summary.cash_sales)],
    ['Cash Collection', money(summary.cash_collection)],
    ['UPI Collection', money(summary.upi_sales)],
    ['Card Collection', money(summary.card_sales)],
    ['Cash In', money(summary.cash_in)],
    ['Cash Out', money(summary.cash_out)],
    ['Opening Cash', money(summary.opening_cash)],
    ['Expected Closing Cash', money(summary.expected_cash)],
    ['Actual Closing Cash', money(summary.actual_cash)],
    ['Cash Difference', differenceText(summary.cash_difference)],
  ];

  return (
    <div className="ops-page eod-page">
      <section className="ops-panel">
        <PageHeader
          title="End of Day (EOD)"
          icon={<Printer size={16} strokeWidth={1.75} />}
          subtitle={
            <>
              Daily POS reconciliation for <strong>{when(date)}</strong>
            </>
          }
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="EOD, session or cashier"
          filterSlot={
            <>
              <input
                className="panel-page-header-select eod-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Reconciliation date"
              />
              <select
                className="panel-page-header-select eod-date"
                value={cashierId}
                onChange={(e) => setCashierId(e.target.value)}
                aria-label="Cashier"
              >
                <option value="">All cashiers</option>
                {cashiers.map((cashier) => (
                  <option key={cashier.id} value={cashier.id}>
                    {cashier.name}
                  </option>
                ))}
              </select>
            </>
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
          showPrimaryAction={canCreate}
          primaryActionLabel="Close End of Day"
          onPrimaryAction={openForm}
        />

        <div className="ops-summary eod-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table eod-table">
              <thead>
                <tr>
                  <th>EOD No</th>
                  <th>Business Date</th>
                  <th>POS Session</th>
                  <th>Cashier</th>
                  <th>Total Sales</th>
                  <th>Expected Cash</th>
                  <th>Actual Cash</th>
                  <th>Difference</th>
                  <th>Approval</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr><td colSpan={10} className="ops-empty">No End of Day records for this date</td></tr>
                )}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.eod_no}</td>
                    <td>{when(row.business_date)}</td>
                    <td>{row.session_no}</td>
                    <td>{row.cashier_name}</td>
                    <td>{money(row.total_sales)}</td>
                    <td>{money(row.expected_cash)}</td>
                    <td>{money(row.actual_cash)}</td>
                    <td>{differenceText(row.cash_difference)}</td>
                    <td>{row.approval_status}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => setView(row)}>View</button>
                      <button type="button" className="ops-link" onClick={() => printEod(row)}>Print</button>
                      {canEdit && row.approval_status === 'pending' && (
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

      {formOpen && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setFormOpen(false)}>
          <aside className="ops-drawer is-eod" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Close End of Day</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body eod-form">
              <div className="eod-grid">
                <label>Closing Title<input value={nextNo} readOnly /></label>
                <label>Business Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
                <label>
                  POS Session
                  <select value={sessionId} onChange={(e) => chooseSession(e.target.value)}>
                    <option value="">Select session</option>
                    {sessions.map((row) => (
                      <option key={row.session_id} value={row.session_id}>{row.session_no} · {row.cashier_name} · {row.status}</option>
                    ))}
                  </select>
                </label>
                <label>Cashier<input value={selected?.cashier_name || user?.name || ''} readOnly /></label>
              </div>
              {selected && (
                <div className="eod-preview">
                  <div><span>Opening Cash</span><strong>{money(selected.opening_cash)}</strong></div>
                  <div><span>Total Sales</span><strong>{money(selected.total_sales)}</strong></div>
                  <div><span>Cash Sales</span><strong>{money(selected.cash_sales)}</strong></div>
                  <div><span>UPI Sales</span><strong>{money(selected.upi_sales)}</strong></div>
                  <div><span>Card Sales</span><strong>{money(selected.card_sales)}</strong></div>
                  <div><span>Cash In</span><strong>{money(selected.cash_in)}</strong></div>
                  <div><span>Cash Out</span><strong>{money(selected.cash_out)}</strong></div>
                  <div><span>Cash Refunds</span><strong>{money(selected.cash_refunds)}</strong></div>
                  <div><span>Expected Cash</span><strong>{money(selected.expected_cash)}</strong></div>
                </div>
              )}
              {selected?.blockers?.length > 0 && (
                <p className="eod-block">Pending before close: {selected.blockers.join(', ')}</p>
              )}
              <label>Actual Cash Counted<input type="number" min="0" step="0.01" value={actualCash} onChange={(e) => setActualCash(e.target.value)} /></label>
              <label>Cash Difference<input value={difference == null ? '—' : differenceText(difference)} readOnly /></label>
              <label>Notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" /></label>
              <p className="eod-note">Expected cash = opening cash + cash sales + cash in - cash out - cash refunds. UPI and card are reconciled separately.</p>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Cancel</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy || !selected || selected.blockers?.length > 0} onClick={complete}>Complete End of Day</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-eod" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.eod_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="eod-preview">
                <div><span>Business Date</span><strong>{when(view.business_date)}</strong></div>
                <div><span>POS Session</span><strong>{view.session_no}</strong></div>
                <div><span>Cashier</span><strong>{view.cashier_name}</strong></div>
                <div><span>Opening Cash</span><strong>{money(view.opening_cash)}</strong></div>
                <div><span>Total Bills</span><strong>{view.total_bills}</strong></div>
                <div><span>Total Sales</span><strong>{money(view.total_sales)}</strong></div>
                <div><span>Cash Sales</span><strong>{money(view.cash_sales)}</strong></div>
                <div><span>Cash Collection</span><strong>{money(view.cash_collection)}</strong></div>
                <div><span>UPI Collection</span><strong>{money(view.upi_sales)}</strong></div>
                <div><span>Card Collection</span><strong>{money(view.card_sales)}</strong></div>
                <div><span>Cash In</span><strong>{money(view.cash_in)}</strong></div>
                <div><span>Cash Out</span><strong>{money(view.cash_out)}</strong></div>
                <div><span>Expected Cash</span><strong>{money(view.expected_cash)}</strong></div>
                <div><span>Actual Cash</span><strong>{money(view.actual_cash)}</strong></div>
                <div><span>Cash Difference</span><strong>{differenceText(view.cash_difference)}</strong></div>
                <div><span>Approval</span><strong>{view.approval_status}</strong></div>
              </div>
              <p className="eod-note">Notes: {view.notes || '—'}</p>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => printEod(view)}>Print Report</button>
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
              {canEdit && view.approval_status === 'pending' && (
                <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={() => approve(view)}>Approve Difference</button>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
