/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Shop Layout for the Rajathra website
 * Edit Date: 2026-12-16
*/
import { useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ShoppingBag, Heart, User } from 'lucide-react';
import { RootState } from '../../redux/store';
import { logoutRequest } from '../../redux/auth/auth.action';
import { fetchHomeRequest } from '../../redux/shop/shop.action';
import { COMPANY_LOGO, COMPANY_NAME, COMPANY_TAGLINE, resolveBrandMediaUrl } from '../../utils/brand';

export default function ShopLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((s: RootState) => s.auth);
  const cartCount = useSelector((s: RootState) => s.cart.count);
  const storefront = useSelector((s: RootState) => s.shop.storefront);

  useEffect(() => {
    if (!storefront) dispatch(fetchHomeRequest());
  }, [dispatch, storefront]);

  useEffect(() => {
    const title = storefront?.seo?.meta_title || storefront?.store?.store_name;
    const description = storefront?.seo?.meta_description;
    const favicon = resolveBrandMediaUrl(storefront?.store?.favicon_url || storefront?.branding?.favicon_url);
    if (title) document.title = title;
    if (description) {
      let meta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'description';
        document.head.appendChild(meta);
      }
      meta.content = description;
    }
    if (favicon) {
      let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = favicon;
    }
  }, [storefront]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium ${isActive ? 'text-primary-700' : 'text-slate-600 hover:text-slate-900'}`;

  const storeName = storefront?.store?.store_name || COMPANY_NAME;
  const tagline = storefront?.homepage?.hero_subtitle || storefront?.store?.about || COMPANY_TAGLINE;
  const logo = resolveBrandMediaUrl(storefront?.branding?.logo_url || storefront?.store?.logo_url) || COMPANY_LOGO;
  const primary = storefront?.branding?.primary_color || '#b45309';
  const shipping = storefront?.shipping || {};
  const payments = storefront?.payments || {};
  const freeAbove = Number(shipping.free_shipping_threshold || 0);
  const paymentBits = [
    payments.cod_enabled ? 'COD' : null,
    payments.upi_enabled ? 'UPI' : null,
    payments.online_enabled ? 'Online' : null,
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-[#f7f4ef] text-slate-900" style={{ ['--shop-primary' as any]: primary }}>
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#f7f4ef]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-4">
          <Link to="/" className="flex items-center gap-2 font-display text-2xl tracking-tight text-slate-900">
            <img src={logo} alt={storeName} className="h-11 w-auto max-w-[220px] object-contain" />
          </Link>
          <nav className="ml-4 hidden items-center gap-5 md:flex">
            <NavLink to="/shop" className={linkClass}>Shop</NavLink>
            <NavLink to="/shop?category=men" className={linkClass}>Men</NavLink>
            <NavLink to="/shop?category=women" className={linkClass}>Women</NavLink>
            <NavLink to="/shop?category=kids" className={linkClass}>Kids</NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <Link to="/wishlist" className="rounded-full p-2 hover:bg-white"><Heart size={18} /></Link>
                <Link to="/cart" className="relative rounded-full p-2 hover:bg-white">
                  <ShoppingBag size={18} />
                  {cartCount > 0 && (
                    <span className="absolute -right-1 -top-1 rounded-full px-1.5 text-[10px] text-white" style={{ background: primary }}>
                      {cartCount}
                    </span>
                  )}
                </Link>
                <Link to="/profile" className="rounded-full p-2 hover:bg-white"><User size={18} /></Link>
                {user?.role === 'admin' && (
                  <Link to="/admin" className="text-sm font-medium" style={{ color: primary }}>Admin</Link>
                )}
                <button
                  type="button"
                  className="text-sm text-slate-600"
                  onClick={() => {
                    dispatch(logoutRequest());
                    navigate('/login');
                  }}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium">Login</Link>
                <Link to="/register" className="rounded-lg px-3 py-2 text-sm text-white" style={{ background: primary }}>Register</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="mt-16 border-t border-stone-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
          <div>
            <h3 className="font-display text-xl">{storeName}</h3>
            <p className="mt-2 text-sm text-slate-600">{tagline}</p>
            {storefront?.store?.phone ? <p className="mt-2 text-sm text-slate-600">Phone: {storefront.store.phone}</p> : null}
            {storefront?.store?.email ? <p className="text-sm text-slate-600">Email: {storefront.store.email}</p> : null}
          </div>
          <div className="text-sm text-slate-600">
            <p className="font-medium text-slate-900">Shop</p>
            <Link to="/shop?category=men" className="mt-2 block">Men</Link>
            <Link to="/shop?category=women" className="block">Women</Link>
            <Link to="/shop?category=kids" className="block">Kids</Link>
          </div>
          <div className="text-sm text-slate-600">
            <p className="font-medium text-slate-900">Help</p>
            <p className="mt-2">
              {freeAbove > 0
                ? `Free shipping above ₹${freeAbove}`
                : shipping.shipping_note || 'Shipping charges apply at checkout'}
            </p>
            <p>
              {paymentBits.length ? `${paymentBits.join(' · ')} available` : 'Checkout payment options apply'}
              {' · '}
              Track from My Orders
            </p>
            {shipping.estimated_delivery_days_min != null && (
              <p>
                Delivery in {shipping.estimated_delivery_days_min}
                {shipping.estimated_delivery_days_max && shipping.estimated_delivery_days_max !== shipping.estimated_delivery_days_min
                  ? `–${shipping.estimated_delivery_days_max}`
                  : ''}{' '}
                days
              </p>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
