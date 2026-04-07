import { useRef, useState, useEffect, useCallback } from "react";
import { RampStop, RAMP_PRESETS, RAMP_NAMES, rampToCssGradient } from "./ramps";

interface Props {
  colorStops: RampStop[];
  onColorStopsChange: (stops: RampStop[]) => void;
}

type Sel = number | null; // index into colorStops

function sampleColor(stops: RampStop[], t: number): { rgb: [number,number,number]; a: number } {
  const s = [...stops].sort((a, b) => a.t - b.t);
  if (t <= s[0].t) return { rgb: s[0].rgb, a: s[0].a ?? 1 };
  if (t >= s[s.length - 1].t) return { rgb: s[s.length - 1].rgb, a: s[s.length - 1].a ?? 1 };
  for (let i = 0; i < s.length - 1; i++) {
    if (t >= s[i].t && t <= s[i + 1].t) {
      const f = (t - s[i].t) / (s[i + 1].t - s[i].t);
      const aa = s[i].a ?? 1, ba = s[i + 1].a ?? 1;
      return {
        rgb: [
          Math.round(s[i].rgb[0] + (s[i + 1].rgb[0] - s[i].rgb[0]) * f),
          Math.round(s[i].rgb[1] + (s[i + 1].rgb[1] - s[i].rgb[1]) * f),
          Math.round(s[i].rgb[2] + (s[i + 1].rgb[2] - s[i].rgb[2]) * f),
        ],
        a: aa + (ba - aa) * f,
      };
    }
  }
  return { rgb: s[s.length - 1].rgb, a: s[s.length - 1].a ?? 1 };
}

