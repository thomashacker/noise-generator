import { useEffect, useRef } from "react";
import { NoiseParams } from "./types";
import { buildRampRgba } from "./ramps";
import { createProgram, createRampTexture, setUniforms } from "./noiseRenderer";

interface Props {
  params: NoiseParams;
  previewSize: number;
}

export default function NoiseCanvas({ params, previewSize }: Props) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const glRef      = useRef<WebGLRenderingContext | null>(null);
  const progRef    = useRef<WebGLProgram | null>(null);
  const rampTexRef = useRef<WebGLTexture | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      preserveDrawingBuffer: true,
      alpha: true,
      premultipliedAlpha: false,
    });
    if (!gl) return;
    glRef.current = gl;

    const prog = createProgram(gl);
    progRef.current = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER,
      new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_position");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    rampTexRef.current = createRampTexture(gl, buildRampRgba(params.colorStops));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const gl = glRef.current;
    const prog = progRef.current;
    const rampTex = rampTexRef.current;
    if (!gl || !prog || !rampTex) return;

    const canvas = canvasRef.current!;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    setUniforms(gl, prog, params, canvas.width, canvas.height, rampTex);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }, [params]);

  return (
    <div style={{
      width: "100%", height: "100%",
      backgroundImage: "linear-gradient(45deg,#444 25%,transparent 25%),linear-gradient(-45deg,#444 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#444 75%),linear-gradient(-45deg,transparent 75%,#444 75%)",
      backgroundSize: "16px 16px",
      backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
      backgroundColor: "#2a2a2a",
    }}>
      <canvas
        ref={canvasRef}
        width={previewSize}
        height={previewSize}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
    </div>
  );
}
