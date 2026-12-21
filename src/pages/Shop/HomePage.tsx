import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchHomeRequest } from '../../redux/shop/shop.action';
import { RootState } from '../../redux/store';
import ProductCard from '../../components/shop/ProductCard';
import ShopBanner from '../../components/shop/ShopBanner';
import { Loader } from '../../components/ui/Loader';
import { COMPANY_NAME, COMPANY_TAGLINE, resolveBrandMediaUrl } from '../../utils/brand';
import apiClient from '../../services/apiClient';

function trackBanner(id: number, event: 'impression' | 'click') {
  apiClient.post(`/banners/${id}/track`, { event }, { skipLoading: true } as any).catch(() => undefined);
}

export default function HomePage() {
  const dispatch = useDispatch();
  const { categories, featured, latest, bestSellers, storefront, banners, loading } = useSelector((s: RootState) => s.shop);

  useEffect(() => {
    dispatch(fetchHomeRequest());
  }, [dispatch]);

  const heroBanners = useMemo(
    () => (banners || []).filter((b) => (b.position || b.position_key) === 'homepage_hero'),
    [banners]
  );
  const hero = heroBanners[0] || null;

  useEffect(() => {
    if (hero?.id || hero?.bannerID) trackBanner(Number(hero.id || hero.bannerID), 'impression');
  }, [hero?.id, hero?.bannerID]);

  if (loading && !featured.length && !latest.length) return <Loader />;

  const home = storefront?.homepage || {};
  const branding = storefront?.branding || {};
  const store = storefront?.store || {};
  const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;
  const heroImage =
    resolveBrandMediaUrl(
      hero
        ? isMobile
          ? hero.mobile_image_url || hero.desktop_image_url || hero.image_url
          : hero.desktop_image_url || hero.image_url || hero.mobile_image_url
        : ''
    ) ||
    resolveBrandMediaUrl(home.hero_banners?.[0]?.image_url) ||
    resolveBrandMediaUrl(branding.homepage_banner_url) ||
    'https://images.unsplash.com/photo-1441984904996-e0b241908a37?w=1600';
  const title = hero?.title || home.hero_title || store.store_name || COMPANY_NAME;
  const subtitle = home.hero_subtitle || store.about || COMPANY_TAGLINE;
  const ctaLabel = hero?.cta_text || home.hero_cta_label || 'Shop Collection';
  const ctaLink = hero?.redirect_url || home.hero_cta_link || '/shop';
  const primary = branding.primary_color || '#b45309';
  const showCategories = home.show_featured_categories !== false;
  const showFeatured = home.show_featured_products !== false;
  const showNew = home.show_new_arrivals !== false;
  const showBest = home.show_best_sellers !== false;
  const hasCmsPromo = (banners || []).some((b) => (b.position || b.position_key) === 'promotional');
  const showPromo =
    home.show_promotional !== false &&
    (hasCmsPromo || home.promo_title || home.promo_text || home.promo_image_url);

  return (
    <div style={{ ['--shop-primary' as any]: primary }}>
      <section className="relative min-h-[70vh] overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${heroImage}')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
        <div className="relative mx-auto flex min-h-[70vh] max-w-7xl items-center px-4 py-16">
          <div className="max-w-xl text-white">
            <p className="mb-3 text-sm uppercase tracking-[0.25em] text-amber-200">{subtitle}</p>
            <h1 className="font-display text-5xl md:text-6xl" style={{ fontFamily: branding.font_heading || undefined }}>
              {title}
            </h1>
            <p className="mt-4 text-lg text-white/85">
              {store.about || 'Retail, POS, e-commerce and inventory — one platform for every shop.'}
            </p>
            <div className="mt-8 flex gap-3">
              {/^https?:\/\//i.test(ctaLink) ? (
                <a
                  href={ctaLink}
                  target={hero?.open_in_new_tab ? '_blank' : undefined}
                  rel={hero?.open_in_new_tab ? 'noreferrer' : undefined}
                  className="rounded-lg px-5 py-3 text-sm font-semibold text-white"
                  style={{ background: primary }}
                  onClick={() => hero && trackBanner(Number(hero.id || hero.bannerID), 'click')}
                >
                  {ctaLabel}
                </a>
              ) : (
                <Link
                  to={ctaLink}
                  className="rounded-lg px-5 py-3 text-sm font-semibold text-white"
                  style={{ background: primary }}
                  onClick={() => hero && trackBanner(Number(hero.id || hero.bannerID), 'click')}
                >
                  {ctaLabel}
                </Link>
              )}
              <Link to="/shop" className="rounded-lg border border-white/40 px-5 py-3 text-sm font-semibold text-white">
                Browse all
              </Link>
            </div>
          </div>
        </div>
      </section>

      {showCategories && (
        <section className="mx-auto max-w-7xl px-4 py-14">
          <h2 className="font-display text-3xl">Shop by Category</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat: any) => (
              <Link key={cat.id || cat.categoryID} to={`/shop?category=${cat.slug}`} className="rounded-2xl bg-white p-5 ring-1 ring-stone-200 transition hover:shadow-md">
                <h3 className="text-lg font-semibold">{cat.name}</h3>
                <p className="mt-2 text-sm text-slate-600">{cat.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pb-8">
        <ShopBanner banners={banners} position="homepage_middle" heightClass="min-h-[240px]" />
      </section>

      {showPromo && (
        <section className="mx-auto max-w-7xl px-4 pb-6">
          {hasCmsPromo ? (
            <ShopBanner banners={banners} position="promotional" heightClass="min-h-[260px]" />
          ) : (
            <Link
              to={home.promo_link || '/shop'}
              className="flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200 md:flex-row"
            >
              {home.promo_image_url ? (
                <img src={resolveBrandMediaUrl(home.promo_image_url)} alt="" className="h-48 w-full object-cover md:h-auto md:w-1/2" />
              ) : null}
              <div className="flex flex-1 flex-col justify-center p-6">
                <h2 className="font-display text-2xl">{home.promo_title || 'Promotion'}</h2>
                <p className="mt-2 text-slate-600">{home.promo_text}</p>
              </div>
            </Link>
          )}
        </section>
      )}

      {showFeatured && (
        <section className="bg-white/60 py-14">
          <div className="mx-auto max-w-7xl px-4">
            <div className="mb-6 flex items-end justify-between">
              <h2 className="font-display text-3xl">Featured Products</h2>
              <Link to="/shop" className="text-sm" style={{ color: primary }}>View all</Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((p: any) => <ProductCard key={p.id || p.productID} product={p} />)}
            </div>
          </div>
        </section>
      )}

      {showNew && (
        <section className="mx-auto max-w-7xl px-4 py-14">
          <h2 className="mb-6 font-display text-3xl">New Arrivals</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {latest.map((p: any) => <ProductCard key={p.id || p.productID} product={p} />)}
          </div>
        </section>
      )}

      {showBest && bestSellers?.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-14">
          <h2 className="mb-6 font-display text-3xl">Best Sellers</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {bestSellers.map((p: any) => <ProductCard key={p.id || p.productID} product={p} />)}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pb-14">
        <ShopBanner banners={banners} position="footer" heightClass="min-h-[180px]" />
      </section>
    </div>
  );
}
