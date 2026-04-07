import { NoiseParams, NoiseType, FractalType, CellularDistanceFunction, CellularReturnType } from "./types";
import GradientEditor from "./GradientEditor";

interface Props {
  params: NoiseParams;
  onChange: (patch: Partial<NoiseParams>) => void;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label style={{ color: "var(--text-muted)", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.04em" }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function SliderRow({
  label, value, min, max, step, onChange, decimals,
}: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; decimals?: number;
}) {
  const fmt = decimals != null
    ? value.toFixed(decimals)
    : (value % 1 === 0 ? String(value) : value.toFixed(3));
  return (
    <Row label={label}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input
          type="range" min={min} max={max} step={step} value={value}
          onChange={e => onChange(parseFloat(e.target.value))}
          style={{ flex: 1 }}
        />
        <span style={{ color: "var(--text)", fontSize: 11, minWidth: 40, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
          {fmt}
        </span>
      </div>
    </Row>
  );
}

function SelectRow<T extends string>({
  label, value, options, onChange,
}: {
  label: string; value: T; options: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <Row label={label}>
      <select value={value} onChange={e => onChange(e.target.value as T)}>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </Row>
  );
}

const NOISE_TYPES: NoiseType[]              = ["OpenSimplex2", "OpenSimplex2S", "Perlin", "Value", "ValueCubic", "Cellular"];
const FRACTAL_TYPES: FractalType[]          = ["None", "FBm", "Ridged", "PingPong", "DomainWarpProgressive", "DomainWarpIndependent"];
const CELLULAR_DISTANCE: CellularDistanceFunction[] = ["Euclidean", "EuclideanSq", "Manhattan", "Hybrid"];
const CELLULAR_RETURN: CellularReturnType[] = ["CellValue", "Distance", "Distance2", "Distance2Add", "Distance2Sub", "Distance2Mul", "Distance2Div"];
const RESOLUTIONS                           = [256, 512, 1024, 2048, 4096];
const POSTERIZE_OPTIONS                     = [0, 2, 3, 4, 5, 6, 8, 10, 12, 16];
const PIXEL_SIZES                           = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32];

export default function NoiseControls({ params, onChange }: Props) {
  const isCellular  = params.noiseType === "Cellular";
  const hasFractal  = params.fractalType !== "None";
  const isPingPong  = params.fractalType === "PingPong";
  const isDomainWarp = params.fractalType.startsWith("DomainWarp");

  const maskHasFractal   = params.maskFractalType !== "None";
  const maskIsDomainWarp = params.maskFractalType.startsWith("DomainWarp");

  return (
    <div style={{
      display: "flex", flexDirection: "column", gap: 18,
      padding: "16px", overflowY: "auto", height: "100%",
    }}>

      {/* ── Noise ────────────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <SectionHeader>Noise</SectionHeader>
        <SelectRow label="Type" value={params.noiseType} options={NOISE_TYPES}
          onChange={v => onChange({ noiseType: v })} />
        <SliderRow label="Frequency" value={params.frequency} min={0.001} max={0.1} step={0.001} decimals={3}
          onChange={v => onChange({ frequency: v })} />
        <Row label="Seed">
          <input type="number" value={params.seed}
            onChange={e => onChange({ seed: parseInt(e.target.value) || 0 })} />
        </Row>
      </section>

      <Divider />

      {/* ── Fractal ──────────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <SectionHeader>Fractal</SectionHeader>
        <SelectRow label="Type" value={params.fractalType} options={FRACTAL_TYPES}
          onChange={v => onChange({ fractalType: v })} />
        {hasFractal && <>
          <SliderRow label="Octaves" value={params.octaves} min={1} max={8} step={1}
            onChange={v => onChange({ octaves: v })} />
          <SliderRow label="Lacunarity" value={params.lacunarity} min={1.0} max={4.0} step={0.01} decimals={2}
            onChange={v => onChange({ lacunarity: v })} />
          {!isDomainWarp && <>
            <SliderRow label="Gain" value={params.gain} min={0.0} max={1.0} step={0.01} decimals={2}
              onChange={v => onChange({ gain: v })} />
            <SliderRow label="Weighted Strength" value={params.weightedStrength} min={0.0} max={1.0} step={0.01} decimals={2}
              onChange={v => onChange({ weightedStrength: v })} />
            {isPingPong && <SliderRow label="Ping Pong Strength" value={params.pingPongStrength} min={0.1} max={5.0} step={0.1} decimals={1}
              onChange={v => onChange({ pingPongStrength: v })} />}
          </>}
          {isDomainWarp && <>
            <SliderRow label="Warp Gain" value={params.gain} min={0.1} max={2.0} step={0.01} decimals={2}
              onChange={v => onChange({ gain: v })} />
          </>}
        </>}
      </section>

      {/* ── Cellular ─────────────────────────────────────────────── */}
      {isCellular && <>
        <Divider />
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <SectionHeader>Cellular</SectionHeader>
          <SelectRow label="Distance Function" value={params.cellularDistanceFunction}
            options={CELLULAR_DISTANCE} onChange={v => onChange({ cellularDistanceFunction: v })} />
          <SelectRow label="Return Type" value={params.cellularReturnType}
            options={CELLULAR_RETURN} onChange={v => onChange({ cellularReturnType: v })} />
          <SliderRow label="Jitter" value={params.cellularJitter} min={0.0} max={1.5} step={0.01} decimals={2}
            onChange={v => onChange({ cellularJitter: v })} />
        </section>
      </>}

      <Divider />

      {/* ── Offset ───────────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <SectionHeader>Offset</SectionHeader>
        <SliderRow label="Offset X" value={params.offsetX} min={-1} max={1} step={0.001} decimals={3}
          onChange={v => onChange({ offsetX: v })} />
        <SliderRow label="Offset Y" value={params.offsetY} min={-1} max={1} step={0.001} decimals={3}
          onChange={v => onChange({ offsetY: v })} />
      </section>

      <Divider />

      {/* ── Post-processing ──────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <SectionHeader>Post-Processing</SectionHeader>

        <SliderRow label="Contrast" value={params.contrast} min={0.5} max={5.0} step={0.05} decimals={2}
          onChange={v => onChange({ contrast: v })} />
        <SliderRow label="Brightness" value={params.brightness} min={-0.5} max={0.5} step={0.01} decimals={2}
          onChange={v => onChange({ brightness: v })} />
        <SliderRow label="Sharpness" value={params.sharpness} min={0.0} max={1.0} step={0.01} decimals={2}
          onChange={v => onChange({ sharpness: v })} />

        <Row label="Pixel Size">
          <select value={params.pixelSize}
            onChange={e => onChange({ pixelSize: parseInt(e.target.value) })}>
            {PIXEL_SIZES.map(s => (
              <option key={s} value={s}>{s === 1 ? "Off" : `${s}px`}</option>
            ))}
          </select>
        </Row>

        <Row label="Posterize">
          <select value={params.posterize}
            onChange={e => onChange({ posterize: parseInt(e.target.value) })}>
            {POSTERIZE_OPTIONS.map(s => (
              <option key={s} value={s}>{s === 0 ? "Off" : `${s} levels`}</option>
            ))}
          </select>
        </Row>
      </section>

      <Divider />

      {/* ── Color Ramp ───────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <SectionHeader>Color Ramp</SectionHeader>
        <GradientEditor
          colorStops={params.colorStops}
          onColorStopsChange={stops => onChange({ colorStops: stops })}
        />
      </section>

      <Divider />

      {/* ── Noise Mask ───────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <SectionHeader>Noise Mask</SectionHeader>
          <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={params.maskEnabled}
              onChange={e => onChange({ maskEnabled: e.target.checked })}
            />
            <span style={{ color: "var(--text-muted)", fontSize: 11 }}>Enable</span>
          </label>
        </div>

        {params.maskEnabled && <>
          <SelectRow label="Type" value={params.maskNoiseType} options={NOISE_TYPES}
            onChange={v => onChange({ maskNoiseType: v })} />
          <SliderRow label="Frequency" value={params.maskFrequency} min={0.001} max={0.1} step={0.001} decimals={3}
            onChange={v => onChange({ maskFrequency: v })} />
          <Row label="Seed">
            <input type="number" value={params.maskSeed}
              onChange={e => onChange({ maskSeed: parseInt(e.target.value) || 0 })} />
          </Row>
          <SelectRow label="Fractal" value={params.maskFractalType} options={FRACTAL_TYPES}
            onChange={v => onChange({ maskFractalType: v })} />
          {maskHasFractal && <>
            <SliderRow label="Octaves" value={params.maskOctaves} min={1} max={8} step={1}
              onChange={v => onChange({ maskOctaves: v })} />
            <SliderRow label="Lacunarity" value={params.maskLacunarity} min={1.0} max={4.0} step={0.01} decimals={2}
              onChange={v => onChange({ maskLacunarity: v })} />
            <SliderRow label={maskIsDomainWarp ? "Warp Gain" : "Gain"} value={params.maskGain}
              min={maskIsDomainWarp ? 0.1 : 0.0} max={maskIsDomainWarp ? 2.0 : 1.0} step={0.01} decimals={2}
              onChange={v => onChange({ maskGain: v })} />
          </>}
          <SliderRow label="Contrast" value={params.maskContrast} min={0.5} max={5.0} step={0.05} decimals={2}
            onChange={v => onChange({ maskContrast: v })} />
          <SliderRow label="Brightness" value={params.maskBrightness} min={-0.5} max={0.5} step={0.01} decimals={2}
            onChange={v => onChange({ maskBrightness: v })} />
        </>}
      </section>

      <Divider />

      {/* ── Export ───────────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <SectionHeader>Export</SectionHeader>
        <Row label="Resolution">
          <select value={params.width}
            onChange={e => { const v = parseInt(e.target.value); onChange({ width: v, height: v }); }}>
            {RESOLUTIONS.map(r => <option key={r} value={r}>{r} × {r}</option>)}
          </select>
        </Row>
      </section>

    </div>
  );
}

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 11, fontWeight: 600, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
      {children}
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: "var(--border)" }} />;
}
