/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Held POS bills list, resume, view and delete
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { ClipboardList, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './heldBills.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function when(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function HeldBillsPage() {
  const navigate = useNavigate();
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [view, setView] = useState<any>(null);
  const [pendingDelete, setPendingDelete] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/pos/holds');
      setRows(data.items || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load held bills');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.hold_no, row.customer_name, row.cashier_name, row.notes, row.session_no]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }, [rows, q]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/holds/${row.id}`);
      setView(data.hold || row);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load held bill');
    }
  };

  const resume = (row: any) => {
    navigate(`/panel/billing?resume=${row.id}`);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await apiClient.delete(`/panel/pos/holds/${pendingDelete.id}`);
      toast.success('Held bill deleted');
      setPendingDelete(null);
      setView(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not delete held bill');
    } finally {
      setBusy(false);
    }
  };

  const lines = Array.isArray(view?.payload?.cart) ? view.payload.cart : [];

  return (
    <div className="ops-page held-bills-page">
      <section className="ops-panel">
        <PageHeader
          title="Held Bills"
          icon={<ClipboardList size={16} strokeWidth={1.75} />}
          totalCount={rows.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Hold ID, customer or cashier"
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
        />

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table held-bills-table">
              <thead>
                <tr>
                  <th>Saved Date & Time</th>
                  <th>Bill Reference</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total Amount</th>
                  <th>Cashier</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr><td colSpan={8} className="ops-empty">No held bills</td></tr>
                )}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{when(row.saved_at)}</td>
                    <td>{row.hold_no}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.item_count}</td>
                    <td>{money(row.total_amount)}</td>
                    <td>{row.cashier_name}</td>
                    <td>{row.notes || '—'}</td>
                    <td className="ops-actions">
                      {canCreate && <button type="button" className="ops-link" onClick={() => resume(row)}>Resume</button>}
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canCreate && <button type="button" className="ops-link" onClick={() => setPendingDelete(row)}>Delete</button>}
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

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.hold_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <span className="ops-status is-low">On Hold</span>
              <div className="held-bill-grid">
                <div><span>Customer</span><strong>{view.customer_name}</strong></div>
                <div><span>Items</span><strong>{view.item_count}</strong></div>
                <div><span>Total</span><strong>{money(view.total_amount)}</strong></div>
                <div><span>Cashier</span><strong>{view.cashier_name}</strong></div>
                <div><span>Saved</span><strong>{when(view.saved_at)}</strong></div>
                <div><span>Session</span><strong>{view.session_no || '—'}</strong></div>
              </div>
              <p className="held-bill-note">Notes: {view.notes || '—'}</p>
              {lines.map((line: any) => (
                <div key={line.key || `${line.product_name}-${line.size}-${line.color}`} className="held-bill-line">
                  <strong>{line.product_name}</strong>
                  <span>{line.color || '—'} / {line.size || '—'} · Qty {line.quantity} · {money(line.price)} · Discount {money(line.item_discount)}</span>
                </div>
              ))}
            </div>
            <div className="ops-drawer-foot">
              {canCreate && <button type="button" className="ops-btn" onClick={() => setPendingDelete(view)}>Delete</button>}
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
              {canCreate && <button type="button" className="ops-btn ops-btn-primary" onClick={() => resume(view)}>Resume Bill</button>}
            </div>
          </aside>
        </div>,
        document.body
      )}

      {pendingDelete && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setPendingDelete(null)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Delete held bill</h2>
              <button type="button" onClick={() => setPendingDelete(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <p>Delete {pendingDelete.hold_no} for {pendingDelete.customer_name}? This held bill will leave the list and cannot be resumed.</p>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setPendingDelete(null)}>Cancel</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={confirmDelete}>Delete</button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
