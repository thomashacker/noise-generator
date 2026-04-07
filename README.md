# Noise Generator

A desktop noise texture generator built with **Tauri 2 + React + Rust**.

- Real-time GPU preview via WebGL fragment shaders
- Pixel-accurate PNG export — same WebGL shader used for both preview and export
- Noise types: OpenSimplex2, OpenSimplex2S, Perlin, Cellular/Worley, Value, ValueCubic
- Fractal modes: FBm, Ridged, PingPong, Domain Warp Progressive/Independent
- Post-processing: contrast, brightness, sharpness / hard edges, pixelate, posterize
- Interactive gradient editor with draggable color stops, per-stop opacity, hex/RGB input
- Noise mask layer — composite two independent noise fields for complex shapes
- Reset button to restore all parameters to defaults

---

## Requirements

| Tool | Version | Notes |
|------|---------|-------|
| **Rust** | ≥ 1.77 | Via `rustup` |
| **Node.js** | ≥ 18 | LTS recommended |
| **npm** | ≥ 9 | Bundled with Node.js |
| **Xcode CLT** (macOS) | latest | Provides linker + WebKit |
| **WebView2** (Windows) | latest | Pre-installed on Windows 11 |

---

## macOS Setup

```bash
# 1. Xcode Command Line Tools (linker + WebKit webview)
xcode-select --install

# 2. Rust (if not installed)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"

# 3. Node.js via Homebrew (if not installed)
brew install node
```

## Windows Setup

```powershell
# Rust
winget install Rustlang.Rustup

# Node.js
winget install OpenJS.NodeJS

# Microsoft C++ Build Tools (required by Rust linker)
# Download from https://visualstudio.microsoft.com/visual-cpp-build-tools/
# → Select "Desktop development with C++"
```

## Linux (Ubuntu / Debian)

```bash
# WebKit + GTK system dependencies (required by Tauri)
sudo apt update && sudo apt install -y \
  libwebkit2gtk-4.1-dev libgtk-3-dev \
  libayatana-appindicator3-dev librsvg2-dev patchelf

# Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Node.js via nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
nvm install --lts
```

---

## Installation

```bash
git clone https://github.com/thomashacker/noise-generator.git
cd noise-generator
npm install
```

---

## Development

```bash
npm run tauri dev
```

This starts the Vite dev server (port 1420) and compiles the Rust backend, then opens the app window.

> First run takes 1–2 min while Cargo downloads and compiles all crates. Subsequent runs use incremental compilation and start in a few seconds.

---

## Production Build

```bash
npm run tauri build
```

Outputs to `src-tauri/target/release/bundle/`:

| Platform | Format |
|----------|--------|
| macOS | `.dmg` + `.app` |
| Windows | `.msi` + `.exe` |
| Linux | `.deb` + `.AppImage` |

---

## Project Structure

```
noise-generator/
├── src/                          # React frontend (TypeScript)
│   ├── App.tsx                   # Root layout, reset button, export handler
│   ├── NoiseCanvas.tsx           # WebGL canvas (persistent GL context)
│   ├── NoiseControls.tsx         # All parameter controls
│   ├── GradientEditor.tsx        # Interactive AE-style gradient editor
│   ├── noiseRenderer.ts          # GLSL shaders + WebGL helpers + renderToCanvas()
│   ├── ramps.ts                  # RampStop type, color presets, RGBA texture baking
│   ├── types.ts                  # TypeScript types + default params
│   └── index.css                 # Global styles + CSS variables
├── src-tauri/
│   ├── src/
│   │   ├── lib.rs                # Tauri app entry, command registration
│   │   ├── main.rs               # Binary entry point
│   │   └── commands/
│   │       └── export.rs         # save_file: writes PNG bytes to disk
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── capabilities/default.json
├── package.json
├── vite.config.ts
└── index.html
```

---

## Architecture

```
┌──────────────────────────────────────────────────────┐
│  Desktop Window (Tauri 2)                            │
│  ┌──────────────────┐  ┌───────────────────────────┐ │
│  │  Controls panel  │  │  WebGL Canvas (preview)   │ │
│  │  (React/TS)      │  │                           │ │
│  │  Noise params    │  │  GLSL fragment shader     │ │
│  │  Fractal params  │  │  runs entirely on GPU     │ │
│  │  Post-processing │  │  instant feedback on      │ │
│  │  Gradient editor │  │  every slider change      │ │
│  │  Noise mask      │  │                           │ │
│  │  [Export PNG]────┼──┼──► offscreen WebGL render │ │
│  └──────────────────┘  └──────────────┬────────────┘ │
│                                       │              │
│  ┌────────────────────────────────────▼────────────┐ │
│  │  Rust backend (src-tauri)                       │ │
│  │  Receives PNG bytes → writes to disk            │ │
│  └─────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
```

**Preview** — WebGL GPU shader runs entirely on the GPU. Zero IPC overhead, updates in real time on every slider change.

**Export** — An offscreen canvas renders the same GLSL shader at the target resolution, encoded to PNG via `canvas.toBlob()`, and the raw bytes are passed to Rust which writes them directly to disk. Preview and export are always pixel-identical.

---

## Noise Types

| Type | Description |
|------|-------------|
| **OpenSimplex2** | Smooth simplex-family noise (default) |
| **OpenSimplex2S** | Smoother, lower-contrast variant |
| **Perlin** | Classic gradient noise with subtle grid structure |
| **Value** | Interpolated random grid values — softer, boxy look |
| **ValueCubic** | Value noise with bicubic interpolation — smoother |
| **Cellular** | Worley/Voronoi distance-field noise — organic cells |

## Fractal Types

| Type | Description |
|------|-------------|
| **None** | Single noise sample, no layering |
| **FBm** | Fractional Brownian Motion — layered octaves with amplitude falloff |
| **Ridged** | FBm with `1 - abs(n)` per octave — sharp ridges and creases |
| **PingPong** | Bouncing wave envelope — rhythmic bands |
| **Domain Warp Progressive** | Each octave warps coordinates for the next — flowing, turbulent |
| **Domain Warp Independent** | Warp accumulates from original coords — swirling distortion |

## Post-Processing

| Control | Effect |
|---------|--------|
| **Contrast** | Center-based scaling; values <0.5 darken, values >0.5 brighten |
| **Brightness** | Additive offset to the noise value |
| **Sharpness** | 0 = original; 1 = hard binary edges (power-curve push to 0/1) |
| **Pixel Size** | Quantizes UV grid before noise sampling — pixel art / mosaic look |
| **Posterize** | Reduces value to N discrete steps — tonal banding |

## Gradient Editor

An After Effects-style interactive color ramp. Click the track to add a stop, drag to reposition, click a stop to edit.

- **Color** — native color picker, hex text field (`#rrggbb`), or individual R/G/B number inputs
- **Opacity** — per-stop alpha slider (0–100%); interpolated between stops, baked into the exported PNG alpha channel
- **Delete** — remove any non-endpoint stop with the × button
- **Presets** — load a built-in ramp: Grayscale, Invert, Fire, Ocean, Forest, Plasma, Terrain, Neon

## Noise Mask

Enable a second independent noise layer that acts as an alpha mask over the main noise. Each layer has its own type, frequency, seed, fractal mode, contrast, and brightness. Useful for creating organic composite shapes and cutouts.
