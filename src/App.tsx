import { useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import NoiseCanvas from "./NoiseCanvas";
import NoiseControls from "./NoiseControls";
import { NoiseParams, DEFAULT_PARAMS } from "./types";
import { renderToCanvas } from "./noiseRenderer";

export default function App() {
  const [params, setParams] = useState<NoiseParams>(DEFAULT_PARAMS);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const updateParams = useCallback((patch: Partial<NoiseParams>) => {
    setParams(prev => ({ ...prev, ...patch }));
  }, []);

  const handleExport = async () => {
    setExportError(null);
    try {
      const path = await save({
        filters: [{ name: "PNG Image", extensions: ["png"] }],
        defaultPath: `noise_${params.noiseType}_${params.width}x${params.height}.png`,
      });
      if (!path) return;
      setExporting(true);

      // Render at full export resolution using the same WebGL shader as the preview
      const offscreen = document.createElement("canvas");
      offscreen.width  = params.width;
      offscreen.height = params.height;
      renderToCanvas(offscreen, params);

      // Encode as PNG and pass raw bytes to Rust for writing
      const blob = await new Promise<Blob>((res, rej) =>
        offscreen.toBlob(b => b ? res(b) : rej(new Error("PNG encoding failed")), "image/png")
      );
      const data = Array.from(new Uint8Array(await blob.arrayBuffer()));
      await invoke("save_file", { path, data });
    } catch (e) {
      setExportError(String(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "260px 1fr",
      gridTemplateRows: "40px 1fr",
      height: "100vh",
      background: "var(--bg)",
    }}>
      {/* Title bar */}
      <div style={{
        gridColumn: "1 / -1",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 16px",
        borderBottom: "1px solid var(--border)",
        background: "var(--surface)",
      }}>
        <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: "0.02em" }}>
          Noise Generator
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {exportError && (
            <span style={{ color: "#ff6b6b", fontSize: 12 }}>{exportError}</span>
          )}
          <button
            onClick={() => setParams(DEFAULT_PARAMS)}
            style={{ background: "transparent", color: "var(--text-muted)", border: "1px solid var(--border)", padding: "5px 12px", fontSize: 12, fontWeight: 500 }}
          >
            Reset
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            style={{ background: "var(--accent)", color: "#fff", padding: "5px 14px", fontSize: 12, fontWeight: 600 }}
          >
            {exporting ? "Exporting…" : `Export PNG  ${params.width}×${params.height}`}
          </button>
        </div>
      </div>

      {/* Left panel */}
      <div style={{ borderRight: "1px solid var(--border)", background: "var(--surface)", overflow: "hidden" }}>
        <NoiseControls params={params} onChange={updateParams} />
      </div>

      {/* Canvas preview */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "var(--bg)", padding: 24, overflow: "hidden",
      }}>
        <div style={{
          width: "min(100%, calc(100vh - 90px))",
          aspectRatio: "1",
          borderRadius: 8,
          overflow: "hidden",
          boxShadow: "0 0 0 1px var(--border)",
        }}>
          <NoiseCanvas params={params} previewSize={768} />
        </div>
      </div>
    </div>
  );
}
