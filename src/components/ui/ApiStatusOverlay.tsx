/**
 * Animated UI for API / HTTP status errors (403, 404, 500, network, …).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CloudOff,
  Lock,
  SearchX,
  ServerCrash,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { subscribeApiStatus, clearApiStatus, type ApiStatusEvent } from '../../utils/apiStatusBus';
import './ApiStatusOverlay.scss';

const META: Record<
  string,
  { title: string; hint: string; Icon: typeof Ban; tone: string }
> = {
  network: {
    title: 'Connection lost',
    hint: 'Check your internet connection and try again.',
    Icon: WifiOff,
    tone: 'is-warn',
  },
  '403': {
    title: 'Access denied',
    hint: 'You do not have permission to perform this action.',
    Icon: Lock,
    tone: 'is-warn',
  },
  '404': {
    title: 'Not found',
    hint: 'The requested resource could not be found on the server.',
    Icon: SearchX,
    tone: 'is-info',
  },
  '408': {
    title: 'Request timeout',
    hint: 'The server took too long to respond. Please retry.',
    Icon: CloudOff,
    tone: 'is-warn',
  },
  '429': {
    title: 'Too many requests',
    hint: 'Please wait a moment before trying again.',
    Icon: ShieldAlert,
    tone: 'is-warn',
  },
  '500': {
    title: 'Server error',
    hint: 'Something went wrong on our side. Please try again shortly.',
    Icon: ServerCrash,
    tone: 'is-danger',
  },
  '502': {
    title: 'Bad gateway',
    hint: 'Upstream service is unavailable. Please retry.',
    Icon: ServerCrash,
    tone: 'is-danger',
  },
  '503': {
    title: 'Service unavailable',
    hint: 'The service is temporarily down for maintenance.',
    Icon: CloudOff,
    tone: 'is-danger',
  },
  default: {
    title: 'Request failed',
    hint: 'An unexpected error occurred.',
    Icon: AlertTriangle,
    tone: 'is-warn',
  },
};

function metaFor(ev: ApiStatusEvent) {
  if (ev.kind === 'network') return META.network;
  const key = String(ev.status || '');
  return META[key] || META.default;
}

export default function ApiStatusOverlay() {
  const [event, setEvent] = useState<ApiStatusEvent | null>(null);

  useEffect(() => subscribeApiStatus(setEvent), []);

  if (!event || typeof document === 'undefined') return null;

  const meta = metaFor(event);
  const Icon = meta.Icon;
  const codeLabel = event.kind === 'network' ? 'OFFLINE' : String(event.status || 'ERROR');

  return createPortal(
    <div className="api-status-overlay" role="alertdialog" aria-modal="true" aria-labelledby="api-status-title">
      <button type="button" className="api-status-backdrop" aria-label="Dismiss" onClick={clearApiStatus} />
      <div className={`api-status-card ${meta.tone}`}>
        <button type="button" className="api-status-close" onClick={clearApiStatus} aria-label="Close">
          <X size={16} />
        </button>
        <div className="api-status-visual" aria-hidden>
          <span className="api-status-pulse" />
          <span className="api-status-icon"><Icon size={28} /></span>
          <strong className="api-status-code">{codeLabel}</strong>
        </div>
        <h2 id="api-status-title">{meta.title}</h2>
        <p>{event.message || meta.hint}</p>
        <div className="api-status-actions">
          <button type="button" className="api-status-btn ghost" onClick={clearApiStatus}>
            Dismiss
          </button>
          <button
            type="button"
            className="api-status-btn primary"
            onClick={() => {
              clearApiStatus();
              window.location.reload();
            }}
          >
            Retry
          </button>
          <Link to="/panel" className="api-status-btn navy" onClick={clearApiStatus}>
            Dashboard
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
