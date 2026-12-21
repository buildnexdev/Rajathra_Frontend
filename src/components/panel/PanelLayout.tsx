import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Menu } from 'lucide-react';
import { RootState } from '../../redux/store';
import { REPORT_MENU_ITEMS, PANEL_MODULES, hasRight } from '../../utils/access';
import PanelAside from './PanelAside';
import DefaultFooter from './DefaultFooter';
import './PanelLayout.scss';
import './pageHeader.scss';
import './panelTable.scss';

const THEME_KEY = 'rajathra-panel-theme';

export default function PanelLayout() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    window.localStorage.setItem(THEME_KEY, 'light');
  }, []);

  const visible = (() => {
    const base = PANEL_MODULES.filter((m) => {
      if ('hideInMenu' in m && m.hideInMenu) return false;
      return hasRight(rights, user, m.key, 'view');
    });

    // Per-report ACL (falls back to coarse report/finance via hasRight)
    const reportMenus = REPORT_MENU_ITEMS.filter((r) => hasRight(rights, user, r.key, 'view')).map((r) => ({
      key: r.key,
      label: r.label,
      path: r.path,
      group: 'Report' as const,
    }));

    return [...base, ...reportMenus];
  })();

  useEffect(() => {
    const prevHtml = document.documentElement.style.overflow;
    const prevBody = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, []);

  return (
    <div className="panel-shell">
      <PanelAside
        items={visible}
        collapsed={collapsed}
        onToggle={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="panel-main">
        <button
          type="button"
          className="panel-mobile-menu md-only-hide"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>
        <main className="panel-content">
          <Outlet />
        </main>
        <DefaultFooter />
      </div>
    </div>
  );
}
