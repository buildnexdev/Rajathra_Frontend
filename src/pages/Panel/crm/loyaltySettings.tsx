/**
 * Central loyalty earning, redemption and expiry settings.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Gift } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './loyaltyPoints.scss';

export default function LoyaltySettingsPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [form, setForm] = useState({
    spend_amount: '100',
    points_per_spend: '1',
    redeem_value: '1',
    min_redeem_points: '1',
    expiry_days: '365',
  });

  useEffect(() => {
    apiClient.get('/panel/loyalty/settings')
      .then(({ data }) => {
        const settings = data.settings || {};
        setForm({
          spend_amount: String(settings.spend_amount ?? 100),
          points_per_spend: String(settings.points_per_spend ?? 1),
          redeem_value: String(settings.redeem_value ?? 1),
          min_redeem_points: String(settings.min_redeem_points ?? 1),
          expiry_days: String(settings.expiry_days ?? 365),
        });
      })
      .catch((err) => toast.error(err?.response?.data?.message || 'Could not load loyalty settings'))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      await apiClient.put('/panel/loyalty/settings', {
        spend_amount: Number(form.spend_amount),
        points_per_spend: Number(form.points_per_spend),
        redeem_value: Number(form.redeem_value),
        min_redeem_points: Number(form.min_redeem_points),
        expiry_days: Number(form.expiry_days),
      });
      toast.success('Loyalty settings saved');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save loyalty settings');
    } finally {
      setBusy(false);
    }
  };

  const spend = Math.max(1, Number(form.spend_amount) || 100);
  const perSpend = Math.max(1, Number(form.points_per_spend) || 1);
  const redeem = Number(form.redeem_value) || 1;
  const samplePoints = Math.floor(5000 / spend) * perSpend;
  const sampleValue = samplePoints * redeem;

  return (
    <div className="ops-page loyalty-page">
      <section className="ops-panel">
        <PageHeader
          title="Loyalty Settings"
          icon={<Gift size={16} strokeWidth={1.75} />}
          subtitle="Configure earning ratio, redemption value, minimum redemption and expiry period."
          showSearch={false}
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
          extraActions={
            <Link to="/panel/crm/loyalty" className="panel-page-header-btn">
              <ArrowLeft size={14} strokeWidth={1.75} />
              Back to Loyalty Points
            </Link>
          }
        />

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="loyalty-settings-card">
            <div className="loyalty-settings-grid">
              <label className="loyalty-field">
                <span>Purchase amount for points (₹)</span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={form.spend_amount}
                  onChange={(e) => setForm({ ...form, spend_amount: e.target.value })}
                />
              </label>
              <label className="loyalty-field">
                <span>Points earned</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.points_per_spend}
                  onChange={(e) => setForm({ ...form, points_per_spend: e.target.value })}
                />
              </label>
              <label className="loyalty-field">
                <span>Redemption value (₹ per point)</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.redeem_value}
                  onChange={(e) => setForm({ ...form, redeem_value: e.target.value })}
                />
              </label>
              <label className="loyalty-field">
                <span>Minimum redemption points</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.min_redeem_points}
                  onChange={(e) => setForm({ ...form, min_redeem_points: e.target.value })}
                />
              </label>
              <label className="loyalty-field">
                <span>Expiry period (days)</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.expiry_days}
                  onChange={(e) => setForm({ ...form, expiry_days: e.target.value })}
                />
              </label>
            </div>

            <div className="loyalty-totals">
              <div><span>Sample purchase</span><strong>₹5,000</strong></div>
              <div><span>Points earned</span><strong>{samplePoints}</strong></div>
              <div><span>Reward value</span><strong>₹{sampleValue.toLocaleString('en-IN')}</strong></div>
            </div>

            <div className="loyalty-settings-actions">
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>
                Save Settings
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
