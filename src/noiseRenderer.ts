import { NoiseParams } from "./types";
import { buildRampRgba } from "./ramps";

// ── Shaders ───────────────────────────────────────────────────────────────────

export const VERT_SRC = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

export const FRAG_SRC = `
precision highp float;

uniform vec2  u_resolution;
uniform float u_frequency;
uniform int   u_octaves;
uniform float u_lacunarity;
uniform float u_gain;
uniform float u_offsetX;
uniform float u_offsetY;
uniform float u_seed;
uniform int   u_noiseType;
uniform int   u_fractalType;
uniform float u_weightedStrength;
uniform float u_pingPongStrength;
uniform int   u_cellularReturnType;
uniform float u_cellularJitter;

uniform float u_contrast;
uniform float u_brightness;
uniform float u_sharpness;
uniform float u_pixelSize;
uniform int   u_posterize;

uniform sampler2D u_colorRamp;

uniform int   u_maskEnabled;
uniform int   u_maskNoiseType;
uniform int   u_maskFractalType;
uniform float u_maskFrequency;
uniform int   u_maskOctaves;
uniform float u_maskLacunarity;
uniform float u_maskGain;
uniform float u_maskSeed;
uniform float u_maskContrast;
uniform float u_maskBrightness;

// ── Utilities ─────────────────────────────────────────────────────────────────

vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

float hash(vec2 p) {
  p = 50.0 * fract(p * 0.3183099 + vec2(0.71, 0.113));
  return -1.0 + 2.0 * fract(p.x * p.y * (p.x + p.y));
}

// ── 2D Simplex noise (Ashima Arts) ────────────────────────────────────────────

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                     -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m * m * m * m;
  vec3 x  = 2.0 * fract(p * C.www) - 1.0;
  vec3 h  = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x  = a0.x  * x0.x   + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// ── Value noise ───────────────────────────────────────────────────────────────

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),
             mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
}

// ── Value Cubic noise ─────────────────────────────────────────────────────────

float cubicInterp(float a, float b, float c, float d, float t) {
  float p = (d - c) - (a - b);
  return t*t*t*p + t*t*((a - b) - p) + t*(c - a) + b;
}

float vnoiseCubic(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float r0 = cubicInterp(hash(i+vec2(-1,-1)), hash(i+vec2(0,-1)), hash(i+vec2(1,-1)), hash(i+vec2(2,-1)), f.x);
  float r1 = cubicInterp(hash(i+vec2(-1, 0)), hash(i+vec2(0, 0)), hash(i+vec2(1, 0)), hash(i+vec2(2, 0)), f.x);
  float r2 = cubicInterp(hash(i+vec2(-1, 1)), hash(i+vec2(0, 1)), hash(i+vec2(1, 1)), hash(i+vec2(2, 1)), f.x);
  float r3 = cubicInterp(hash(i+vec2(-1, 2)), hash(i+vec2(0, 2)), hash(i+vec2(1, 2)), hash(i+vec2(2, 2)), f.x);
  return cubicInterp(r0, r1, r2, r3, f.y);
}

// ── Perlin noise ──────────────────────────────────────────────────────────────

float perlin(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  vec2 g00 = normalize(vec2(hash(i),              hash(i + vec2(0.3, 0.7))));
  vec2 g10 = normalize(vec2(hash(i + vec2(1,0)),  hash(i + vec2(1.3, 0.7))));
  vec2 g01 = normalize(vec2(hash(i + vec2(0,1)),  hash(i + vec2(0.3, 1.7))));
  vec2 g11 = normalize(vec2(hash(i + vec2(1,1)),  hash(i + vec2(1.3, 1.7))));
  return mix(mix(dot(g00, f), dot(g10, f - vec2(1,0)), u.x),
             mix(dot(g01, f - vec2(0,1)), dot(g11, f - vec2(1,1)), u.x), u.y);
}

// ── Cellular / Worley noise ───────────────────────────────────────────────────

float cellular(vec2 p, float jitter) {
  vec2 i = floor(p);
  float d1 = 1e9, d2 = 1e9;
  for (int cy = -2; cy <= 2; cy++) {
    for (int cx = -2; cx <= 2; cx++) {
      vec2 cell = i + vec2(float(cx), float(cy));
      vec2 rng = vec2(
        fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453),
        fract(sin(dot(cell, vec2(269.5, 183.3))) * 43758.5453)
      );
      vec2 pt = vec2(float(cx), float(cy)) + jitter * (rng * 2.0 - 1.0);
      float dist = length(pt - fract(p));
      if (dist < d1) { d2 = d1; d1 = dist; }
      else if (dist < d2) { d2 = dist; }
    }
  }
  if (u_cellularReturnType == 1) return d2 * 2.0 - 1.0;
  if (u_cellularReturnType == 2) return (d1 + d2) - 1.0;
  if (u_cellularReturnType == 3) return (d2 - d1) * 2.0 - 1.0;
  return d1 * 2.0 - 1.0;
}

// ── Noise dispatch ────────────────────────────────────────────────────────────

float sampleNoise(vec2 p) {
  if (u_noiseType == 2) return cellular(p, u_cellularJitter);
  if (u_noiseType == 3) return perlin(p);
  if (u_noiseType == 4) return vnoiseCubic(p);
  if (u_noiseType == 5) return vnoise(p);
  return snoise(p);
}

float pingPong(float t) {
  t -= floor(t * 0.5) * 2.0;
  return t < 1.0 ? t : 2.0 - t;
}

// ── Domain Warp ───────────────────────────────────────────────────────────────

float domainWarpProgressive(vec2 p) {
  vec2 wp = p; float dwAmp = 1.0, dwFreq = 1.0;
  for (int i = 0; i < 8; i++) {
    if (i >= u_octaves) break;
    wp += vec2(sampleNoise(wp * dwFreq), sampleNoise(wp * dwFreq + vec2(5.2, 1.3))) * dwAmp;
    dwAmp *= u_gain; dwFreq *= u_lacunarity;
  }
  return sampleNoise(wp);
}

float domainWarpIndependent(vec2 p) {
  vec2 tw = vec2(0.0); float dwAmp = 1.0, dwFreq = 1.0;
  for (int i = 0; i < 8; i++) {
    if (i >= u_octaves) break;
    tw += vec2(sampleNoise(p * dwFreq), sampleNoise(p * dwFreq + vec2(5.2, 1.3))) * dwAmp;
    dwAmp *= u_gain; dwFreq *= u_lacunarity;
  }
  return sampleNoise(p + tw);
}

// ── Fractal layering ──────────────────────────────────────────────────────────

float fractalNoise(vec2 p) {
  if (u_fractalType == 4) return domainWarpProgressive(p);
  if (u_fractalType == 5) return domainWarpIndependent(p);
  if (u_fractalType == 0) return sampleNoise(p);
  float amp = 1.0, freq = 1.0, value = 0.0, ampMax = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= u_octaves) break;
    float n = sampleNoise(p * freq);
    if      (u_fractalType == 2) { n = 1.0 - abs(n); n *= n; }
    else if (u_fractalType == 3) { n = pingPong(n * u_pingPongStrength + 1.0) - 1.0; }
    value  += n * amp;
    ampMax += amp;
    amp    *= u_gain * (1.0 - u_weightedStrength) + u_weightedStrength * amp;
    freq   *= u_lacunarity;
  }
  return value / ampMax;
}

// ── Mask noise ────────────────────────────────────────────────────────────────

float sampleMaskNoise(vec2 p) {
  if (u_maskNoiseType == 2) return cellular(p, 1.0);
  if (u_maskNoiseType == 3) return perlin(p);
  if (u_maskNoiseType == 4) return vnoiseCubic(p);
  if (u_maskNoiseType == 5) return vnoise(p);
  return snoise(p);
}

float fractalMaskNoise(vec2 p) {
  if (u_maskFractalType == 4) {
    vec2 wp = p; float da = 1.0, df = 1.0;
    for (int i = 0; i < 8; i++) {
      if (i >= u_maskOctaves) break;
      wp += vec2(sampleMaskNoise(wp*df), sampleMaskNoise(wp*df+vec2(5.2,1.3)))*da;
      da *= u_maskGain; df *= u_maskLacunarity;
    }
    return sampleMaskNoise(wp);
  }
  if (u_maskFractalType == 5) {
    vec2 tw = vec2(0.0); float da = 1.0, df = 1.0;
    for (int i = 0; i < 8; i++) {
      if (i >= u_maskOctaves) break;
      tw += vec2(sampleMaskNoise(p*df), sampleMaskNoise(p*df+vec2(5.2,1.3)))*da;
      da *= u_maskGain; df *= u_maskLacunarity;
    }
    return sampleMaskNoise(p + tw);
  }
  if (u_maskFractalType == 0) return sampleMaskNoise(p);
  float amp = 1.0, freq = 1.0, value = 0.0, ampMax = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= u_maskOctaves) break;
    float n = sampleMaskNoise(p * freq);
    if      (u_maskFractalType == 2) { n = 1.0 - abs(n); n *= n; }
    else if (u_maskFractalType == 3) { n = pingPong(n * 2.0 + 1.0) - 1.0; }
    value  += n * amp;
    ampMax += amp;
    amp    *= u_maskGain;
    freq   *= u_maskLacunarity;
  }
  return value / ampMax;
}

// ── Post-processing ───────────────────────────────────────────────────────────

float applySharpness(float v, float s) {
  if (s < 0.01) return v;
  float c = v * 2.0 - 1.0;
  float exponent = mix(1.0, 0.05, s);
  float shaped = sign(c) * pow(abs(c) + 0.00001, exponent);
  return clamp(shaped * 0.5 + 0.5, 0.0, 1.0);
}

// ── Main ──────────────────────────────────────────────────────────────────────

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;

  if (u_pixelSize > 1.5) {
    uv = floor(uv * u_resolution / u_pixelSize) * u_pixelSize / u_resolution;
  }

  vec2 p = (uv + vec2(u_offsetX, u_offsetY)) * u_resolution * u_frequency;
  float n = fractalNoise(p + u_seed * 0.01);
  float v = n * 0.5 + 0.5;

  v = (v + u_brightness - 0.5) * u_contrast + 0.5;
  v = clamp(v, 0.0, 1.0);
  v = applySharpness(v, u_sharpness);

  if (u_posterize > 1) {
    float levels = float(u_posterize);
    v = clamp(floor(v * levels) / (levels - 1.0), 0.0, 1.0);
  }

  vec4 rampSample = texture2D(u_colorRamp, vec2(v, 0.5));
  vec3 color = rampSample.rgb;
  float alpha = rampSample.a;

  if (u_maskEnabled == 1) {
    vec2 mp = uv * u_resolution * u_maskFrequency + u_maskSeed * 0.01;
    float mn = fractalMaskNoise(mp);
    float mv = mn * 0.5 + 0.5;
    mv = (mv + u_maskBrightness - 0.5) * u_maskContrast + 0.5;
    mv = clamp(mv, 0.0, 1.0);
    alpha *= mv;
  }

  gl_FragColor = vec4(color, alpha);
}
`;

