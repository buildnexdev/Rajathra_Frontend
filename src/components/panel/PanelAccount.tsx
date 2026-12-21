import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { BadgeCheck, KeyRound, LogOut } from 'lucide-react';
import { RootState } from '../../redux/store';
import { logoutRequest } from '../../redux/auth/auth.action';

function roleLabel(role: unknown) {
  if (!role) return 'Staff';
  if (typeof role === 'string') return role;
  if (typeof role === 'object' && role !== null && 'name' in role) {
    return String((role as { name?: string }).name || 'Staff');
  }
  return 'Staff';
}

export default function PanelAccount({ collapsed }: { collapsed: boolean }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((s: RootState) => s.auth);

  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const initials = (user?.name || 'U').slice(0, 1).toUpperCase();
  const role = roleLabel(user?.role);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const logout = () => {
    setMenuOpen(false);
    dispatch(logoutRequest());
    navigate('/login', { replace: true });
  };

  const openForgetPassword = () => {
    setMenuOpen(false);
    navigate('/change-password');
  };

  return (
    <div className="panel-account" ref={rootRef}>
      <button
        type="button"
        className={`panel-account-chip ${menuOpen ? 'is-open' : ''}`}
        aria-expanded={menuOpen}
        title={user?.name || 'Account'}
        onClick={() => setMenuOpen((v) => !v)}
      >
        <span className="panel-account-avatar">{initials}</span>
        {!collapsed && (
          <span className="panel-account-meta">
            <strong>
              {user?.name || 'User'}
              <BadgeCheck size={13} />
            </strong>
            <small>{role}</small>
          </span>
        )}
      </button>

      {menuOpen && (
        <div className="panel-account-pop panel-account-menu" role="menu">
          <div className="panel-account-user">
            <span className="panel-account-avatar">{initials}</span>
            <span>
              <strong>
                {user?.name || 'User'}
                <BadgeCheck size={13} />
              </strong>
              <small>{role}</small>
            </span>
          </div>
          <button type="button" className="panel-account-item" onClick={openForgetPassword}>
            <KeyRound size={16} />
            Forget Password
          </button>
          <div className="panel-account-divider" />
          <button type="button" className="panel-account-logout" onClick={logout}>
            <LogOut size={16} />
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
