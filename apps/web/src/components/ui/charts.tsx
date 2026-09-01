'use client';

export function Sparkline({
  values,
}: {
  values: number[];
}) {
  const width = 88;
  const height = 36;
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const span = Math.max(1, max - min);
  const pts = values.map((v, i) => {
    const x = values.length <= 1 ? width / 2 : (i / (values.length - 1)) * width;
    const y = height - 4 - ((v - min) / span) * (height - 8);
    return `${x},${y}`;
  });
  const last = values[values.length - 1] ?? 0;
  const lastX = values.length <= 1 ? width / 2 : width;
  const lastY = height - 4 - ((last - min) / span) * (height - 8);
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline points={pts.join(' ')} fill="none" stroke="#22c55e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lastX} cy={lastY} r="2.5" fill="#16a34a" />
    </svg>
  );
}

export function LineChart({
  points,
}: {
  points: Array<{ label: string; revenue: number; orders: number }>;
}) {
  const width = 640;
  const height = 220;
  const pad = { top: 16, right: 12, bottom: 28, left: 44 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(1, ...points.map((p) => p.revenue));
  const coords = points.map((p, i) => {
    const x = pad.left + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
    const y = pad.top + innerH - (p.revenue / max) * innerH;
    return { ...p, x, y };
  });
  const line = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
  const area = coords.length
    ? `${line} L${coords[coords.length - 1].x} ${pad.top + innerH} L${coords[0].x} ${pad.top + innerH} Z`
    : '';

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Revenue over time">
        <defs>
          <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22c55e" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => (
          <line
            key={t}
            x1={pad.left}
            x2={width - pad.right}
            y1={pad.top + innerH * (1 - t)}
            y2={pad.top + innerH * (1 - t)}
            stroke="#eef0f3"
          />
        ))}
        {area ? <path d={area} fill="url(#revFill)" /> : null}
        {line ? <path d={line} fill="none" stroke="#22c55e" strokeWidth="2.5" /> : null}
        {coords.map((p) => (
          <circle key={p.label} cx={p.x} cy={p.y} r="3.5" fill="#15803d" />
        ))}
        {coords.filter((_, i) => i % Math.ceil(coords.length / 6) === 0 || i === coords.length - 1).map((p) => (
          <text key={`l-${p.label}`} x={p.x} y={height - 8} textAnchor="middle" fontSize="10" fill="#6b7280">
            {p.label}
          </text>
        ))}
      </svg>
      <div className="chart-legend">Revenue (₹) · last {points.length} days</div>
    </div>
  );
}

const SOFT_BAR_COLORS = ['#86d5b0', '#f4b183', '#f3d16a', '#8ec5f0', '#e8a0b4', '#b8d47a', '#c4b5fd'];

export function SoftBarChart({
  bars,
}: {
  bars: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="soft-bars" role="img" aria-label="Weekly activity" style={{ gridTemplateColumns: `repeat(${Math.max(bars.length, 1)}, minmax(0, 1fr))` }}>
      {bars.map((bar, i) => (
        <div className="soft-bar-col" key={bar.label}>
          <div className="soft-bar-track">
            <div
              className="soft-bar-fill"
              style={{
                height: `${Math.max(8, (bar.value / max) * 100)}%`,
                background: SOFT_BAR_COLORS[i % SOFT_BAR_COLORS.length],
              }}
            />
          </div>
          <span>{bar.label}</span>
        </div>
      ))}
    </div>
  );
}

export function DonutChart({
  slices,
}: {
  slices: Array<{ label: string; value: number; color: string }>;
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let acc = 0;
  const safe = total > 0 ? slices : [{ label: 'None', value: 1, color: '#e8eaee' }];
  const denom = total > 0 ? total : 1;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" width="140" height="140" aria-hidden>
        <circle cx="70" cy="70" r={r} fill="none" stroke="#f3efe8" strokeWidth="22" />
        {safe.map((slice) => {
          const len = (slice.value / denom) * c;
          const dash = `${len} ${c - len}`;
          const rot = (acc / denom) * 360 - 90;
          acc += slice.value;
          return (
            <circle
              key={slice.label}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={slice.color}
              strokeWidth="22"
              strokeDasharray={dash}
              strokeLinecap="butt"
              transform={`rotate(${rot} 70 70)`}
            />
          );
        })}
        <circle cx="70" cy="70" r="34" fill="#fffdf8" />
      </svg>
      <ul className="donut-legend">
        {slices.length === 0 ? <li className="muted">No data yet</li> : null}
        {slices.map((slice) => (
          <li key={slice.label}>
            <span className="donut-dot" style={{ background: slice.color }} />
            <span>{slice.label}</span>
            <strong>{total ? Math.round((slice.value / total) * 100) : 0}%</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarChart({
  bars,
}: {
  bars: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="chart-wrap" style={{ display: 'grid', gap: 10, alignContent: 'center' }}>
      {bars.map((bar) => (
        <div key={bar.label} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 40px', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{bar.label.replaceAll('_', ' ')}</span>
          <div style={{ background: 'var(--surface-2)', borderRadius: 999, height: 10, overflow: 'hidden' }}>
            <div
              style={{
                width: `${(bar.value / max) * 100}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #86efac, #22c55e)',
                borderRadius: 999,
                transition: 'width 0.6s ease',
              }}
            />
          </div>
          <strong style={{ fontSize: 12 }}>{bar.value}</strong>
        </div>
      ))}
    </div>
  );
}
