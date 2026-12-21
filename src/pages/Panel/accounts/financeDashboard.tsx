/**
 * Finance Dashboard — POS + Ecommerce + manual income/expense (no double-counting sales).
 */
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LayoutDashboard } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { Loader } from '../../../components/ui/Loader';
import './finance.scss';

function money(v: unknown) {
  return `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const CARDS = [
  { key: 'total_pos_sales', label: 'Total POS Sales', tone: 'tone-cash' },
  { key: 'total_ecommerce_sales', label: 'Total Ecommerce Sales', tone: 'tone-net' },
  { key: 'total_other_income', label: 'Total Other Income', tone: 'tone-income' },
  { key: 'total_expenses', label: 'Total Expenses', tone: 'tone-expense' },
  { key: 'net_profit', label: 'Net Profit', tone: 'tone-balance' },
  { key: 'pending_payments', label: 'Pending Payments', tone: 'tone-pending' },
  { key: 'outstanding_receivables', label: 'Outstanding Receivables', tone: 'tone-pending' },
  { key: 'outstanding_payables', label: 'Outstanding Payables', tone: 'tone-expense' },
  { key: 'gst_collected', label: 'GST Collected', tone: 'tone-entries' },
  { key: 'gateway_settlement_pending', label: 'Gateway Settlement Pending', tone: 'tone-cat' },
];

export default function FinanceDashboardPage() {
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = async (overrides?: { date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/accounts/dashboard', {
        params: {
          date_from: (overrides?.date_from ?? dateFrom) || undefined,
          date_to: (overrides?.date_to ?? dateTo) || undefined,
        },
      });
      setSummary(data.summary || {});
    } catch (e: any) {
      setSummary({});
      toast.error(e.response?.data?.message || 'Failed to load finance dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const charts = summary.charts || {};

  return (
    <div className="fn-page">
      <div className="fn-panel">
        <PageHeader
          title="Finance Dashboard"
          icon={<LayoutDashboard size={16} strokeWidth={1.75} />}
          subtitle="POS and Ecommerce counted once from source sales · Income Entry is other income only"
          showSearch={false}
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

        {loading ? (
          <div className="fn-loading"><Loader /></div>
        ) : (
          <>
            <div className="fn-dash">
              {CARDS.map((card) => (
                <div key={card.key} className={`fn-dash-card ${card.tone === 'tone-cash' ? 'tone-balance' : card.tone}`}>
                  <span>{card.label}</span>
                  <strong>{money(summary[card.key])}</strong>
                </div>
              ))}
            </div>

            <p className="fn-section-label">POS vs Ecommerce sales</p>
            <div className="fn-dash">
              {(charts.pos_vs_ecommerce || []).length === 0 ? (
                <div className="fn-dash-card"><span>No data</span><strong>—</strong></div>
              ) : (
                (charts.pos_vs_ecommerce || []).map((row: any) => (
                  <div key={row.month} className="fn-dash-card tone-net">
                    <span>{row.month}</span>
                    <strong>POS {money(row.pos)}</strong>
                    <span className="fn-muted">Ecom {money(row.ecommerce)}</span>
                  </div>
                ))
              )}
            </div>

            <p className="fn-section-label">Monthly other income vs expenses</p>
            <div className="fn-dash">
              {(charts.income_vs_expense || []).map((row: any) => (
                <div key={row.month} className="fn-dash-card tone-income">
                  <span>{row.month}</span>
                  <strong>In {money(row.income)}</strong>
                  <span className="fn-muted">Out {money(row.expense)}</span>
                </div>
              ))}
            </div>

            <p className="fn-section-label">Payment method breakdown</p>
            <div className="fn-dash">
              {(charts.payment_methods || []).map((row: any) => (
                <div key={row.method} className="fn-dash-card tone-cat">
                  <span style={{ textTransform: 'capitalize' }}>{row.method}</span>
                  <strong>{money(row.total)}</strong>
                </div>
              ))}
            </div>

            <p className="fn-section-label">Sales and refund trends</p>
            <div className="fn-dash">
              {(charts.sales_refund_trends || []).map((row: any) => (
                <div key={row.month} className="fn-dash-card tone-pending">
                  <span>{row.month}</span>
                  <strong>Sales {money(row.sales)}</strong>
                  <span className="fn-muted">Refunds {money(row.refunds)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
