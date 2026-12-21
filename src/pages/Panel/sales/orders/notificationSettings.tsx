import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Bell, Save } from 'lucide-react';
import { orderPanelServices } from '../../../../redux/orderPanel/orderPanel.services';
import { Loader } from '../../../../components/ui/Loader';
import PageHeader from '../../../../components/panel/PageHeader';
import './orders.scss';

const EVENTS = [
  'created',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
  'refund_processed',
];

function label(value: string) {
  return value.replace(/_/g, ' ');
}

export default function OrderNotificationSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [mail, setMail] = useState<any>({});
  const [logs, setLogs] = useState<any[]>([]);
  const [token, setToken] = useState('');
  const [smtpPass, setSmtpPass] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [cfg, logRes] = await Promise.all([
        orderPanelServices.http.get('/panel/notifications/settings'),
        orderPanelServices.http.get('/panel/notifications/logs'),
      ]);
      setSettings(cfg.data.settings);
      setMail({
        from_name: cfg.data.mail?.from_name || 'Rajathra',
        from_email: cfg.data.mail?.from_email || '',
        smtp_host: cfg.data.mail?.smtp_host || 'smtp.gmail.com',
        smtp_port: cfg.data.mail?.smtp_port || 587,
        smtp_secure: !!cfg.data.mail?.smtp_secure,
        smtp_user: cfg.data.mail?.smtp_user || '',
        has_password: !!cfg.data.mail?.has_password,
      });
      setLogs(logRes.data.logs || []);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load notification settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await orderPanelServices.http.put('/panel/notifications/settings', {
        ...settings,
        access_token: token || undefined,
        mail: { ...mail, smtp_pass: smtpPass || undefined },
      });
      toast.success('Notification settings saved');
      setToken('');
      setSmtpPass('');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="ord-page">
        <div className="ord-loading"><Loader /><p>Loading notification settings...</p></div>
      </div>
    );
  }

  return (
    <div className="ord-page">
      <div className="ord-panel ord-form-page">
        <PageHeader
          title="Order Notifications"
          icon={<Bell size={16} strokeWidth={1.75} />}
          subtitle="Meta WhatsApp Cloud API and Business SMTP"
          showSearch={false}
          extraActions={
            <Link to="/panel/orders" className="panel-page-header-btn">
              <ArrowLeft size={15} strokeWidth={1.75} /> Back to Orders
            </Link>
          }
        />

        <div className="ord-form-page-body">
          <section className="ord-card">
            <div className="ord-card-head"><h3>Channels</h3></div>
            <div className="ord-form-grid">
              <label className="ord-check">
                <input
                  type="checkbox"
                  checked={!!Number(settings.whatsapp_enabled)}
                  onChange={(e) => setSettings({ ...settings, whatsapp_enabled: e.target.checked ? 1 : 0 })}
                />
                <span>Enable WhatsApp</span>
              </label>
              <label className="ord-check">
                <input
                  type="checkbox"
                  checked={!!Number(settings.email_enabled)}
                  onChange={(e) => setSettings({ ...settings, email_enabled: e.target.checked ? 1 : 0 })}
                />
                <span>Enable Email</span>
              </label>
              <label>
                <span>WhatsApp phone number ID</span>
                <input
                  className="ord-input"
                  value={settings.phone_number_id || ''}
                  onChange={(e) => setSettings({ ...settings, phone_number_id: e.target.value })}
                />
              </label>
              <label>
                <span>WhatsApp access token {settings.has_access_token ? '(saved)' : ''}</span>
                <input className="ord-input" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste only when changing" />
              </label>
            </div>
          </section>

          <section className="ord-card">
            <div className="ord-card-head"><h3>Business SMTP</h3></div>
            <div className="ord-form-grid">
              <label><span>From name</span><input className="ord-input" value={mail.from_name || ''} onChange={(e) => setMail({ ...mail, from_name: e.target.value })} /></label>
              <label><span>From email</span><input className="ord-input" value={mail.from_email || ''} onChange={(e) => setMail({ ...mail, from_email: e.target.value })} /></label>
              <label><span>SMTP host</span><input className="ord-input" value={mail.smtp_host || ''} onChange={(e) => setMail({ ...mail, smtp_host: e.target.value })} /></label>
              <label><span>SMTP port</span><input className="ord-input" type="number" value={mail.smtp_port || 587} onChange={(e) => setMail({ ...mail, smtp_port: e.target.value })} /></label>
              <label><span>SMTP user</span><input className="ord-input" value={mail.smtp_user || ''} onChange={(e) => setMail({ ...mail, smtp_user: e.target.value })} /></label>
              <label><span>SMTP password {mail.has_password ? '(saved)' : ''}</span><input className="ord-input" type="password" value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} /></label>
              <label className="ord-check" style={{ alignSelf: 'end' }}>
                <input type="checkbox" checked={!!mail.smtp_secure} onChange={(e) => setMail({ ...mail, smtp_secure: e.target.checked })} />
                <span>Use SSL</span>
              </label>
            </div>
          </section>

          <section className="ord-card">
            <div className="ord-card-head"><h3>Event controls</h3></div>
            <div className="ord-table-wrap">
              <table className="ord-table">
                <thead>
                  <tr><th>Event</th><th>WhatsApp</th><th>Email</th></tr>
                </thead>
                <tbody>
                  {EVENTS.map((event) => (
                    <tr key={event}>
                      <td className="capitalize">{label(event)}</td>
                      <td>
                        <input
                          type="checkbox"
                          checked={!!settings.events?.[event]?.whatsapp}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              events: {
                                ...settings.events,
                                [event]: { ...(settings.events?.[event] || {}), whatsapp: e.target.checked },
                              },
                            })
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={!!settings.events?.[event]?.email}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              events: {
                                ...settings.events,
                                [event]: { ...(settings.events?.[event] || {}), email: e.target.checked },
                              },
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ord-card">
            <div className="ord-card-head"><h3>Templates</h3></div>
            <div className="ord-form-grid">
              {EVENTS.map((event) => (
                <label key={event} className="ord-span-2">
                  <span>{label(event)} WhatsApp template</span>
                  <textarea
                    className="ord-input"
                    rows={5}
                    value={settings.templates?.[event]?.whatsapp || ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        templates: {
                          ...settings.templates,
                          [event]: { ...(settings.templates?.[event] || {}), whatsapp: e.target.value },
                        },
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="ord-card">
            <div className="ord-card-head"><h3>Delivery logs</h3></div>
            <div className="ord-table-wrap">
              <table className="ord-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Event</th>
                    <th>Channel</th>
                    <th>Recipient</th>
                    <th>Status</th>
                    <th>Error</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 && (
                    <tr><td colSpan={7}>No notification attempts yet</td></tr>
                  )}
                  {logs.map((log) => (
                    <tr key={log.notifyLogID}>
                      <td>{log.order_number || log.orderID}</td>
                      <td className="capitalize">{label(log.event_key)}</td>
                      <td>{log.channel}</td>
                      <td>{log.recipient || '—'}</td>
                      <td className="capitalize">{log.status}</td>
                      <td>{log.error_message || log.skip_reason || '—'}</td>
                      <td>
                        {log.status === 'failed' && (
                          <button
                            type="button"
                            className="ord-mini-btn"
                            onClick={async () => {
                              try {
                                await orderPanelServices.http.post(`/panel/notifications/logs/${log.notifyLogID}/retry`);
                                toast.success('Retry finished');
                                await load();
                              } catch (e: any) {
                                toast.error(e.response?.data?.message || 'Retry failed');
                              }
                            }}
                          >
                            Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="ord-form-page-actions">
            <button type="button" className="ord-btn-primary" disabled={saving} onClick={save}>
              <Save size={15} /> {saving ? 'Saving…' : 'Save notification settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