function toHex([r, g, b]: [number, number, number]): string {
  return "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const BAR_H = 24;
const TRACK_H = 24;
const MARKER = 14;

function parseHex(raw: string): [number, number, number] | null {
  const hex = raw.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  return fromHex("#" + hex);
}


export default function GradientEditor({ colorStops, onColorStopsChange }: Props) {
  const [sel, setSel] = useState<Sel>(null);
  const [hexDraft, setHexDraft] = useState("");
  const barRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<number | null>(null);

  // Stable refs for global handlers
  const stopsRef = useRef(colorStops);
  const onChangeRef = useRef(onColorStopsChange);
  useEffect(() => { stopsRef.current = colorStops; }, [colorStops]);
  useEffect(() => { onChangeRef.current = onColorStopsChange; }, [onColorStopsChange]);

  const getT = useCallback((clientX: number): number => {
    const bar = barRef.current;
    if (!bar) return 0;
    const rect = bar.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  useEffect(() => {
    const move = (e: MouseEvent) => {
      const idx = dragRef.current;
      if (idx === null) return;
      const stops = stopsRef.current;
      if (idx === 0 || idx === stops.length - 1) return;
      const t = getT(e.clientX);
      const next = [...stops];
      next[idx] = { ...next[idx], t };
      onChangeRef.current(next);
    };
    const up = () => {
      const idx = dragRef.current;
      if (idx !== null) {
        const cur = stopsRef.current;
        const dragged = cur[idx];
        const sorted = [...cur].sort((a, b) => a.t - b.t);
        onChangeRef.current(sorted);
        const newIdx = sorted.indexOf(dragged);
        setSel(newIdx >= 0 ? newIdx : null);
      }
      dragRef.current = null;
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [getT]);

  const sorted = [...colorStops].sort((a, b) => a.t - b.t);
  const selStop = sel !== null ? colorStops[sel] : null;
  const isEndpoint = sel !== null && (sel === 0 || sel === colorStops.length - 1);

  // Keep hex draft in sync with the selected stop's color
  useEffect(() => {
    if (selStop) setHexDraft(toHex(selStop.rgb));
  }, [selStop?.rgb[0], selStop?.rgb[1], selStop?.rgb[2]]); // eslint-disable-line react-hooks/exhaustive-deps

  const gradient = rampToCssGradient(sorted);

  const addStop = (clientX: number) => {
    const t = getT(clientX);
    const { rgb, a } = sampleColor(colorStops, t);
    const newStop = { t, rgb, a };
    const newStops = [...colorStops, newStop].sort((a, b) => a.t - b.t);
    const newIdx = newStops.indexOf(newStop);
    onColorStopsChange(newStops);
    setSel(newIdx);
  };

  const deleteSelected = () => {
    if (sel === null || colorStops.length <= 2) return;
    onColorStopsChange(colorStops.filter((_, i) => i !== sel));
    setSel(null);
  };

  const updateSelT = (pct: number) => {
    if (sel === null || isEndpoint) return;
    const t = Math.max(0, Math.min(1, pct / 100));
    const stops = [...colorStops];
    stops[sel] = { ...stops[sel], t };
    const sorted2 = stops.sort((a, b) => a.t - b.t);
    onColorStopsChange(sorted2);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>

      {/* ── Gradient bar + stop track ──────────────────────────────── */}
      <div ref={barRef}>
        {/* Gradient bar */}
        <div style={{ height: BAR_H, position: "relative", borderRadius: "3px 3px 0 0", overflow: "hidden" }}>
          <div style={{
            position: "absolute", inset: 0,
            backgroundImage: "linear-gradient(45deg,#555 25%,transparent 25%),linear-gradient(-45deg,#555 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#555 75%),linear-gradient(-45deg,transparent 75%,#555 75%)",
            backgroundSize: "8px 8px",
            backgroundPosition: "0 0,0 4px,4px -4px,-4px 0",
            backgroundColor: "#333",
          }} />
          <div style={{ position: "absolute", inset: 0, background: gradient }} />
        </div>

        {/* Color stop track */}
        <div
          style={{
            height: TRACK_H, position: "relative", cursor: "crosshair",
            background: "var(--surface2, #1a1a1a)",
            borderRadius: "0 0 3px 3px",
            border: "1px solid var(--border)", borderTop: "none",
          }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) addStop(e.clientX); }}
        >
          {sorted.map((stop, i) => {
            const origIdx = colorStops.indexOf(stop);
            const isActive = sel === origIdx;
            const isEndpt = i === 0 || i === sorted.length - 1;
            return (
              <div
                key={i}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setSel(origIdx);
                  if (!isEndpt) dragRef.current = origIdx;
                }}
                style={{
                  position: "absolute",
                  left: `${stop.t * 100}%`,
                  top: "50%",
                  transform: "translate(-50%, -50%)",
                  width: MARKER, height: MARKER,
                  borderRadius: 2,
                  background: `rgb(${stop.rgb.join(",")})`,
                  border: `2px solid ${isActive ? "var(--accent)" : "rgba(255,255,255,0.55)"}`,
                  boxShadow: isActive ? "0 0 0 1px var(--accent)" : "0 1px 3px rgba(0,0,0,0.6)",
                  cursor: isEndpt ? "default" : "ew-resize",
                  boxSizing: "border-box",
                }}
              />
            );
          })}
        </div>
      </div>

      {/* ── Selected stop editor ──────────────────────────────────── */}
      {selStop ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>

          {/* Row 1: swatch + hex + opacity */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {/* Color swatch — opens native picker */}
            <div style={{ position: "relative", width: 24, height: 24, flexShrink: 0 }}>
              <div style={{
                position: "absolute", inset: 0, borderRadius: 3,
                background: `rgb(${selStop.rgb.join(",")})`,
                border: "1px solid rgba(255,255,255,0.2)",
                pointerEvents: "none",
              }} />
              <input
                type="color"
                value={toHex(selStop.rgb)}
                onChange={(e) => {
                  const stops = [...colorStops];
                  stops[sel!] = { ...stops[sel!], rgb: fromHex(e.target.value) };
                  onColorStopsChange(stops);
                }}
                style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%", height: "100%", padding: 0, border: "none" }}
                title="Pick color"
              />
            </div>

            {/* Hex input */}
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => {
                setHexDraft(e.target.value);
                const rgb = parseHex(e.target.value);
                if (rgb) {
                  const stops = [...colorStops];
                  stops[sel!] = { ...stops[sel!], rgb };
                  onColorStopsChange(stops);
                }
              }}
              onBlur={() => setHexDraft(toHex(selStop.rgb))}
              placeholder="#rrggbb"
              style={{ width: 68, fontSize: 11, fontFamily: "monospace", letterSpacing: "0.02em" }}
            />

            {/* Opacity */}
            <span style={{ color: "var(--text-muted)", fontSize: 11, flexShrink: 0 }}>A</span>
            <input
              type="range" min={0} max={100} step={1}
              value={Math.round((selStop.a ?? 1) * 100)}
              onChange={(e) => {
                const stops = [...colorStops];
                stops[sel!] = { ...stops[sel!], a: parseInt(e.target.value) / 100 };
                onColorStopsChange(stops);
              }}
              style={{ flex: 1 }}
            />
            <span style={{ color: "var(--text)", fontSize: 11, minWidth: 28, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
              {Math.round((selStop.a ?? 1) * 100)}%
            </span>
          </div>

          {/* Row 2: R G B + position + delete */}
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {(["R", "G", "B"] as const).map((ch, i) => (
              <div key={ch} style={{ display: "flex", alignItems: "center", gap: 2 }}>
                <span style={{ color: "var(--text-muted)", fontSize: 10, flexShrink: 0 }}>{ch}</span>
                <input
                  type="number" min={0} max={255} step={1}
                  value={selStop.rgb[i]}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(255, parseInt(e.target.value) || 0));
                    const stops = [...colorStops];
                    const rgb = [...stops[sel!].rgb] as [number, number, number];
                    rgb[i] = v;
                    stops[sel!] = { ...stops[sel!], rgb };
                    onColorStopsChange(stops);
                  }}
                  style={{ width: 40, fontSize: 11 }}
                />
              </div>
            ))}
            <span style={{ color: "var(--text-muted)", fontSize: 11, marginLeft: 4 }}>Pos</span>
            <input
              type="number" min={0} max={100} step={0.1}
              value={(selStop.t * 100).toFixed(1)}
              disabled={isEndpoint}
              onChange={(e) => updateSelT(parseFloat(e.target.value))}
              style={{ width: 46, fontSize: 11, opacity: isEndpoint ? 0.4 : 1 }}
            />
            <span style={{ color: "var(--text-muted)", fontSize: 11 }}>%</span>
            {!isEndpoint && (
              <button
                onClick={deleteSelected}
                title="Delete stop"
                style={{ marginLeft: "auto", padding: "1px 7px", fontSize: 13, background: "transparent", border: "1px solid var(--border)", color: "var(--text-muted)", cursor: "pointer", lineHeight: 1.4 }}
              >×</button>
            )}
          </div>

        </div>
      ) : (
        <div style={{ minHeight: 28, display: "flex", alignItems: "center" }}>
          <span style={{ color: "var(--text-muted)", fontSize: 11 }}>Click a stop to edit · Click the bar to add</span>
        </div>
      )}

      {/* ── Preset loader ────────────────────────────────────────── */}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ color: "var(--text-muted)", fontSize: 11, flexShrink: 0 }}>Preset</span>
        <select
          defaultValue=""
          onChange={(e) => {
            const preset = RAMP_PRESETS[e.target.value];
            if (preset) { onColorStopsChange(preset); setSel(null); }
            e.target.value = "";
          }}
          style={{ flex: 1, fontSize: 11 }}
        >
          <option value="" disabled>Load preset…</option>
          {RAMP_NAMES.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </div>

    </div>
  );
}