// ── Index maps ────────────────────────────────────────────────────────────────

export const NOISE_IDX: Record<string, number> = {
  OpenSimplex2: 0, OpenSimplex2S: 1, Cellular: 2,
  Perlin: 3, ValueCubic: 4, Value: 5,
};
export const FRACTAL_IDX: Record<string, number> = {
  None: 0, FBm: 1, Ridged: 2, PingPong: 3,
  DomainWarpProgressive: 4, DomainWarpIndependent: 5,
};
export const CELLULAR_RETURN_IDX: Record<string, number> = {
  CellValue: 0, Distance: 0, Distance2: 1,
  Distance2Add: 2, Distance2Sub: 3, Distance2Mul: 2, Distance2Div: 3,
};

// ── WebGL helpers ─────────────────────────────────────────────────────────────

function createShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(s) ?? "Shader error");
  return s;
}

export function createProgram(gl: WebGLRenderingContext): WebGLProgram {
  const prog = gl.createProgram()!;
  gl.attachShader(prog, createShader(gl, gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(prog, createShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(prog) ?? "Link error");
  return prog;
}

export function createRampTexture(gl: WebGLRenderingContext, data: Uint8Array): WebGLTexture {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

export function setUniforms(
  gl: WebGLRenderingContext,
  prog: WebGLProgram,
  params: NoiseParams,
  w: number,
  h: number,
  rampTex: WebGLTexture,
): void {
  const u = (n: string) => gl.getUniformLocation(prog, n);

  // Update and bind color ramp
  const colorData = buildRampRgba(params.colorStops);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, rampTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, colorData);
  gl.uniform1i(u("u_colorRamp"), 0);

  gl.uniform2f(u("u_resolution"),       w, h);
  gl.uniform1f(u("u_frequency"),        params.frequency);
  gl.uniform1i(u("u_octaves"),          params.octaves);
  gl.uniform1f(u("u_lacunarity"),       params.lacunarity);
  gl.uniform1f(u("u_gain"),             params.gain);
  gl.uniform1f(u("u_offsetX"),          params.offsetX);
  gl.uniform1f(u("u_offsetY"),          params.offsetY);
  gl.uniform1f(u("u_seed"),             params.seed);
  gl.uniform1i(u("u_noiseType"),        NOISE_IDX[params.noiseType] ?? 0);
  gl.uniform1i(u("u_fractalType"),      FRACTAL_IDX[params.fractalType] ?? 0);
  gl.uniform1f(u("u_weightedStrength"), params.weightedStrength);
  gl.uniform1f(u("u_pingPongStrength"), params.pingPongStrength);
  gl.uniform1i(u("u_cellularReturnType"), CELLULAR_RETURN_IDX[params.cellularReturnType] ?? 0);
  gl.uniform1f(u("u_cellularJitter"),   params.cellularJitter);
  gl.uniform1f(u("u_contrast"),         params.contrast);
  gl.uniform1f(u("u_brightness"),       params.brightness);
  gl.uniform1f(u("u_sharpness"),        params.sharpness);
  gl.uniform1f(u("u_pixelSize"),        params.pixelSize);
  gl.uniform1i(u("u_posterize"),        params.posterize);

  gl.uniform1i(u("u_maskEnabled"),      params.maskEnabled ? 1 : 0);
  gl.uniform1i(u("u_maskNoiseType"),    NOISE_IDX[params.maskNoiseType] ?? 0);
  gl.uniform1i(u("u_maskFractalType"),  FRACTAL_IDX[params.maskFractalType] ?? 0);
  gl.uniform1f(u("u_maskFrequency"),    params.maskFrequency);
  gl.uniform1i(u("u_maskOctaves"),      params.maskOctaves);
  gl.uniform1f(u("u_maskLacunarity"),   params.maskLacunarity);
  gl.uniform1f(u("u_maskGain"),         params.maskGain);
  gl.uniform1f(u("u_maskSeed"),         params.maskSeed);
  gl.uniform1f(u("u_maskContrast"),     params.maskContrast);
  gl.uniform1f(u("u_maskBrightness"),   params.maskBrightness);
}

// ── One-shot render (used for export) ─────────────────────────────────────────

export function renderToCanvas(canvas: HTMLCanvasElement, params: NoiseParams): void {
  const gl = canvas.getContext("webgl", {
    preserveDrawingBuffer: true,
    alpha: true,
    premultipliedAlpha: false,
  });
  if (!gl) throw new Error("WebGL not supported");

  const prog = createProgram(gl);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER,
    new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a_position");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const rampTex = createRampTexture(gl, buildRampRgba(params.colorStops));

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  setUniforms(gl, prog, params, canvas.width, canvas.height, rampTex);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}
