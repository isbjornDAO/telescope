"use client";

import { useEffect, useRef } from "react";

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
// Three soft ribbons that fold as they drift. Slow and dim on purpose.
const FRAGMENT = `precision mediump float;uniform vec2 size;uniform float t;
float n(vec2 p){return sin(p.x)*sin(p.y);}
float fold(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.6,1.1,-1.1,1.6)*p+t*.05;a*=.5;}return v;}
void main(){vec2 u=gl_FragCoord.xy/size;float x=u.x*size.x/size.y;vec3 c=vec3(0.);
for(int i=0;i<3;i++){float k=float(i);
float line=.34+k*.15+.13*sin(x*(1.1+k*.35)+t*(.11+k*.03)+k*2.1)+.16*fold(vec2(x*.8+k*3.,t*.09+k));
float d=u.y-line;float glow=d>0.?exp(-d*(3.6+k)):exp(d*26.);
float silk=.78+.22*sin(x*9.+fold(vec2(x*2.,t*.12+k))*7.+k);
vec3 tint=mix(vec3(.25,.95,.68),vec3(.42,.5,.98),clamp(d*2.2+k*.18,0.,1.));
c+=tint*glow*silk*(.34-k*.07);}
c*=smoothstep(0.,.2,u.y);gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}`;

/** Quiet northern lights. Only profiles have them. */
export function Aurora() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const gl = el.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    const [size, time] = [gl.getUniformLocation(program, "size"), gl.getUniformLocation(program, "t")];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const draw = (ms: number) => {
      // Soft light needs few pixels: half size is plenty.
      const [w, h] = [Math.ceil(el.clientWidth / 2), Math.ceil(el.clientHeight / 2)];
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(size, w, h);
      gl.uniform1f(time, still ? 8 : 8 + ms / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      gl.deleteProgram(program);
    };
  }, []);

  return <canvas ref={canvas} className="aurora" aria-hidden="true" />;
}
