/**
 * Bank Book — credits/debits from posted bank finance entries.
 */
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Landmark } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import './finance.scss';

function money(v: unknown) {
  return `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function BankBookPage() {
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);

  const load = async (overrides?: { q?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/accounts/bank-book', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          date_from: (overrides?.date_from ?? dateFrom) || undefined,
          date_to: (overrides?.date_to ?? dateTo) || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load bank book');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fn-page">
      <div className="fn-panel">
        <PageHeader
          title="Bank Book"
          icon={<Landmark size={16} strokeWidth={1.75} />}
          subtitle="Bank credits / debits from posted transactions with running balance"
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load()}
          searchPlaceholder="Search…"
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
            load({ date_from: range.from, date_to: range.to });
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
        />

        <div className="fn-dash">
          <div className="fn-dash-card tone-income"><span>Credits</span><strong>{money(summary.inflow)}</strong></div>
          <div className="fn-dash-card tone-expense"><span>Debits</span><strong>{money(summary.outflow)}</strong></div>
          <div className="fn-dash-card tone-balance"><span>Balance</span><strong>{money(summary.balance)}</strong></div>
          <div className="fn-dash-card tone-entries"><span>Entries</span><strong>{Number(summary.entries || 0)}</strong></div>
        </div>

        {loading ? (
          <div className="fn-loading"><Loader /></div>
        ) : items.length === 0 ? (
          <div className="fn-empty">
            <div className="fn-empty-icon" style={{ background: 'linear-gradient(135deg, #1d4ed8, #3b82f6)' }}>
              <Landmark size={28} />
            </div>
            <h3>No bank book entries</h3>
            <p>Posted bank / UPI / card / business-account vouchers appear here.</p>
          </div>
        ) : (
          <>
            <div className="panel-table-shell">
            <div className="fn-table-wrap fn-desktop-only">
              <table className="fn-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Reference</th>
                    <th>Description</th>
                    <th>Direction</th>
                    <th>Amount</th>
                    <th>Running balance</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr key={row.id}>
                      <td>{String(row.entry_date).slice(0, 10)}</td>
                      <td className="mono">{row.reference_no}</td>
                      <td>{row.description || row.category}</td>
                      <td>
                        <span className={`fn-badge ${row.type === 'income' ? 'is-ok' : 'is-bad'}`}>
                          {row.direction}
                        </span>
                      </td>
                      <td>{money(row.amount)}</td>
                      <td><strong>{money(row.running_balance)}</strong></td>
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
                      <strong>{row.description || row.category}</strong>
                      <div className="mono fn-muted">{row.reference_no}</div>
                    </div>
                    <span className={`fn-badge ${row.type === 'income' ? 'is-ok' : 'is-bad'}`}>{row.direction}</span>
                  </div>
                  <div className="fn-mobile-card-grid">
                    <div><span>Date</span><strong>{String(row.entry_date).slice(0, 10)}</strong></div>
                    <div><span>Amount</span><strong>{money(row.amount)}</strong></div>
                    <div><span>Running balance</span><strong>{money(row.running_balance)}</strong></div>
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
    </div>
  );
}
