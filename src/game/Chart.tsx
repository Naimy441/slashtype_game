"use client";
import { useId, useState } from "react";
import type { SecondStat } from "./typing";

const VW = 900, VH = 250, L = 44, R = 36, T = 18, B = 30;

function smooth(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function niceMax(v: number) {
  const steps = [40, 60, 80, 100, 120, 160, 200, 240, 300];
  return steps.find((s) => s >= v) ?? Math.ceil(v / 100) * 100;
}

/** Speed-over-time chart: ember speed line with glow fill, teal burst line, red error gems. */
export default function Chart({ data, xLabel = "sec" }: { data: SecondStat[]; xLabel?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/:/g, "");
  if (!data.length) return null;
  const maxY = niceMax(Math.max(20, ...data.map((d) => Math.max(d.wpm, d.raw))) * 1.05);
  const maxE = Math.max(3, ...data.map((d) => d.errors));
  const n = data.length;
  const x = (i: number) => L + (n === 1 ? (VW - L - R) / 2 : (i / (n - 1)) * (VW - L - R));
  const y = (v: number) => T + (1 - v / maxY) * (VH - T - B);
  const wpmPts = data.map((d, i) => [x(i), y(d.wpm)] as [number, number]);
  const rawPts = data.map((d, i) => [x(i), y(d.raw)] as [number, number]);
  const ticks = [0, 0.5, 1].map((f) => Math.round(maxY * f));
  const every = Math.max(1, Math.ceil(n / 12));
  const h = hover !== null ? data[hover] : null;
  const area = smooth(wpmPts) + ` L${x(n - 1)},${VH - B} L${x(0)},${VH - B} Z`;

  return (
    <div className="chart-wrap">
      <div className="legend">
        <span><i className="lg speed" /> speed</span>
        <span><i className="lg burst" /> burst</span>
        <span><i className="lg err" /> stumbles</span>
      </div>
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        className="chart"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(ev) => {
          const r = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((ev.clientX - r.left) / r.width) * VW;
          const i = Math.round(((px - L) / (VW - L - R)) * (n - 1));
          setHover(Math.max(0, Math.min(n - 1, i)));
        }}
      >
        <defs>
          <linearGradient id={`f${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ff9f43" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ff9f43" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={VW - R} y1={y(t)} y2={y(t)} className="grid" />
            <text x={L - 8} y={y(t) + 5} className="axis" textAnchor="end">{t}</text>
          </g>
        ))}
        {data.map((d, i) =>
          i % every === 0 || i === n - 1 ? (
            <text key={"x" + i} x={x(i)} y={VH - 8} className="axis" textAnchor="middle">{d.t}</text>
          ) : null,
        )}
        <text x={VW - R + 6} y={VH - 8} className="axis">{xLabel}</text>
        <path d={area} fill={`url(#f${gid})`} />
        <path d={smooth(rawPts)} className="line-raw" />
        <path d={smooth(wpmPts)} className="line-wpm" />
        {data.map((d, i) =>
          d.errors > 0 ? (
            <rect key={"e" + i} x={x(i) - 4} y={VH - B - 10 - Math.min(d.errors, maxE) * 6} width={8} height={8} transform={`rotate(45 ${x(i)} ${VH - B - 6 - Math.min(d.errors, maxE) * 6})`} className="err-gem" />
          ) : null,
        )}
        {hover !== null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={VH - B} className="hover-line" />
            <circle cx={x(hover)} cy={y(data[hover].wpm)} r={6} className="hover-dot" />
          </>
        )}
      </svg>
      {h && hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(hover) / VW) * 100}%` }}>
          <div className="tip-title">{xLabel === "sec" ? `${h.t}s` : `${xLabel} ${h.t}`}</div>
          <div><i className="lg speed" /> {Math.round(h.wpm)} wpm</div>
          <div><i className="lg burst" /> {Math.round(h.raw)} burst</div>
          <div><i className="lg err" /> {h.errors} stumbles</div>
        </div>
      )}
    </div>
  );
}
