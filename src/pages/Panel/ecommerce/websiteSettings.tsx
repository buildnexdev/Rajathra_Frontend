/**
 * E-commerce storefront configuration (Website Settings).
 */
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Globe,
  Save,
  RotateCcw,
  Upload,
  Monitor,
  Smartphone,
  Store,
  Palette,
  LayoutTemplate,
  Search,
  Truck,
  CreditCard,
  Bell,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import { resolveBrandMediaUrl } from '../../../utils/brand';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import './websiteSettings.scss';

type SectionKey =
  | 'store'
  | 'branding'
  | 'homepage'
  | 'seo'
  | 'shipping'
  | 'payments'
  | 'notifications'
  | 'policies';

const SECTIONS: Array<{ key: SectionKey; label: string; icon: any }> = [
  { key: 'store', label: 'Store Information', icon: Store },
  { key: 'branding', label: 'Branding', icon: Palette },
  { key: 'homepage', label: 'Homepage', icon: LayoutTemplate },
  { key: 'seo', label: 'Domain & SEO', icon: Search },
  { key: 'shipping', label: 'Shipping', icon: Truck },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'policies', label: 'Policies', icon: FileText },
];

const emptySettings = () => ({
  store: {
    store_name: '',
    logo_url: '',
    favicon_url: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    gstin: '',
    about: '',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  branding: {
    primary_color: '#b45309',
    secondary_color: '#0f172a',
    font_heading: 'Playfair Display',
    font_body: 'DM Sans',
    homepage_banner_url: '',
    logo_url: '',
    favicon_url: '',
  },
  homepage: {
    hero_title: '',
    hero_subtitle: '',
    hero_cta_label: 'Shop Collection',
    hero_cta_link: '/shop',
    hero_banners: [] as Array<{ image_url: string; title: string; link: string; sort: number }>,
    show_featured_products: true,
    show_featured_categories: true,
    show_promotional: true,
    show_new_arrivals: true,
    show_best_sellers: true,
    promo_title: '',
    promo_text: '',
    promo_image_url: '',
    promo_link: '/shop',
  },
  seo: {
    custom_domain: '',
    meta_title: '',
    meta_description: '',
    seo_keywords: '',
    social_image_url: '',
    sitemap_enabled: true,
    robots_txt: '',
  },
  shipping: {
    shipping_charge: 0,
    free_shipping_threshold: 0,
    delivery_locations: '',
    delivery_pincodes: '',
    estimated_delivery_days_min: 3,
    estimated_delivery_days_max: 7,
    shipping_note: '',
  },
  payments: {
    cod_enabled: true,
    upi_enabled: true,
    online_enabled: false,
    upi_id: '',
    gateway_provider: '',
    gateway_mode: 'test',
    payment_note: '',
  },
  notifications: {
    whatsapp_enabled: true,
    email_enabled: true,
    sms_enabled: false,
    order_placed_template: '',
    order_shipped_template: '',
    order_delivered_template: '',
  },
  policies: {
    privacy_policy: '',
    terms_and_conditions: '',
    return_policy: '',
    refund_policy: '',
    shipping_policy: '',
  },
});

function deepSet(source: any, path: string[], value: any) {
  const next = structuredClone(source);
  let cursor = next;
  for (let i = 0; i < path.length - 1; i += 1) {
    cursor[path[i]] = cursor[path[i]] ?? {};
    cursor = cursor[path[i]];
  }
  cursor[path[path.length - 1]] = value;
  return next;
}

export default function WebsiteSettingsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canEdit = hasRight(rights, user, 'order', 'edit');
  const [section, setSection] = useState<SectionKey>('store');
  const [settings, setSettings] = useState<any>(emptySettings());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/ecommerce/storefront-settings');
      setSettings({ ...emptySettings(), ...(data.settings || {}) });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load website settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setField = (path: string[], value: any) => {
    setSettings((prev: any) => deepSet(prev, path, value));
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await apiClient.post('/panel/upload/product-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Image uploaded');
      return data.url || data.path || data.image_url || null;
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Image upload failed');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const onPickImage = async (path: string[]) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const url = await uploadImage(file);
      if (url) setField(path, url);
    };
    input.click();
  };

  const save = async () => {
    if (!canEdit) {
      toast.error('No permission to edit website settings');
      return;
    }
    setSaving(true);
    try {
      const { data } = await apiClient.put('/panel/ecommerce/storefront-settings', { settings });
      setSettings({ ...emptySettings(), ...(data.settings || settings) });
      toast.success('Website settings saved');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!canEdit) return;
    if (!window.confirm('Reset website settings to company defaults?')) return;
    setSaving(true);
    try {
      const { data } = await apiClient.post('/panel/ecommerce/storefront-settings/reset');
      setSettings({ ...emptySettings(), ...(data.settings || {}) });
      toast.success('Settings reset');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not reset settings');
    } finally {
      setSaving(false);
    }
  };

  const logoPreview = resolveBrandMediaUrl(settings.branding?.logo_url || settings.store?.logo_url);
  const bannerPreview = resolveBrandMediaUrl(
    settings.homepage?.hero_banners?.[0]?.image_url ||
      settings.branding?.homepage_banner_url ||
      ''
  );
  const primary = settings.branding?.primary_color || '#b45309';
  const secondary = settings.branding?.secondary_color || '#0f172a';

  const heroBanners = useMemo(
    () => (Array.isArray(settings.homepage?.hero_banners) ? settings.homepage.hero_banners : []),
    [settings.homepage?.hero_banners]
  );

  if (loading) {
    return (
      <div className="ws-page">
        <div className="ws-loading">
          <Loader />
          <p>Loading website settings…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ws-page">
      <div className="ws-panel">
        <PageHeader
          title="Website Settings"
          icon={<Globe size={16} strokeWidth={1.75} />}
          subtitle="E-commerce storefront configuration · live shop reflects saved values"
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
            canEdit ? (
              <>
                <button type="button" className="panel-page-header-btn" onClick={reset} disabled={saving}>
                  <RotateCcw size={15} /> Reset
                </button>
                <button type="button" className="panel-page-header-btn" onClick={save} disabled={saving || uploading}>
                  <Save size={15} /> {saving ? 'Saving…' : 'Save'}
                </button>
              </>
            ) : null
          }
        />

        <div className="ws-layout">
          <aside className="ws-nav" aria-label="Settings sections">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={section === item.key ? 'is-on' : ''}
                  onClick={() => setSection(item.key)}
                >
                  <Icon size={15} /> {item.label}
                </button>
              );
            })}
          </aside>

          <div className="ws-main">
            {section === 'store' && (
              <section className="ws-card">
                <h2>Store Information</h2>
                <div className="ws-grid">
                  <label>Store name<input className="ws-input" value={settings.store.store_name} onChange={(e) => setField(['store', 'store_name'], e.target.value)} /></label>
                  <label>Phone<input className="ws-input" value={settings.store.phone} onChange={(e) => setField(['store', 'phone'], e.target.value)} /></label>
                  <label>WhatsApp<input className="ws-input" value={settings.store.whatsapp} onChange={(e) => setField(['store', 'whatsapp'], e.target.value)} /></label>
                  <label>Email<input className="ws-input" type="email" value={settings.store.email} onChange={(e) => setField(['store', 'email'], e.target.value)} /></label>
                  <label>GSTIN<input className="ws-input" value={settings.store.gstin} onChange={(e) => setField(['store', 'gstin'], e.target.value.toUpperCase())} /></label>
                  <label>Currency
                    <select className="ws-input" value={settings.store.currency} onChange={(e) => setField(['store', 'currency'], e.target.value)}>
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="AED">AED</option>
                    </select>
                  </label>
                  <label>Timezone
                    <select className="ws-input" value={settings.store.timezone} onChange={(e) => setField(['store', 'timezone'], e.target.value)}>
                      <option value="Asia/Kolkata">Asia/Kolkata</option>
                      <option value="Asia/Dubai">Asia/Dubai</option>
                      <option value="UTC">UTC</option>
                    </select>
                  </label>
                  <label className="span-2">Address<textarea className="ws-input" rows={2} value={settings.store.address} onChange={(e) => setField(['store', 'address'], e.target.value)} /></label>
                  <label className="span-2">About store<textarea className="ws-input" rows={3} value={settings.store.about} onChange={(e) => setField(['store', 'about'], e.target.value)} /></label>
                  <div className="ws-upload-field">
                    <label>Store logo</label>
                    <div className="ws-upload-row">
                      {settings.store.logo_url ? <img src={resolveBrandMediaUrl(settings.store.logo_url)} alt="" /> : <span>No logo</span>}
                      <button type="button" className="ws-btn" disabled={!canEdit || uploading} onClick={() => onPickImage(['store', 'logo_url'])}><Upload size={14} /> Upload</button>
                    </div>
                  </div>
                  <div className="ws-upload-field">
                    <label>Favicon</label>
                    <div className="ws-upload-row">
                      {settings.store.favicon_url ? <img src={resolveBrandMediaUrl(settings.store.favicon_url)} alt="" /> : <span>No favicon</span>}
                      <button type="button" className="ws-btn" disabled={!canEdit || uploading} onClick={() => onPickImage(['store', 'favicon_url'])}><Upload size={14} /> Upload</button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {section === 'branding' && (
              <section className="ws-card">
                <h2>Branding & Appearance</h2>
                <div className="ws-grid">
                  <label>Primary colour<input className="ws-input" type="color" value={settings.branding.primary_color} onChange={(e) => setField(['branding', 'primary_color'], e.target.value)} /></label>
                  <label>Secondary colour<input className="ws-input" type="color" value={settings.branding.secondary_color} onChange={(e) => setField(['branding', 'secondary_color'], e.target.value)} /></label>
                  <label>Heading font<input className="ws-input" value={settings.branding.font_heading} onChange={(e) => setField(['branding', 'font_heading'], e.target.value)} /></label>
                  <label>Body font<input className="ws-input" value={settings.branding.font_body} onChange={(e) => setField(['branding', 'font_body'], e.target.value)} /></label>
                  <div className="ws-upload-field">
                    <label>Store logo</label>
                    <div className="ws-upload-row">
                      {settings.branding.logo_url || settings.store.logo_url ? (
                        <img src={resolveBrandMediaUrl(settings.branding.logo_url || settings.store.logo_url)} alt="" />
                      ) : <span>No logo</span>}
                      <button type="button" className="ws-btn" disabled={!canEdit || uploading} onClick={() => onPickImage(['branding', 'logo_url'])}><Upload size={14} /> Upload</button>
                    </div>
                  </div>
                  <div className="ws-upload-field">
                    <label>Homepage banner</label>
                    <div className="ws-upload-row">
                      {settings.branding.homepage_banner_url ? <img src={resolveBrandMediaUrl(settings.branding.homepage_banner_url)} alt="" /> : <span>No banner</span>}
                      <button type="button" className="ws-btn" disabled={!canEdit || uploading} onClick={() => onPickImage(['branding', 'homepage_banner_url'])}><Upload size={14} /> Upload</button>
                    </div>
                  </div>
                </div>

                <div className="ws-preview-head">
                  <h3>Live preview</h3>
                  <div className="ws-preview-toggle">
                    <button type="button" className={previewMode === 'desktop' ? 'is-on' : ''} onClick={() => setPreviewMode('desktop')}><Monitor size={14} /> Desktop</button>
                    <button type="button" className={previewMode === 'mobile' ? 'is-on' : ''} onClick={() => setPreviewMode('mobile')}><Smartphone size={14} /> Mobile</button>
                  </div>
                </div>
                <div className={`ws-preview ${previewMode === 'mobile' ? 'is-mobile' : ''}`} style={{ ['--ws-primary' as any]: primary, ['--ws-secondary' as any]: secondary }}>
                  <div className="ws-preview-bar">
                    {logoPreview ? <img src={logoPreview} alt="" /> : <strong>{settings.store.store_name || 'Store'}</strong>}
                    <span style={{ color: primary }}>Shop</span>
                  </div>
                  <div className="ws-preview-hero" style={{ backgroundImage: bannerPreview ? `url(${bannerPreview})` : undefined }}>
                    <div>
                      <p>{settings.homepage.hero_subtitle || 'Storefront preview'}</p>
                      <h4 style={{ fontFamily: settings.branding.font_heading }}>{settings.homepage.hero_title || settings.store.store_name}</h4>
                      <button type="button" style={{ background: primary }}>{settings.homepage.hero_cta_label || 'Shop'}</button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {section === 'homepage' && (
              <section className="ws-card">
                <h2>Homepage Management</h2>
                <div className="ws-grid">
                  <label>Hero title<input className="ws-input" value={settings.homepage.hero_title} onChange={(e) => setField(['homepage', 'hero_title'], e.target.value)} /></label>
                  <label>Hero subtitle<input className="ws-input" value={settings.homepage.hero_subtitle} onChange={(e) => setField(['homepage', 'hero_subtitle'], e.target.value)} /></label>
                  <label>CTA label<input className="ws-input" value={settings.homepage.hero_cta_label} onChange={(e) => setField(['homepage', 'hero_cta_label'], e.target.value)} /></label>
                  <label>CTA link<input className="ws-input" value={settings.homepage.hero_cta_link} onChange={(e) => setField(['homepage', 'hero_cta_link'], e.target.value)} /></label>
                </div>
                <div className="ws-checks">
                  {[
                    ['show_featured_products', 'Featured products'],
                    ['show_featured_categories', 'Featured categories'],
                    ['show_promotional', 'Promotional section'],
                    ['show_new_arrivals', 'New arrivals'],
                    ['show_best_sellers', 'Best sellers'],
                  ].map(([key, label]) => (
                    <label key={key} className="ws-check">
                      <input type="checkbox" checked={!!settings.homepage[key]} onChange={(e) => setField(['homepage', key], e.target.checked)} />
                      {label}
                    </label>
                  ))}
                </div>
                <div className="ws-grid">
                  <label>Promo title<input className="ws-input" value={settings.homepage.promo_title} onChange={(e) => setField(['homepage', 'promo_title'], e.target.value)} /></label>
                  <label>Promo link<input className="ws-input" value={settings.homepage.promo_link} onChange={(e) => setField(['homepage', 'promo_link'], e.target.value)} /></label>
                  <label className="span-2">Promo text<textarea className="ws-input" rows={2} value={settings.homepage.promo_text} onChange={(e) => setField(['homepage', 'promo_text'], e.target.value)} /></label>
                </div>
                <div className="ws-upload-field">
                  <label>Promo image</label>
                  <div className="ws-upload-row">
                    {settings.homepage.promo_image_url ? <img src={resolveBrandMediaUrl(settings.homepage.promo_image_url)} alt="" /> : <span>No image</span>}
                    <button type="button" className="ws-btn" disabled={!canEdit || uploading} onClick={() => onPickImage(['homepage', 'promo_image_url'])}><Upload size={14} /> Upload</button>
                  </div>
                </div>

                <div className="ws-banner-list">
                  <div className="ws-banner-head">
                    <h3>Hero banners</h3>
                    {canEdit && (
                      <button
                        type="button"
                        className="ws-btn"
                        onClick={() =>
                          setField(['homepage', 'hero_banners'], [
                            ...heroBanners,
                            { image_url: '', title: '', link: '/shop', sort: heroBanners.length + 1 },
                          ])
                        }
                      >
                        <Plus size={14} /> Add banner
                      </button>
                    )}
                  </div>
                  {heroBanners.length === 0 ? <p className="ws-muted">No hero banners yet. Upload one or use the branding homepage banner.</p> : null}
                  {heroBanners.map((banner: any, index: number) => (
                    <div key={index} className="ws-banner-row">
                      <div className="ws-upload-row">
                        {banner.image_url ? <img src={resolveBrandMediaUrl(banner.image_url)} alt="" /> : <span>Image</span>}
                        <button
                          type="button"
                          className="ws-btn"
                          disabled={!canEdit || uploading}
                          onClick={() => {
                            const input = document.createElement('input');
                            input.type = 'file';
                            input.accept = 'image/*';
                            input.onchange = async () => {
                              const file = input.files?.[0];
                              if (!file) return;
                              const url = await uploadImage(file);
                              if (!url) return;
                              const next = [...heroBanners];
                              next[index] = { ...next[index], image_url: url };
                              setField(['homepage', 'hero_banners'], next);
                            };
                            input.click();
                          }}
                        >
                          <Upload size={14} />
                        </button>
                      </div>
                      <input className="ws-input" placeholder="Title" value={banner.title || ''} onChange={(e) => {
                        const next = [...heroBanners];
                        next[index] = { ...next[index], title: e.target.value };
                        setField(['homepage', 'hero_banners'], next);
                      }} />
                      <input className="ws-input" placeholder="Link" value={banner.link || ''} onChange={(e) => {
                        const next = [...heroBanners];
                        next[index] = { ...next[index], link: e.target.value };
                        setField(['homepage', 'hero_banners'], next);
                      }} />
                      <button
                        type="button"
                        className="ws-btn danger"
                        disabled={!canEdit}
                        onClick={() => setField(['homepage', 'hero_banners'], heroBanners.filter((_: any, i: number) => i !== index))}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {section === 'seo' && (
              <section className="ws-card">
                <h2>Domain & SEO</h2>
                <div className="ws-grid">
                  <label>Custom domain<input className="ws-input" placeholder="shop.example.com" value={settings.seo.custom_domain} onChange={(e) => setField(['seo', 'custom_domain'], e.target.value)} /></label>
                  <label>Meta title<input className="ws-input" value={settings.seo.meta_title} onChange={(e) => setField(['seo', 'meta_title'], e.target.value)} /></label>
                  <label className="span-2">Meta description<textarea className="ws-input" rows={2} value={settings.seo.meta_description} onChange={(e) => setField(['seo', 'meta_description'], e.target.value)} /></label>
                  <label className="span-2">SEO keywords<input className="ws-input" value={settings.seo.seo_keywords} onChange={(e) => setField(['seo', 'seo_keywords'], e.target.value)} /></label>
                  <div className="ws-upload-field span-2">
                    <label>Social sharing image</label>
                    <div className="ws-upload-row">
                      {settings.seo.social_image_url ? <img src={resolveBrandMediaUrl(settings.seo.social_image_url)} alt="" /> : <span>No image</span>}
                      <button type="button" className="ws-btn" disabled={!canEdit || uploading} onClick={() => onPickImage(['seo', 'social_image_url'])}><Upload size={14} /> Upload</button>
                    </div>
                  </div>
                  <label className="ws-check span-2">
                    <input type="checkbox" checked={!!settings.seo.sitemap_enabled} onChange={(e) => setField(['seo', 'sitemap_enabled'], e.target.checked)} />
                    Enable sitemap hints for crawlers
                  </label>
                  <label className="span-2">robots.txt<textarea className="ws-input mono" rows={5} value={settings.seo.robots_txt} onChange={(e) => setField(['seo', 'robots_txt'], e.target.value)} /></label>
                </div>
              </section>
            )}

            {section === 'shipping' && (
              <section className="ws-card">
                <h2>Shipping & Delivery</h2>
                <div className="ws-grid">
                  <label>Shipping charge (₹)<input className="ws-input" type="number" min={0} value={settings.shipping.shipping_charge} onChange={(e) => setField(['shipping', 'shipping_charge'], Number(e.target.value))} /></label>
                  <label>Free shipping threshold (₹)<input className="ws-input" type="number" min={0} value={settings.shipping.free_shipping_threshold} onChange={(e) => setField(['shipping', 'free_shipping_threshold'], Number(e.target.value))} /></label>
                  <label>Min delivery days<input className="ws-input" type="number" min={0} value={settings.shipping.estimated_delivery_days_min} onChange={(e) => setField(['shipping', 'estimated_delivery_days_min'], Number(e.target.value))} /></label>
                  <label>Max delivery days<input className="ws-input" type="number" min={0} value={settings.shipping.estimated_delivery_days_max} onChange={(e) => setField(['shipping', 'estimated_delivery_days_max'], Number(e.target.value))} /></label>
                  <label className="span-2">Delivery locations<textarea className="ws-input" rows={2} value={settings.shipping.delivery_locations} onChange={(e) => setField(['shipping', 'delivery_locations'], e.target.value)} placeholder="City / state list" /></label>
                  <label className="span-2">Delivery pincodes<textarea className="ws-input" rows={2} value={settings.shipping.delivery_pincodes} onChange={(e) => setField(['shipping', 'delivery_pincodes'], e.target.value)} placeholder="600001, 600002, …" /></label>
                  <label className="span-2">Shipping note<textarea className="ws-input" rows={2} value={settings.shipping.shipping_note} onChange={(e) => setField(['shipping', 'shipping_note'], e.target.value)} /></label>
                </div>
              </section>
            )}

            {section === 'payments' && (
              <section className="ws-card">
                <h2>Payment Settings</h2>
                <div className="ws-checks">
                  <label className="ws-check"><input type="checkbox" checked={!!settings.payments.cod_enabled} onChange={(e) => setField(['payments', 'cod_enabled'], e.target.checked)} /> COD</label>
                  <label className="ws-check"><input type="checkbox" checked={!!settings.payments.upi_enabled} onChange={(e) => setField(['payments', 'upi_enabled'], e.target.checked)} /> UPI</label>
                  <label className="ws-check"><input type="checkbox" checked={!!settings.payments.online_enabled} onChange={(e) => setField(['payments', 'online_enabled'], e.target.checked)} /> Online payment gateway</label>
                </div>
                <div className="ws-grid">
                  <label>UPI ID<input className="ws-input" value={settings.payments.upi_id} onChange={(e) => setField(['payments', 'upi_id'], e.target.value)} placeholder="store@upi" /></label>
                  <label>Gateway provider<input className="ws-input" value={settings.payments.gateway_provider} onChange={(e) => setField(['payments', 'gateway_provider'], e.target.value)} placeholder="Razorpay / PayU / …" /></label>
                  <label>Gateway mode
                    <select className="ws-input" value={settings.payments.gateway_mode} onChange={(e) => setField(['payments', 'gateway_mode'], e.target.value)}>
                      <option value="test">Test</option>
                      <option value="live">Live</option>
                    </select>
                  </label>
                  <label className="span-2">Payment note<textarea className="ws-input" rows={2} value={settings.payments.payment_note} onChange={(e) => setField(['payments', 'payment_note'], e.target.value)} /></label>
                </div>
              </section>
            )}

            {section === 'notifications' && (
              <section className="ws-card">
                <h2>Notifications</h2>
                <div className="ws-checks">
                  <label className="ws-check"><input type="checkbox" checked={!!settings.notifications.whatsapp_enabled} onChange={(e) => setField(['notifications', 'whatsapp_enabled'], e.target.checked)} /> WhatsApp</label>
                  <label className="ws-check"><input type="checkbox" checked={!!settings.notifications.email_enabled} onChange={(e) => setField(['notifications', 'email_enabled'], e.target.checked)} /> Email</label>
                  <label className="ws-check"><input type="checkbox" checked={!!settings.notifications.sms_enabled} onChange={(e) => setField(['notifications', 'sms_enabled'], e.target.checked)} /> SMS</label>
                </div>
                <div className="ws-grid">
                  <label className="span-2">Order placed template<textarea className="ws-input" rows={2} value={settings.notifications.order_placed_template} onChange={(e) => setField(['notifications', 'order_placed_template'], e.target.value)} /></label>
                  <label className="span-2">Order shipped template<textarea className="ws-input" rows={2} value={settings.notifications.order_shipped_template} onChange={(e) => setField(['notifications', 'order_shipped_template'], e.target.value)} /></label>
                  <label className="span-2">Order delivered template<textarea className="ws-input" rows={2} value={settings.notifications.order_delivered_template} onChange={(e) => setField(['notifications', 'order_delivered_template'], e.target.value)} /></label>
                </div>
                <p className="ws-muted">Use placeholders like {'{{name}}'}, {'{{order_number}}'}, {'{{total}}'}, {'{{tracking}}'}.</p>
              </section>
            )}

            {section === 'policies' && (
              <section className="ws-card">
                <h2>Policies & Pages</h2>
                <div className="ws-grid">
                  <label className="span-2">Privacy policy<textarea className="ws-input" rows={4} value={settings.policies.privacy_policy} onChange={(e) => setField(['policies', 'privacy_policy'], e.target.value)} /></label>
                  <label className="span-2">Terms and conditions<textarea className="ws-input" rows={4} value={settings.policies.terms_and_conditions} onChange={(e) => setField(['policies', 'terms_and_conditions'], e.target.value)} /></label>
                  <label className="span-2">Return policy<textarea className="ws-input" rows={4} value={settings.policies.return_policy} onChange={(e) => setField(['policies', 'return_policy'], e.target.value)} /></label>
                  <label className="span-2">Refund policy<textarea className="ws-input" rows={4} value={settings.policies.refund_policy} onChange={(e) => setField(['policies', 'refund_policy'], e.target.value)} /></label>
                  <label className="span-2">Shipping policy<textarea className="ws-input" rows={4} value={settings.policies.shipping_policy} onChange={(e) => setField(['policies', 'shipping_policy'], e.target.value)} /></label>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
