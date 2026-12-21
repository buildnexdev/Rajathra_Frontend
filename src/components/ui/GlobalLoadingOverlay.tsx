/**
 * Full-screen branded spinner while any tracked API request is in flight.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { subscribeGlobalLoading } from '../../utils/globalLoading';
import BrandLoader from './BrandLoader';
import './GlobalLoadingOverlay.scss';

export default function GlobalLoadingOverlay() {
  const [active, setActive] = useState(false);

  useEffect(() => subscribeGlobalLoading((isActive) => setActive(isActive)), []);

  if (!active || typeof document === 'undefined') return null;

  return createPortal(
    <div className="global-loading" role="status" aria-live="polite" aria-busy="true">
      <div className="global-loading-card">
        <BrandLoader size="lg" label="Please wait…" />
      </div>
    </div>,
    document.body
  );
}
