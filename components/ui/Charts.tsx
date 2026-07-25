"use client";

interface LineChartProps {
  labels: string[];
  values: number[];
  color?: string;
}

export function LineChart({ labels, values, color = "#0f172a" }: LineChartProps) {
  const w = 640;
  const h = 220;
  const padL = 36;
  const padB = 26;
  const padT = 10;
  const max = Math.max(...values, 1) * 1.15;
  const stepX = (w - padL - 10) / Math.max(values.length - 1, 1);
  const y = (v: number) => padT + (h - padT - padB) * (1 - v / max);
  const x = (i: number) => padL + i * stepX;
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const gridLines = 4;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
      {Array.from({ length: gridLines + 1 }, (_, i) => {
        const gy = padT + ((h - padT - padB) / gridLines) * i;
        const val = Math.round(max * (1 - i / gridLines));
        return (
          <g key={i}>
            <line x1={padL} y1={gy} x2={w - 10} y2={gy} stroke="#e2e8f0" strokeWidth="1" />
            <text x={padL - 6} y={gy + 3} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" />
      {values.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="4" fill={color} />
      ))}
      {labels.map((label, i) => (
        <text key={i} x={x(i)} y={h - 8} textAnchor="middle" fontSize="9" fill="#64748b" fontFamily="monospace">
          {label}
        </text>
      ))}
    </svg>
  );
}

interface BarChartProps {
  labels: string[];
  values: number[];
  colors?: string[];
}

export function BarChart({ labels, values, colors }: BarChartProps) {
  const w = 640;
  const h = 220;
  const padL = 36;
  const padB = 26;
  const padT = 10;
  const max = Math.max(...values, 1) * 1.15;
  const slot = (w - padL - 10) / values.length;
  const barW = slot * 0.6;
  const y = (v: number) => padT + (h - padT - padB) * (1 - v / max);
  const gridLines = 4;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
      {Array.from({ length: gridLines + 1 }, (_, i) => {
        const gy = padT + ((h - padT - padB) / gridLines) * i;
        const val = Math.round(max * (1 - i / gridLines) * 10) / 10;
        return (
          <g key={i}>
            <line x1={padL} y1={gy} x2={w - 10} y2={gy} stroke="#e2e8f0" strokeWidth="1" />
            <text x={padL - 6} y={gy + 3} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      {values.map((v, i) => {
        const bx = padL + i * slot + (slot - barW) / 2;
        return (
          <rect
            key={i}
            x={bx}
            y={y(v)}
            width={barW}
            height={h - padB - y(v)}
            fill={colors?.[i] ?? "#0f172a"}
          />
        );
      })}
      {labels.map((label, i) => (
        <text
          key={i}
          x={padL + i * slot + slot / 2}
          y={h - 8}
          textAnchor="middle"
          fontSize="10"
          fill="#64748b"
          fontFamily="monospace"
        >
          {label}
        </text>
      ))}
    </svg>
  );
}

interface GroupedBarChartProps {
  labels: string[];
  seriesA: number[];
  seriesB: number[];
  colorA?: string;
  colorB?: string;
  labelA: string;
  labelB: string;
}

export function GroupedBarChart({ labels, seriesA, seriesB, colorA = "#0f172a", colorB = "#94a3b8", labelA, labelB }: GroupedBarChartProps) {
  const w = 640;
  const h = 190;
  const padL = 36;
  const padB = 26;
  const padT = 12;
  const max = Math.max(...seriesA, ...seriesB, 1) * 1.15;
  const slot = (w - padL - 10) / labels.length;
  const barW = slot * 0.28;
  const gap = slot * 0.1;
  const y = (v: number) => padT + (h - padT - padB) * (1 - v / max);
  const gridLines = 4;

  return (
    <div className="w-full h-full flex flex-col gap-2">
      <div className="flex items-center gap-4 text-[11px] text-slate-600 font-mono shrink-0">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 inline-block shrink-0" style={{ background: colorA }} />
          {labelA}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 inline-block shrink-0" style={{ background: colorB }} />
          {labelB}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full flex-1 min-h-0" preserveAspectRatio="xMidYMid meet">
        {Array.from({ length: gridLines + 1 }, (_, i) => {
          const gy = padT + ((h - padT - padB) / gridLines) * i;
          const val = Math.round(max * (1 - i / gridLines) * 10) / 10;
          return (
            <g key={i}>
              <line x1={padL} y1={gy} x2={w - 10} y2={gy} stroke="#e2e8f0" strokeWidth="1" />
              <text x={padL - 6} y={gy + 3} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="monospace">
                {val}
              </text>
            </g>
          );
        })}
        {labels.map((_, i) => {
          const groupX = padL + i * slot + (slot - barW * 2 - gap) / 2;
          return (
            <g key={i}>
              <rect x={groupX} y={y(seriesA[i])} width={barW} height={h - padB - y(seriesA[i])} fill={colorA} />
              <rect x={groupX + barW + gap} y={y(seriesB[i])} width={barW} height={h - padB - y(seriesB[i])} fill={colorB} />
            </g>
          );
        })}
        {labels.map((label, i) => (
          <text
            key={i}
            x={padL + i * slot + slot / 2}
            y={h - 8}
            textAnchor="middle"
            fontSize="10"
            fill="#64748b"
            fontFamily="monospace"
          >
            {label}
          </text>
        ))}
      </svg>
    </div>
  );
}
