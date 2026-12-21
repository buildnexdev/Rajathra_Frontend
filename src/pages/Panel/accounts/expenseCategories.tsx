/**
 * Expense / Income Categories management (no Amount field).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Tags, Pencil, Trash2, X, Save } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import './finance.scss';

const EXPENSE_TYPES = [
  { key: 'operating', label: 'Operating' },
  { key: 'administrative', label: 'Administrative' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'logistics', label: 'Logistics' },
  { key: 'utilities', label: 'Utilities' },
  { key: 'salary', label: 'Salary' },
  { key: 'other', label: 'Other' },
];

const empty = () => ({
  name: '',
  category_kind: 'expense',
  expense_type: 'operating',
  description: '',
  status: 'active',
});

export default function ExpenseCategoriesPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'finance', 'create');
  const canEdit = hasRight(rights, user, 'finance', 'edit');
  const canDelete = hasRight(rights, user, 'finance', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState(empty());
  const [busy, setBusy] = useState(false);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);

  const load = async (overrides?: { q?: string; kind?: string }) => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/accounts/categories', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          kind: (overrides?.kind ?? kind) || undefined,
        },
      });
      setItems(data.items || []);
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(empty());
    setOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      name: row.name || '',
      category_kind: row.category_kind || 'expense',
      expense_type: row.expense_type || 'operating',
      description: row.description || '',
      status: row.status || 'active',
    });
    setOpen(true);
  };

  const onSave = async () => {
    if (!form.name.trim()) {
      toast.error('Category name is required');
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await apiClient.put(`/panel/accounts/categories/${editing.id}`, form);
        toast.success('Category updated');
      } else {
        await apiClient.post('/panel/accounts/categories', form);
        toast.success('Category created');
      }
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (row: any) => {
    if (!window.confirm(`Delete category ${row.category_no}?`)) return;
    try {
      await apiClient.delete(`/panel/accounts/categories/${row.id}`);
      toast.success('Category deleted');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  const toggleStatus = async (row: any) => {
    if (!canEdit) return;
    try {
      await apiClient.put(`/panel/accounts/categories/${row.id}`, {
        status: row.status === 'active' ? 'inactive' : 'active',
      });
      toast.success(row.status === 'active' ? 'Deactivated' : 'Activated');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Update failed');
    }
  };

  return (
    <div className="fn-page">
      <div className="fn-panel">
        <PageHeader
          title="Expense Categories"
          icon={<Tags size={16} strokeWidth={1.75} />}
          subtitle="Manage expense and income categories — no amount field"
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Search…"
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
          filterSlot={
            <select
              className="panel-page-header-select"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                load({ kind: e.target.value });
              }}
            >
              <option value="">All kinds</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          }
          showPrimaryAction={canCreate}
          primaryActionLabel="New Category"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="fn-loading"><Loader /></div>
        ) : items.length === 0 ? (
          <div className="fn-empty">
            <div className="fn-empty-icon"><Tags size={28} /></div>
            <h3>No categories yet</h3>
            <p>Create categories to use in expense and income entries.</p>
          </div>
        ) : (
          <>
            <div className="panel-table-shell">
            <div className="fn-table-wrap fn-desktop-only">
              <table className="fn-table">
                <thead>
                  <tr>
                    <th>Category ID</th>
                    <th>Name</th>
                    <th>Kind</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr key={row.id}>
                      <td className="mono">{row.category_no}</td>
                      <td>{row.name}</td>
                      <td style={{ textTransform: 'capitalize' }}>{row.category_kind}</td>
                      <td style={{ textTransform: 'capitalize' }}>{row.expense_type}</td>
                      <td className="fn-muted">{row.description || '—'}</td>
                      <td>
                        <span className={`fn-badge ${row.status === 'active' ? 'is-ok' : 'is-warn'}`}>
                          {row.status === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="fn-actions">
                          {canEdit && (
                            <button type="button" className="act-edit" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>
                          )}
                          {canEdit && (
                            <button type="button" className="act-off" title="Toggle status" onClick={() => toggleStatus(row)}>
                              {row.status === 'active' ? 'Off' : 'On'}
                            </button>
                          )}
                          {canDelete && (
                            <button type="button" className="act-del" title="Delete" onClick={() => onDelete(row)}><Trash2 size={14} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="fn-mobile-list">
              {pageRows.map((row) => (
                <article key={row.id} className="fn-mobile-card">
                  <div className="fn-mobile-card-head">
                    <div>
                      <strong>{row.name}</strong>
                      <div className="mono fn-muted">{row.category_no}</div>
                    </div>
                    <span className={`fn-badge ${row.status === 'active' ? 'is-ok' : 'is-warn'}`}>
                      {row.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="fn-mobile-card-grid">
                    <div><span>Kind</span><strong style={{ textTransform: 'capitalize' }}>{row.category_kind}</strong></div>
                    <div><span>Type</span><strong style={{ textTransform: 'capitalize' }}>{row.expense_type}</strong></div>
                    <div className="span-2"><span>Description</span><strong>{row.description || '—'}</strong></div>
                  </div>
                  <div className="fn-actions">
                    {canEdit && (
                      <button type="button" className="act-edit" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>
                    )}
                    {canEdit && (
                      <button type="button" className="act-off" title="Toggle status" onClick={() => toggleStatus(row)}>
                        {row.status === 'active' ? 'Off' : 'On'}
                      </button>
                    )}
                    {canDelete && (
                      <button type="button" className="act-del" title="Delete" onClick={() => onDelete(row)}><Trash2 size={14} /></button>
                    )}
                  </div>
                </article>
              ))}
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
          </>
        )}
      </div>

      {open && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setOpen(false)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setOpen(false)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>{editing ? editing.category_no : 'New category'}</h2>
              <p>Category ID is generated automatically. Amount is not used on categories.</p>
            </div>
            <div className="fn-form">
              <div className="fn-grid">
                <label>Category name
                  <input className="fn-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                </label>
                <label>Kind
                  <select className="fn-input" value={form.category_kind} onChange={(e) => setForm((f) => ({ ...f, category_kind: e.target.value }))}>
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </label>
                <label>Expense / income type
                  <select className="fn-input" value={form.expense_type} onChange={(e) => setForm((f) => ({ ...f, expense_type: e.target.value }))}>
                    {EXPENSE_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </label>
                <label>Status
                  <select className="fn-input" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
                <label className="span-2">Description
                  <textarea className="fn-input" rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
                </label>
              </div>
              <div className="fn-drawer-actions">
                <button type="button" className="fn-btn ghost" onClick={() => setOpen(false)}>Cancel</button>
                <button type="button" className="fn-btn primary" disabled={busy} onClick={onSave}><Save size={14} /> Save</button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
