(() => {
  const canvas = document.querySelector('.mast-motion');
  if (!canvas) return;

  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return;

  const vertexSource = `
    attribute vec2 uv;
    uniform mediump float side;
    uniform mediump float progress;
    uniform mediump float narrow;
    varying mediump vec3 surfaceNormal;
    varying mediump vec2 surfaceUV;
    varying mediump vec2 positionOnScreen;

    vec3 ribbon(float along, float across) {
      float right = step(0.0, side);
      float arch = max(0.0, sin(along * 3.14159));
      float phase = along * (5.35 - right * 0.76) + 0.62 + right * 2.05;
      float turn = (1.0 - progress) * (0.74 + 0.28 * arch);
      float twist = phase + side * turn;
      float reach = 0.24 + right * 0.06;
      float center = 1.06 - reach * arch + 0.11 * sin(phase);
      float y = 1.28 - 2.56 * along + 0.10 * sin(phase + right);
      float z = 0.37 * cos(phase - turn);
      float width = (0.36 + 0.04 * right) * (0.76 + 0.24 * arch) * mix(1.0, 0.54, narrow);
      float cross = across * width;
      // Roll the edges and put a shallow convex profile across the foil.
      float bend = cross * cross * (0.9 + 0.65 * pow(abs(across), 4.0));
      return vec3(
        side * (center + 0.14 * narrow + turn * 0.23) + cross * cos(twist) - bend * sin(twist),
        y + cross * sin(phase + 0.6) * 0.47,
        z + cross * sin(twist) + bend * cos(twist)
      );
    }

    void main() {
      vec3 p = ribbon(uv.x, uv.y);
      vec3 tangent = ribbon(uv.x + 0.001, uv.y) - p;
      vec3 across = ribbon(uv.x, uv.y + 0.002) - p;
      surfaceNormal = normalize(cross(tangent, across));
      surfaceUV = uv;
      positionOnScreen = p.xy * (1.0 + 0.15 * p.z);
      gl_Position = vec4(positionOnScreen, -p.z * 0.7, 1.0);
    }
  `;

  const fragmentSource = `
    precision mediump float;
    uniform float side;
    uniform float progress;
    uniform float dark;
    uniform float narrow;
    varying vec3 surfaceNormal;
    varying vec2 surfaceUV;
    varying vec2 positionOnScreen;

    float lightStrip(float distance, float size) {
      float falloff = distance / size;
      return exp(-falloff * falloff);
    }

    void main() {
      vec3 n = normalize(surfaceNormal);
      n = n.z < 0.0 ? -n : n;
      vec3 reflection = reflect(vec3(0.0, 0.0, -1.0), n);
      float light = lightStrip(reflection.x + reflection.y * 0.34 - 0.19, 0.25);
      float rim = lightStrip(reflection.y - reflection.x * 0.47 + 0.41, 0.095);
      float travel = lightStrip(surfaceUV.x - mix(-0.22, 1.18, progress), 0.12);
      float corrugation = 0.5 + 0.5 * sin(surfaceUV.y * 390.0 + surfaceUV.x * 35.0);
      float edgeDistance = abs(surfaceUV.y);
      float bevel = smoothstep(0.91, 0.985, edgeDistance);
      float fillet = lightStrip(edgeDistance - 0.89, 0.012);

      vec3 gold = mix(vec3(0.38, 0.21, 0.067), vec3(0.99, 0.78, 0.36), 0.24 + 0.59 * light);
      vec3 navy = mix(vec3(0.018, 0.073, 0.17), vec3(0.28, 0.43, 0.65), 0.14 + 0.68 * light);
      vec3 metal = mix(navy, gold, step(0.0, side));
      metal += vec3(0.26, 0.21, 0.14) * rim + vec3(0.18, 0.13, 0.055) * travel * light;
      metal *= 0.965 + 0.065 * corrugation;
      metal = mix(metal, vec3(0.94, 0.75, 0.38), bevel * (0.51 + 0.32 * light) + fillet * 0.19);

      // Keep contrast behind the words while letting the metal define the edges.
      float outer = smoothstep(0.64, 0.96, abs(positionOnScreen.x));
      float clearance = mix(outer, max(outer, smoothstep(0.49, 0.99, abs(positionOnScreen.y))), 0.38);
      float opacity = clearance * mix(0.88, 0.83, dark) * mix(1.0, 0.76, narrow);
      opacity *= smoothstep(0.0, 0.43, progress);
      gl_FragColor = vec4(metal, opacity);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) return;

  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const vertices = [];
  const segments = 112;
  const columns = 28;
  for (let row = 0; row < segments; row++) {
    for (let column = 0; column < columns; column++) {
      const u = row / segments;
      const nextU = (row + 1) / segments;
      const v = -1 + 2 * column / columns;
      const nextV = -1 + 2 * (column + 1) / columns;
      vertices.push(u, v, nextU, v, u, nextV, u, nextV, nextU, v, nextU, nextV);
    }
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  const uv = gl.getAttribLocation(program, 'uv');
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(uv);

  const side = gl.getUniformLocation(program, 'side');
  const progress = gl.getUniformLocation(program, 'progress');
  const dark = gl.getUniformLocation(program, 'dark');
  const narrow = gl.getUniformLocation(program, 'narrow');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const root = document.documentElement;
  const layout = canvas.parentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const duration = 2800;
  let elapsed = motion.matches ? 0 : duration;
  let previousTime;
  let frame;
  let visible = false;

  function paint() {
    if (gl.isContextLost()) return;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(dark, Number(root.dataset.theme === 'dark'));
    gl.uniform1f(progress, 1 - (1 - elapsed / duration) ** 2.4);
    gl.uniform1f(side, -1);
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 2);
    gl.uniform1f(side, 1);
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 2);
  }

  function resize() {
    const { width, height } = layout.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1_200_000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(narrow, Math.max(0, Math.min(1, (900 - width) / 490)));
    paint();
  }

  function step(now) {
    elapsed = Math.min(duration, elapsed + (previousTime === undefined ? 0 : now - previousTime));
    previousTime = now;
    paint();
    frame = elapsed < duration ? requestAnimationFrame(step) : undefined;
  }

  function syncPlayback() {
    if (visible && !document.hidden && motion.matches && elapsed < duration) {
      if (frame === undefined) frame = requestAnimationFrame(step);
    } else {
      cancelAnimationFrame(frame);
      frame = previousTime = undefined;
    }
  }

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(layout);
  else window.addEventListener('resize', resize);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', syncPlayback);
  motion.addEventListener('change', () => {
    if (!motion.matches) {
      elapsed = duration;
      paint();
    }
    syncPlayback();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }).observe(layout);
  } else {
    visible = true;
    syncPlayback();
  }
})();
