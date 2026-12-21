/**
 * Lightweight bar charts for report analytics (CSS-based, no chart lib required).
 */
type Point = { name: string; value: number };

type Props = {
  title?: string;
  series?: Point[] | null;
  secondary?: { title: string; series: Point[] } | null;
};

function maxOf(series: Point[]) {
  return Math.max(1, ...series.map((p) => Math.abs(Number(p.value) || 0)));
}

function BarBlock({ title, series }: { title: string; series: Point[] }) {
  if (!series?.length) return null;
  const max = maxOf(series);
  return (
    <div className="rs-chart-card">
      <h3>{title}</h3>
      <div className="rs-chart-bars">
        {series.slice(0, 12).map((p) => {
          const v = Number(p.value) || 0;
          const pct = Math.max(4, Math.round((Math.abs(v) / max) * 100));
          return (
            <div key={p.name} className="rs-chart-row">
              <span className="rs-chart-label" title={p.name}>{p.name}</span>
              <div className="rs-chart-track">
                <div className={`rs-chart-fill ${v < 0 ? 'is-neg' : ''}`} style={{ width: `${pct}%` }} />
              </div>
              <span className="rs-chart-value">
                {Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ReportCharts({ title = 'Trend', series, secondary }: Props) {
  const primary = (series || []).filter((p) => p && p.name != null);
  if (!primary.length && !secondary?.series?.length) return null;
  return (
    <div className="rs-charts">
      {primary.length > 0 && <BarBlock title={title} series={primary} />}
      {secondary?.series?.length ? <BarBlock title={secondary.title} series={secondary.series} /> : null}
    </div>
  );
}
