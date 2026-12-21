import type { ReportKpi } from './reportUi.types';

export default function ReportKpis({ items }: { items: ReportKpi[] }) {
  if (!items.length) return null;
  return (
    <div className="rs-kpis" style={{ ['--rs-kpi-count' as string]: String(items.length) }}>
      {items.map((k) => (
        <div key={k.key} className="rs-kpi">
          <span className="rs-kpi-label">{k.label}</span>
          <strong className="rs-kpi-value">{k.value}</strong>
        </div>
      ))}
    </div>
  );
}
