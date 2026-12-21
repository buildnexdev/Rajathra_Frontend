import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../services/apiClient';
import { resolveBrandMediaUrl } from '../../utils/brand';

type Props = {
  banners: any[];
  position: string;
  className?: string;
  heightClass?: string;
};

function track(id: number, event: 'impression' | 'click') {
  apiClient.post(`/banners/${id}/track`, { event }, { skipLoading: true } as any).catch(() => undefined);
}

export default function ShopBanner({ banners, position, className = '', heightClass = 'min-h-[220px]' }: Props) {
  const rows = useMemo(
    () => (banners || []).filter((b) => (b.position || b.position_key) === position),
    [banners, position]
  );
  const [index, setIndex] = useState(0);
  const current = rows[index] || null;
  const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;

  useEffect(() => {
    setIndex(0);
  }, [position, rows.length]);

  useEffect(() => {
    if (!current?.id && !current?.bannerID) return;
    track(Number(current.id || current.bannerID), 'impression');
  }, [current?.id, current?.bannerID]);

  useEffect(() => {
    if (rows.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % rows.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [rows.length]);

  if (!current) return null;

  const image = resolveBrandMediaUrl(
    isMobile
      ? current.mobile_image_url || current.desktop_image_url || current.image_url
      : current.desktop_image_url || current.image_url || current.mobile_image_url
  );
  if (!image) return null;

  const href = current.redirect_url || '';
  const target = current.open_in_new_tab ? '_blank' : undefined;
  const rel = current.open_in_new_tab ? 'noreferrer' : undefined;
  const onClick = () => track(Number(current.id || current.bannerID), 'click');

  const content = (
    <div className={`relative overflow-hidden rounded-2xl ${heightClass} ${className}`}>
      <img src={image} alt={current.alt_text || current.title || 'Banner'} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
        {current.title ? <h3 className="font-display text-2xl">{current.title}</h3> : null}
        {current.cta_text ? (
          <span className="mt-3 inline-flex rounded-lg bg-white/95 px-3 py-2 text-sm font-semibold text-slate-900">
            {current.cta_text}
          </span>
        ) : null}
      </div>
    </div>
  );

  if (!href || current.link_type === 'none') return content;

  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} target={target} rel={rel} onClick={onClick}>
        {content}
      </a>
    );
  }

  return (
    <Link to={href} target={target} rel={rel} onClick={onClick}>
      {content}
    </Link>
  );
}
