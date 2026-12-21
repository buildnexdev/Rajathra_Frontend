/**
 * Animated 404 page for unknown panel / app routes.
 */
import { Link } from 'react-router-dom';
import { ArrowLeft, Home, Search } from 'lucide-react';
import logo from '../../assets/Logo/rajathra-logo-transparent.png';
import './NotFound.scss';

export default function NotFoundPage() {
  return (
    <div className="nf-page">
      <div className="nf-card">
        <div className="nf-visual" aria-hidden>
          <span className="nf-orbit" />
          <span className="nf-orbit is-delay" />
          <img src={logo} alt="" className="nf-logo" />
          <strong className="nf-code">404</strong>
        </div>
        <h1>Page not found</h1>
        <p>
          The page you are looking for does not exist, was moved, or you may not have access.
          Try going back to the dashboard.
        </p>
        <div className="nf-actions">
          <button type="button" className="nf-btn ghost" onClick={() => window.history.back()}>
            <ArrowLeft size={15} /> Go back
          </button>
          <Link to="/panel" className="nf-btn primary">
            <Home size={15} /> Dashboard
          </Link>
          <Link to="/panel/products" className="nf-btn navy">
            <Search size={15} /> Products
          </Link>
        </div>
      </div>
    </div>
  );
}
