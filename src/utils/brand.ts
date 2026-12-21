/**
 * Global product branding — Rajathra
 * Tenant (login company) branding falls back to these defaults.
 */
import companyLogo from '../assets/Logo/rajathra-logo-nav.png';
import companyMark from '../assets/Logo/rajathra-mark-nav.png';

// This is Used to Get the Company Name
export const COMPANY_NAME = 'Rajathra';
// This is Used to Get the Company Short Name
export const COMPANY_SHORT = 'Rajathra';
// This is Used to Get the Company Tagline
export const COMPANY_TAGLINE = 'A Clothing Emporium';
// This is Used to Get the Company Features
export const COMPANY_FEATURES = 'Clothing · Fashion · POS · E-commerce · Inventory';
// This is Used to Get the Company Support Email
export const COMPANY_SUPPORT_EMAIL = 'support@rajathra.com';
// This is Used to Get the Company Logo
export const COMPANY_LOGO = companyLogo;
// This is Used to Get the Company Mark
export const COMPANY_MARK = companyMark;

// This is Used to Get the API Origin
const API_ORIGIN = String((import.meta as any).env?.VITE_API_URL || '')
  .replace(/\/api\/?$/, '')
  .replace(/\/$/, '');

// This is Used to Resolve the Brand Media URL
export function resolveBrandMediaUrl(path?: string | null) {
  if (!path) return '';
  // This is Used to Check if the Path is a URL
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:') || path.startsWith('data:')) return path;
  // This is Used to Check if the Path is a Relative Path
  if (path.startsWith('/')) {
    const origin = API_ORIGIN || (typeof window !== 'undefined' ? window.location.origin : '');
    return `${origin}${path}`;
  }
  return path;
}

// This is Used to Get the Company Logo Source
export function companyLogoSrc() {
  try {
    if (/^https?:\/\//i.test(companyLogo)) return companyLogo;
    const path = companyLogo.startsWith('/') ? companyLogo : `/${companyLogo}`;
    return `${window.location.origin}${path}`;
  } catch {
    return '';
  }
}

// This is Used to Get the Tenant User
type TenantUser = {
  companyName?: string | null;
  companyLogo?: string | null;
  companyWebsite?: string | null;
} | null | undefined;

// This is Used to Get the Tenant Brand
export function tenantBrand(user?: TenantUser) {
  const name = String(user?.companyName || '').trim() || COMPANY_NAME;
  const customLogo = resolveBrandMediaUrl(user?.companyLogo);
  // This is Used to Get the Custom Logo
  const logo = customLogo || COMPANY_MARK;
  // This is Used to Get the Logo Wide
  const logoWide = customLogo ? '' : COMPANY_LOGO;
  // This is Used to Get the Website
  const website = String(user?.companyWebsite || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '');
  // This is Used to Get the Subtitle
  const subtitle = website || (name === COMPANY_NAME ? COMPANY_TAGLINE : '');
  // This is Used to Return the Tenant Brand
  return { name, logo, logoWide, subtitle };
}
