import { RampStop } from "./ramps";
export type { RampStop };

export type NoiseType =
  | "OpenSimplex2"
  | "OpenSimplex2S"
  | "Cellular"
  | "Perlin"
  | "ValueCubic"
  | "Value";

export type FractalType =
  | "None"
  | "FBm"
  | "Ridged"
  | "PingPong"
  | "DomainWarpProgressive"
  | "DomainWarpIndependent";

export type CellularDistanceFunction =
  | "Euclidean"
  | "EuclideanSq"
  | "Manhattan"
  | "Hybrid";

export type CellularReturnType =
  | "CellValue"
  | "Distance"
  | "Distance2"
  | "Distance2Add"
  | "Distance2Sub"
  | "Distance2Mul"
  | "Distance2Div";

export interface NoiseParams {
  // Noise
  noiseType: NoiseType;
  fractalType: FractalType;
  frequency: number;
  octaves: number;
  lacunarity: number;
  gain: number;
  weightedStrength: number;
  pingPongStrength: number;
  offsetX: number;
  offsetY: number;
  seed: number;
  // Cellular
  cellularDistanceFunction: CellularDistanceFunction;
  cellularReturnType: CellularReturnType;
  cellularJitter: number;
  // Post-processing
  contrast: number;
  brightness: number;
  sharpness: number;
  pixelSize: number;
  posterize: number;
  // Color ramp (with per-stop opacity)
  colorStops: RampStop[];
  // Noise mask layer
  maskEnabled: boolean;
  maskNoiseType: NoiseType;
  maskFractalType: FractalType;
  maskFrequency: number;
  maskOctaves: number;
  maskLacunarity: number;
  maskGain: number;
  maskSeed: number;
  maskContrast: number;
  maskBrightness: number;
  // Export
  width: number;
  height: number;
}

export const DEFAULT_PARAMS: NoiseParams = {
  noiseType: "OpenSimplex2",
  fractalType: "FBm",
  frequency: 0.01,
  octaves: 4,
  lacunarity: 2.0,
  gain: 0.5,
  weightedStrength: 0.0,
  pingPongStrength: 2.0,
  offsetX: 0,
  offsetY: 0,
  seed: 1337,
  cellularDistanceFunction: "Euclidean",
  cellularReturnType: "Distance",
  cellularJitter: 1.0,
  contrast: 1.0,
  brightness: 0.0,
  sharpness: 0.0,
  pixelSize: 1,
  posterize: 0,
  colorStops: [
    { t: 0.0, rgb: [0, 0, 0] },
    { t: 1.0, rgb: [255, 255, 255] },
  ],
  maskEnabled: false,
  maskNoiseType: "OpenSimplex2",
  maskFractalType: "FBm",
  maskFrequency: 0.01,
  maskOctaves: 3,
  maskLacunarity: 2.0,
  maskGain: 0.5,
  maskSeed: 42,
  maskContrast: 1.0,
  maskBrightness: 0.0,
  width: 1024,
  height: 1024,
};
