import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Ticket } from 'lucide-react';
import { supportServices } from '../../../../redux/support/support.services';
import { RootState } from '../../../../redux/store';
import { Loader } from '../../../../components/ui/Loader';
import TablePagination from '../../../../components/panel/TablePagination';
import { useClientPagination } from '../../../../hooks/useClientPagination';
import { isSuperAdminUser } from '../../../../utils/access';
import StatusFilter from '../../../../components/panel/StatusFilter';
import PageHeader from '../../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../../utils/datePeriod';
import '../_shared/SupportPages.scss';

function statusLabel(s: string) {
  return String(s || '').replace(/_/g, ' ');
}

export default function SupportTicketsPage({ manage = false }: { manage?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((s: RootState) => s.auth);
  const isManage = manage || location.pathname.includes('/manage');
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [shop, setShop] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await supportServices.http.get('/panel/support/tickets', {
        params: {
          q: q || undefined,
          status: status || undefined,
          priority: priority || undefined,
          shop: isManage && shop ? shop : undefined,
          scope: isManage && (isSuperAdminUser(user) || user?.role === 'admin') ? 'all' : 'mine',
          limit: 50,
        },
      });
      setTickets(data.tickets || []);
      setTotal(data.total || 0);
    } catch {
      setTickets([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isManage, status, priority]);

  const {
    rows: ticketRows,
    page,
    pageSize,
    total: ticketTotal,
    setPage,
    setPageSize,
  } = useClientPagination(tickets, 15);

  return (
    <div className="sup-page">
      <PageHeader
        title={isManage ? 'Support Ticket Management' : 'My Support Tickets'}
        icon={<Ticket size={16} strokeWidth={1.75} />}
        totalCount={total}
        searchValue={q}
        onSearchChange={setQ}
        onSearchSubmit={load}
        searchPlaceholder={isManage ? 'Search ticket ID, subject, shop…' : 'Search tickets…'}
        filterSlot={
          <>
            {isManage && (
              <input
                className="panel-page-header-select sup-input"
                style={{ maxWidth: 160 }}
                value={shop}
                onChange={(e) => setShop(e.target.value)}
                placeholder="Shop name"
                aria-label="Shop name"
              />
            )}
            <StatusFilter
              value={status}
              onChange={setStatus}
              count={(status ? 1 : 0) + (priority ? 1 : 0)}
              options={[
                { value: '', label: 'All statuses' },
                ...['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'].map((s) => ({
                  value: s,
                  label: statusLabel(s),
                })),
              ]}
            >
              <select
                className="panel-page-header-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                aria-label="Priority"
              >
                <option value="">All priorities</option>
                {['low', 'medium', 'high', 'critical'].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </StatusFilter>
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
        showPrimaryAction={!isManage}
        primaryActionLabel="Create Ticket"
        primaryActionHref="/panel/support/tickets/new"
      />

      <div className="sup-panel">

        {loading ? (
          <div className="sup-empty"><Loader /></div>
        ) : tickets.length === 0 ? (
          <div className="sup-empty">No tickets found.</div>
        ) : (
          <div className="panel-table-shell">
          <div className="sup-table-wrap">
            <table className="sup-table">
              <thead>
                <tr>
                  <th>Ticket ID</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  {isManage && <th>Shop</th>}
                  <th>Assigned</th>
                  <th>Created</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {ticketRows.map((t) => (
                  <tr key={t.id} onClick={() => navigate(`/panel/support/tickets/${t.id}`)}>
                    <td><strong>{t.ticket_no}</strong></td>
                    <td>{t.subject}</td>
                    <td>{t.category}</td>
                    <td><span className={`sup-pill ${t.priority}`}>{t.priority}</span></td>
                    <td><span className={`sup-pill ${t.status}`}>{statusLabel(t.status)}</span></td>
                    {isManage && <td>{t.shop_name || '—'}</td>}
                    <td>{t.assigned_to_name || 'Unassigned'}</td>
                    <td>{t.created_at ? new Date(t.created_at).toLocaleString() : '—'}</td>
                    <td>{t.updated_at ? new Date(t.updated_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={ticketTotal}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
          </div>
        )}
        <div className="sup-panel-head">
          <span style={{ color: '#64748b', fontSize: '0.8rem' }}>{total} ticket(s)</span>
        </div>
      </div>
    </div>
  );
}
