/* ============================================================================
   Portfolio Animations Runtime
   Faithfully implements every animation & interaction for Prashant's portfolio
   on top of the existing Prashant Kumar portfolio HTML & CSS without altering
   layout, design, or content.
   ============================================================================ */
(function () {
  'use strict';

  var HERO_RETURN_EVENT = 'portfolio:hero-return';
  var THEME_EVENT = 'portfolio-theme';
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var noReduceMQ = window.matchMedia('(prefers-reduced-motion: no-preference)');
  var mobileCoarseMQ = window.matchMedia('(max-width: 700px) and (pointer: coarse)');

  function onMQChange(mq, fn) {
    if (!mq || typeof fn !== 'function') return;
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', fn);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(fn);
    }
  }

  function normalizeRoutePath(pathname) {
    var p = (pathname || '/').replace(/\/index\.html$/i, '/').replace(/\.html$/i, '');
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p || '/';
  }

  /* --------------------------------------------------------------------------
     1. Smooth Section Anchor Navigation (dispatches hero-return for #about)
     -------------------------------------------------------------------------- */
  function navigateHash(href, instant) {
    var url;
    try {
      url = new URL(href, window.location.href);
    } catch (e) {
      return false;
    }
    var curPath = normalizeRoutePath(window.location.pathname);
    var targetPath = normalizeRoutePath(url.pathname);
    if (url.origin !== window.location.origin || targetPath !== curPath || url.search !== window.location.search || !url.hash) {
      return false;
    }
    var id;
    try {
      id = decodeURIComponent(url.hash.slice(1));
    } catch (e) {
      return false;
    }
    if (!id) {
      window.dispatchEvent(new Event(HERO_RETURN_EVENT));
      window.scrollTo({ top: 0, behavior: instant || reduceMQ.matches ? 'instant' : 'smooth' });
      return true;
    }
    var target = document.getElementById(id);
    if (!target) return false;
    if (window.location.hash) {
      try {
        history.replaceState(history.state, '', window.location.pathname + window.location.search);
      } catch (e) {}
    }
    if (id === 'about') {
      window.dispatchEvent(new Event(HERO_RETURN_EVENT));
    }
    target.scrollIntoView({
      behavior: instant || reduceMQ.matches ? 'instant' : 'smooth',
      block: 'start',
    });
    var addedTabindex = !target.hasAttribute('tabindex');
    if (addedTabindex) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    if (addedTabindex) {
      target.addEventListener('blur', function () {
        target.removeAttribute('tabindex');
      }, { once: true });
    }
    return true;
  }

  function initSectionNavigation() {
    if (window.location.hash) {
      navigateHash(window.location.href, true);
    }
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!link || link.hasAttribute('download')) return;
      if (link.target && link.target !== '_self') return;
      if (link.closest('#navigation-panel')) return; // handled by dialog close animation
      if (navigateHash(link.href, false)) {
        e.preventDefault();
      }
    });
    window.addEventListener('hashchange', function () {
      navigateHash(window.location.href, true);
    });
  }

  /* --------------------------------------------------------------------------
     2. Hero Kinetic Display Title Intro (Pure CSS keyframes + Vanilla JS)
     -------------------------------------------------------------------------- */
  function initHeroTitleIntro() {
    var title = document.querySelector('.hero-display-title');
    var hero = title ? title.closest('.hero') : null;
    if (!title || !hero) return;

    var letters = Array.from(title.querySelectorAll('.hero-letter'));
    var marks = Array.from(title.querySelectorAll('.hero-code-mark svg'));
    var words = Array.from(title.querySelectorAll('.hero-word'));
    var settleTimer = 0;

    // Configure per-mark and per-letter CSS custom properties once
    var maxEndMs = 950 + 140;
    marks.forEach(function (svg, idx) {
      svg.style.setProperty('--hero-mark-rot', idx === 0 ? '-45deg' : '45deg');
      svg.style.setProperty('--hero-delay', (60 + idx * 80) + 'ms');
    });

    words.forEach(function (wordEl, wordIdx) {
      var dir = wordIdx === 0 ? 1 : -1;
      var wordLetters = Array.from(wordEl.querySelectorAll('.hero-letter'));
      var count = wordLetters.length;
      wordLetters.forEach(function (letterEl, i) {
        var orderIdx = wordIdx === 0 ? i : count - 1 - i;
        var delayMs = wordIdx * 100 + orderIdx * 35;
        letterEl.dataset.heroDir = String(dir);
        letterEl.style.setProperty('--hero-delay', delayMs + 'ms');
        if (delayMs + 820 > maxEndMs) maxEndMs = delayMs + 820;
      });
    });

    function clearSettleTimer() {
      if (settleTimer) {
        clearTimeout(settleTimer);
        settleTimer = 0;
      }
    }

    function settleImmediately() {
      clearSettleTimer();
      hero.dataset.heroIntro = 'done';
      title.dataset.motion = 'settled';
    }

    function isVisibleEnough() {
      var r = title.getBoundingClientRect();
      if (r.height <= 0) return true;
      return Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) >= 0.4 * r.height;
    }

    var visible = isVisibleEnough();

    function resetToReady() {
      clearSettleTimer();
      if (reduceMQ.matches) {
        settleImmediately();
        return;
      }
      hero.dataset.heroIntro = 'pending';
      title.dataset.motion = 'ready';
    }

    function playIntro() {
      clearSettleTimer();
      if (reduceMQ.matches) {
        settleImmediately();
        return;
      }
      hero.dataset.heroIntro = 'pending';
      title.dataset.motion = 'ready';
      // Force layout reflow so CSS keyframe animations replay cleanly
      void title.offsetWidth;
      title.dataset.introPlays = String(Number(title.dataset.introPlays || 0) + 1);
      title.dataset.motion = 'entering';
      settleTimer = window.setTimeout(function () {
        settleTimer = 0;
        hero.dataset.heroIntro = 'done';
        title.dataset.motion = 'settled';
      }, maxEndMs + 80);
    }

    function onHeroReturn() {
      if (reduceMQ.matches) {
        settleImmediately();
        return;
      }
      resetToReady();
      visible = isVisibleEnough();
      if (visible) playIntro();
    }

    function onPageShow(e) {
      if (e.persisted) onHeroReturn();
    }

    var io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        function (entries) {
          var entry = entries[0];
          if (!entry) return;
          if (reduceMQ.matches) {
            settleImmediately();
            return;
          }
          if (entry.isIntersecting) {
            if (entry.intersectionRatio >= 0.4 && !visible) {
              visible = true;
              playIntro();
            }
          } else {
            resetToReady();
            visible = false;
          }
        },
        { threshold: [0, 0.4] }
      );
      io.observe(title);
    }

    onMQChange(reduceMQ, function () {
      if (reduceMQ.matches) {
        settleImmediately();
      } else {
        visible = isVisibleEnough();
        if (visible) playIntro();
      }
    });

    if (reduceMQ.matches) {
      settleImmediately();
    } else if (visible) {
      playIntro();
    } else {
      resetToReady();
    }

    window.addEventListener(HERO_RETURN_EVENT, onHeroReturn);
    window.addEventListener('pageshow', onPageShow);

    // Safety fallback so hero letters can never remain hidden
    if (letters.length || marks.length) {
      window.addEventListener('load', function () {
        if (hero.dataset.heroIntro === 'pending' && isVisibleEnough() && title.dataset.motion !== 'entering') {
          playIntro();
        }
      });
    }
  }

  /* --------------------------------------------------------------------------
     3. Interactive WebGL Code Glyph Background (exact GLSL shader & ripples)
     -------------------------------------------------------------------------- */
  function initGlyphBackground() {
    var host = document.querySelector('.hero-code-background[data-slot="glyph-background"]');
    if (!host) return;
    var canvas = host.querySelector('canvas');
    var fallback = host.querySelector('.glyph-code-fallback');
    if (!canvas || !fallback) return;

    var codeText = fallback.textContent || '';
    var fontSize = 12;
    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    var vertSrc =
      'attribute vec2 position;\n' +
      'void main() {\n' +
      '  gl_Position = vec4(position, 0.0, 1.0);\n' +
      '}\n';

    var fragSrc =
      'precision highp float;\n' +
      'uniform sampler2D atlas;\n' +
      'uniform vec2 size;\n' +
      'uniform vec2 cell;\n' +
      'uniform float dpr;\n' +
      'uniform float time;\n' +
      'uniform float rest;\n' +
      'uniform float haze;\n' +
      'uniform float hoverInk;\n' +
      'uniform vec3 pointer;\n' +
      'uniform float activity;\n' +
      'uniform vec2 drift;\n' +
      'uniform vec3 color;\n' +
      'uniform vec3 accent;\n' +
      'uniform vec4 waves[12];\n' +
      'uniform vec4 trail[8];\n' +
      'float hash(vec2 p) {\n' +
      '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);\n' +
      '}\n' +
      'float smoothNoise(vec2 p) {\n' +
      '  vec2 i = floor(p);\n' +
      '  vec2 f = fract(p);\n' +
      '  vec2 u = f * f * (3.0 - 2.0 * f);\n' +
      '  return mix(\n' +
      '    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),\n' +
      '    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),\n' +
      '    u.y\n' +
      '  );\n' +
      '}\n' +
      'float outline(float kind, float angle, float phase) {\n' +
      '  if (kind < 0.5) return 1.0;\n' +
      '  if (kind < 1.5) {\n' +
      '    float s = sin(angle);\n' +
      '    float c = cos(angle);\n' +
      '    return (2.0 - 2.0 * s + s * sqrt(abs(c)) / (s + 1.4)) * 0.42;\n' +
      '  }\n' +
      '  return 1.0 + 0.14 * sin(3.0 * angle + phase) + 0.08 * sin(5.0 * angle - phase * 1.3);\n' +
      '}\n' +
      'void main() {\n' +
      '  vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);\n' +
      '  vec2 index = floor(pixel / cell);\n' +
      '  vec2 point = (index + 0.5) * cell / dpr;\n' +
      '  float ring = 0.0;\n' +
      '  for (int i = 0; i < 6; i++) {\n' +
      '    vec4 a = waves[i * 2];\n' +
      '    vec4 b = waves[i * 2 + 1];\n' +
      '    if (a.w <= 0.0) continue;\n' +
      '    vec2 v = point - a.xy;\n' +
      '    float angle = atan(-v.y, v.x);\n' +
      '    float shape = mix(1.0, outline(b.x, angle, b.z), b.y);\n' +
      '    shape *= 1.0 + 0.07 * sin(3.0 * angle + b.z + b.w) + 0.05 * sin(5.0 * angle - b.z * 1.7 - b.w * 1.3) + 0.03 * sin(9.0 * angle + b.w * 2.1);\n' +
      '    float d = length(v) - a.z * shape;\n' +
      '    float k = d > 0.0 ? d / 14.0 : d / 42.0;\n' +
      '    ring = max(ring, exp(-k * k) * a.w);\n' +
      '  }\n' +
      '  float focus = length((point - pointer.xy) / vec2(86.0, 48.0));\n' +
      '  float hover = pointer.z * (1.0 - smoothstep(0.12, 1.0, focus));\n' +
      '  for (int i = 0; i < 8; i++) {\n' +
      '    vec4 t = trail[i];\n' +
      '    if (t.w <= 0.0) continue;\n' +
      '    vec2 v = point - t.xy;\n' +
      '    hover += t.w * exp(-dot(v, v) / (2.0 * t.z * t.z));\n' +
      '  }\n' +
      '  hover = min(hover, 1.0);\n' +
      '  mat2 turn = mat2(0.82, 0.57, -0.57, 0.82);\n' +
      '  vec2 q = turn * (point - drift);\n' +
      '  float blob = smoothNoise(vec2(q.x / 140.0, q.y / 80.0) + vec2(time * 0.04, 0.0)) * 0.62\n' +
      '    + smoothNoise(vec2(q.x / 62.0, q.y / 36.0) + vec2(3.7, time * 0.06)) * 0.38;\n' +
      '  float grain = smoothNoise(vec2(q.x / 30.0, q.y / 14.0) + vec2(time * 0.2, 7.3));\n' +
      '  float cloud = blob * (0.82 + 0.24 * grain);\n' +
      '  float mask = pow(smoothstep(0.47 - 0.2 * activity, 0.84, cloud), 2.6);\n' +
      '  float ink = texture2D(atlas, pixel / size).a;\n' +
      '  vec2 viewport = size / dpr;\n' +
      '  vec2 patchSize = vec2(min(110.0, viewport.x * 0.23), 38.0);\n' +
      '  vec2 a = (point - viewport * vec2(0.16, 0.22)) / patchSize;\n' +
      '  vec2 b = (point - viewport * vec2(0.83, 0.36)) / patchSize;\n' +
      '  vec2 c = (point - viewport * vec2(0.22, 0.77)) / patchSize;\n' +
      '  vec2 d = (point - viewport * vec2(0.84, 0.82)) / patchSize;\n' +
      '  float idle = max(\n' +
      '    max(exp(-dot(a, a)) * (0.8 + 0.15 * sin(time * 0.18)),\n' +
      '        exp(-dot(b, b)) * (0.8 + 0.15 * sin(time * 0.18 + 1.6))),\n' +
      '    max(exp(-dot(c, c)) * (0.8 + 0.15 * sin(time * 0.18 + 3.2)),\n' +
      '        exp(-dot(d, d)) * (0.8 + 0.15 * sin(time * 0.18 + 4.8)))\n' +
      '  );\n' +
      '  float grey = ink * clamp(rest + 0.075 * idle + haze * mask * (1.0 + 0.3 * activity) + hoverInk * hover * (0.9 + 0.1 * mask), 0.0, 1.0);\n' +
      '  float blue = ink * ring * 0.10;\n' +
      '  float alpha = grey + blue - grey * blue;\n' +
      '  vec3 tint = color * grey * (1.0 - blue) + accent * blue;\n' +
      '  gl_FragColor = vec4(tint, alpha);\n' +
      '}\n';

    function compile(type, src) {
      var shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    }

    var vs = compile(gl.VERTEX_SHADER, vertSrc);
    var fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    var prog = gl.createProgram();
    if (!vs || !fs || !prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var posLoc = gl.getAttribLocation(prog, 'position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    var uNames = ['atlas', 'size', 'cell', 'dpr', 'time', 'rest', 'haze', 'hoverInk', 'pointer', 'activity', 'drift', 'color', 'accent', 'waves[0]', 'trail[0]'];
    var uniforms = {};
    uNames.forEach(function (n) { uniforms[n] = gl.getUniformLocation(prog, n); });

    gl.uniform1i(uniforms.atlas, 0);
    gl.uniform1f(uniforms.rest, 0.025);
    gl.uniform1f(uniforms.haze, 0.08);
    gl.uniform1f(uniforms.hoverInk, 0.38);

    var atlasCanvas = document.createElement('canvas');
    var atlasCtx = atlasCanvas.getContext('2d');
    var colorProbe = document.createElement('canvas').getContext('2d');
    var width = 0, height = 0, dpr = 1, time = 0, rafId = 0, lastTs = 0;
    var inView = true, contextLost = false;
    var pointerLocal = null, pointerClient = null;
    var waves = [], trail = [];
    var wavesBuf = new Float32Array(48);
    var trailBuf = new Float32Array(32);

    function syncColor() {
      if (!colorProbe) return;
      colorProbe.fillStyle = getComputedStyle(host).color;
      colorProbe.fillRect(0, 0, 1, 1);
      var px = colorProbe.getImageData(0, 0, 1, 1).data;
      gl.uniform3f(uniforms.color, px[0] / 255, px[1] / 255, px[2] / 255);
      gl.uniform3f(uniforms.accent, px[0] / 255, px[1] / 255, px[2] / 255);
    }

    function draw() {
      if (contextLost || !width || !height) return;
      wavesBuf.fill(0);
      waves = waves.filter(function (w) { return time - w.at < 4; });
      waves.forEach(function (w, idx) {
        var age = time - w.at;
        var alpha = Math.min(1, age / 0.08) * Math.exp(-age / 1.3) * Math.min(1, (4 - age) / 0.5);
        wavesBuf.set([w.x, w.y, (420 * age) / (1 + 0.4 * age), alpha, 0, 0, 0, 0], idx * 8);
      });
      trailBuf.fill(0);
      trail = trail.filter(function (pt) { return time - pt.at < 0.45; });
      trail.forEach(function (pt, idx) {
        var p = (time - pt.at) / 0.45;
        trailBuf.set([pt.x, pt.y, 28, 0.18 * (1 - p) * (1 - p)], idx * 4);
      });
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniforms.size, canvas.width, canvas.height);
      gl.uniform2f(uniforms.cell, 8 * dpr, 18 * dpr);
      gl.uniform1f(uniforms.dpr, dpr);
      gl.uniform1f(uniforms.time, time);
      gl.uniform3f(uniforms.pointer, pointerLocal ? pointerLocal.x : -1000, pointerLocal ? pointerLocal.y : -1000, pointerLocal ? 1 : 0);
      gl.uniform1f(uniforms.activity, trail.length / 8);
      gl.uniform2f(uniforms.drift, -8 * time, 4 * time);
      gl.uniform4fv(uniforms['waves[0]'], wavesBuf);
      gl.uniform4fv(uniforms['trail[0]'], trailBuf);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function wrapLines(maxW) {
      if (maxW <= 0) return [];
      var measure = function (s) { return atlasCtx.measureText(s).width; };
      var out = [];
      codeText.split('\n').forEach(function (line) {
        var wrapped = false;
        var rest = line;
        while (rest && measure((wrapped ? '  ' : '') + rest) > maxW) {
          var prefix = wrapped ? '  ' : '';
          var cut = rest.length;
          while (cut > 1 && measure(prefix + rest.slice(0, cut)) > maxW) cut--;
          var space = rest.lastIndexOf(' ', cut);
          if (space > cut / 2) cut = space;
          out.push(prefix + rest.slice(0, cut));
          rest = rest.slice(cut).trimStart();
          wrapped = true;
        }
        out.push((wrapped && rest ? '  ' : '') + rest);
      });
      return out.length ? out : [' '];
    }

    function rebuildAtlas() {
      if (contextLost || !atlasCtx) return;
      var rect = host.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (!width || !height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1500000 / Math.max(1, width * height)));
      canvas.width = atlasCanvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = atlasCanvas.height = Math.max(1, Math.round(height * dpr));
      atlasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      atlasCtx.clearRect(0, 0, width, height);
      atlasCtx.fillStyle = 'white';
      atlasCtx.font = '400 ' + fontSize + 'px ' + getComputedStyle(host).fontFamily;
      atlasCtx.textBaseline = 'top';

      var lineH = fontSize * 1.7;
      var rows = Math.ceil(height / lineH);
      var cols = Math.max(1, Math.floor(width / 370));
      var colW = width / cols;
      var lines = wrapLines(Math.max(1, colW - 40));

      for (var c = 0; c < cols; c++) {
        atlasCtx.save();
        atlasCtx.beginPath();
        atlasCtx.rect(c * colW + 20, 0, colW - 40, height);
        atlasCtx.clip();
        var topOffset = width <= 700 ? 112 : 12;
        for (var r = 0; r < rows; r++) {
          atlasCtx.fillText(lines[(r + c * rows) % lines.length], c * colW + 20, topOffset + r * lineH);
        }
        atlasCtx.restore();
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
      syncColor();
      draw();
      host.dataset.renderer = 'webgl';
    }

    function tick(now) {
      if (now - lastTs >= 1000 / 30) {
        time += lastTs ? Math.min((now - lastTs) / 1000, 0.064) : 0;
        lastTs = now;
        draw();
      }
      rafId = requestAnimationFrame(tick);
    }

    function syncLoop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
      var run = inView && !document.hidden && !reduceMQ.matches && !contextLost;
      host.dataset.animated = String(run);
      if (run) {
        rafId = requestAnimationFrame(tick);
      } else {
        waves = [];
        trail = [];
        if (!inView || document.hidden) pointerLocal = null;
        if (inView && !document.hidden) draw();
      }
    }

    function toLocal(e) {
      var r = host.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, at: time };
    }

    function updatePointerFromScroll() {
      var r = host.getBoundingClientRect();
      var lx = (pointerClient ? pointerClient.x : -1000) - r.left;
      var ly = (pointerClient ? pointerClient.y : -1000) - r.top;
      pointerLocal = pointerClient && lx >= 0 && lx <= r.width && ly >= 0 && ly <= r.height ? { x: lx, y: ly } : null;
      if (reduceMQ.matches) draw();
    }

    window.addEventListener('pointermove', function (e) {
      if (!inView) return;
      pointerClient = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY };
      updatePointerFromScroll();
      if (reduceMQ.matches) {
        draw();
        return;
      }
      var pt = toLocal(e);
      var prev = trail[trail.length - 1];
      if (pt.x < 0 || pt.x > width || pt.y < 0 || pt.y > height) return;
      if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 14) return;
      trail = trail.slice(-7).concat([pt]);
    }, { passive: true, capture: true });

    window.addEventListener('pointerdown', function (e) {
      if (reduceMQ.matches || !inView) return;
      var pt = toLocal(e);
      if (pt.x >= 0 && pt.x <= width && pt.y >= 0 && pt.y <= height) {
        waves = waves.slice(-5).concat([pt]);
      }
    }, { passive: true, capture: true });

    window.addEventListener('scroll', updatePointerFromScroll, { passive: true });
    window.addEventListener('blur', function () {
      pointerClient = null;
      pointerLocal = null;
      if (reduceMQ.matches) draw();
    });
    document.documentElement.addEventListener('pointerleave', function () {
      pointerClient = null;
      pointerLocal = null;
      if (reduceMQ.matches) draw();
    });
    canvas.addEventListener('webglcontextlost', function () {
      contextLost = true;
      host.dataset.renderer = 'fallback';
      syncLoop();
    });

    new ResizeObserver(rebuildAtlas).observe(host);
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      syncLoop();
    }).observe(host);
    new MutationObserver(function () {
      syncColor();
      draw();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    reduceMQ.addEventListener('change', syncLoop);
    document.addEventListener('visibilitychange', syncLoop);

    rebuildAtlas();
    syncLoop();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(rebuildAtlas);
    }
  }

  /* --------------------------------------------------------------------------
     4. Terminal Blinking Caret
     -------------------------------------------------------------------------- */
  function initTerminalText() {
    document.querySelectorAll('.terminal-text').forEach(function (el) {
      var visible = false;
      function sync() {
        el.dataset.running = String(visible && !document.hidden && !reduceMQ.matches);
      }
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        sync();
      }).observe(el);
      reduceMQ.addEventListener('change', sync);
      document.addEventListener('visibilitychange', sync);
      sync();
    });
  }

  /* --------------------------------------------------------------------------
     5. 3D Scroll-Driven Portrait Flip Journey (Hero B&W -> Bio Color)
     -------------------------------------------------------------------------- */
  function initPortraitJourney() {
    var journey = document.querySelector('.portrait-journey');
    var card = journey ? journey.querySelector('.portrait-card') : null;
    var about = journey ? journey.closest('.about-section') : null;
    var heroLink = about ? about.querySelector('.hero-portrait-link') : null;
    var bioFigure = about ? about.querySelector('.bio-portrait') : null;
    var stickyStage = journey ? journey.querySelector('.portrait-sticky-stage') : null;
    if (!journey || !card || !about || !heroLink || !bioFigure || !stickyStage) return;

    var rafId = 0, current = 0, target = 0, startY = 0, travel = 1;
    var scaleX0 = 0.5, scaleY0 = 0.5, dy0 = 0, dx0 = 0, r0 = 9, r1 = 16, lastTs = 0;

    function smoothstep(edge0, edge1, x) {
      var t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    }

    function updateLandingScrollFrames() {
      var active = about.dataset.landingScrollActive === 'true';
      if (!active) return;

      var midBlend = smoothstep(0.14, 0.38, current);
      var endBlend = smoothstep(0.62, 0.86, current);

      var midLayer = card.querySelector('.portrait-face-front .landing-scroll-layer-mid');
      if (midLayer) {
        midLayer.style.opacity = midBlend.toFixed(4);
        midLayer.style.transform = 'scale(' + (1.03 - 0.03 * midBlend).toFixed(4) + ')';
      }

      var endLayer = card.querySelector('.portrait-face-back .landing-scroll-layer-end');
      if (endLayer) {
        endLayer.style.opacity = endBlend.toFixed(4);
        endLayer.style.transform = 'scale(' + (1.03 - 0.03 * endBlend).toFixed(4) + ')';
      }

      var activeIdx = current < 0.28 ? 0 : current < 0.74 ? 1 : 2;
      card.querySelectorAll('.landing-scroll-indicator').forEach(function (ind) {
        var dots = ind.querySelectorAll('.landing-scroll-dot');
        dots.forEach(function (dot, idx) {
          dot.classList.toggle('is-active', idx === activeIdx);
        });
      });
    }

    function render() {
      var sx = scaleX0 + (1 - scaleX0) * current;
      var sy = scaleY0 + (1 - scaleY0) * current;
      var eased = current * current * (3 - 2 * current);
      card.style.transform =
        'perspective(1200px) translate(' + (dx0 * (1 - current)) + 'px, ' + (dy0 * (1 - current)) + 'px) ' +
        'scale(' + sx + ', ' + sy + ') rotateY(' + (180 * eased) + 'deg)';
      card.style.borderRadius = (r0 + (r1 - r0) * current) + 'px';
      card.style.willChange = current > 0 && current < 1 ? 'transform' : 'auto';
      about.classList.toggle('portrait-motion-active', target > 0 || current > 0);
      updateLandingScrollFrames();
    }

    function step(ts) {
      var dt = lastTs ? Math.min(ts - lastTs, 64) : 16.67;
      lastTs = ts;
      current += (target - current) * (1 - Math.exp(-dt / (mobileCoarseMQ.matches ? 100 : 65)));
      var done = Math.abs(target - current) < 1e-4;
      if (done) current = target;
      render();
      rafId = done ? 0 : requestAnimationFrame(step);
      if (done) lastTs = 0;
    }

    function onScroll() {
      if (!noReduceMQ.matches) return;
      target = Math.max(0, Math.min(1, (window.scrollY - startY) / travel));
      about.classList.toggle('portrait-motion-active', target > 0 || current > 0);
      if (!rafId && target !== current) {
        rafId = requestAnimationFrame(step);
      }
    }

    function measure() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
      if (!noReduceMQ.matches) {
        about.classList.remove('portrait-motion-ready', 'portrait-motion-active');
        return;
      }
      about.classList.add('portrait-motion-ready');
      var aboutRect = about.getBoundingClientRect();
      var heroRect = heroLink.getBoundingClientRect();
      var bioRect = bioFigure.getBoundingClientRect();
      var stageH = mobileCoarseMQ.matches
        ? stickyStage.getBoundingClientRect().height
        : document.documentElement.clientHeight;
      var restTop = stageH - 20 - bioRect.height;

      startY = aboutRect.top + window.scrollY;
      travel = bioRect.top + window.scrollY - startY - restTop;

      if (travel <= 0 || !bioRect.width) {
        about.classList.remove('portrait-motion-ready', 'portrait-motion-active');
        return;
      }

      scaleX0 = heroRect.width / bioRect.width;
      scaleY0 = heroRect.height / bioRect.height;
      dy0 = heroRect.top + window.scrollY - startY - restTop - (bioRect.height - heroRect.height) / 2;
      dx0 = heroRect.left + heroRect.width / 2 - (bioRect.left + bioRect.width / 2);
      r0 = parseFloat(getComputedStyle(heroLink).borderTopLeftRadius) / Math.min(scaleX0, scaleY0);
      r1 = parseFloat(getComputedStyle(bioFigure).borderTopLeftRadius);

      journey.style.height = (travel + stageH) + 'px';
      card.style.width = bioRect.width + 'px';
      card.style.height = bioRect.height + 'px';
      card.style.left = (bioRect.left - aboutRect.left) + 'px';
      card.style.top = restTop + 'px';

      current = target = Math.max(0, Math.min(1, (window.scrollY - startY) / travel));
      about.classList.toggle('portrait-motion-active', target > 0);
      render();
      about.classList.add('portrait-motion-ready');
    }

    var ro = new ResizeObserver(measure);
    ro.observe(heroLink);
    ro.observe(bioFigure);

    var lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (mobileCoarseMQ.matches && window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      measure();
    });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pageshow', measure);
    window.addEventListener('load', measure);
    window.addEventListener('portfolio:landing-images-changed', updateLandingScrollFrames);
    onMQChange(noReduceMQ, measure);

    about.querySelectorAll('.hero-portrait-link img, .bio-portrait img').forEach(function (img) {
      if (!img.complete) {
        img.addEventListener('load', measure, { once: true });
      }
    });

    measure();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure);
    }
  }

  /* --------------------------------------------------------------------------
     6. Floating Sticky Nav Pill: Wordmark 360 Spin, Theme Toggle, GSAP Dialog
     -------------------------------------------------------------------------- */
  var SUN_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sun" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>';

  var MOON_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-moon" aria-hidden="true">' +
    '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"></path></svg>';

  function initWordmarkSpin() {
    var wordmarkText = document.querySelector('.wordmark-text');
    var anchor = wordmarkText ? wordmarkText.closest('a') : null;
    if (!wordmarkText || !anchor) return;

    var timerId = 0, anim = null, rafId = 0, hovered = false;

    function sample(now) {
      if (!anim) return { angle: 0, speed: 0, finished: true };
      var elapsed = Math.max(0, now - anim.started);
      if (elapsed < anim.fastFor) {
        return { angle: anim.from + anim.speed * elapsed, speed: anim.speed, finished: false };
      }
      var p = Math.min(1, (elapsed - anim.fastFor) / anim.coastFor);
      var coastDist = (anim.speed * anim.coastFor) / 2;
      return {
        angle: anim.from + anim.speed * anim.fastFor + coastDist * (2 * p - p * p),
        speed: anim.speed * (1 - p),
        finished: p === 1,
      };
    }

    function stop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      anim = null;
      wordmarkText.style.removeProperty('transform');
      wordmarkText.style.removeProperty('will-change');
      wordmarkText.dataset.spinning = 'false';
    }

    function frame(now) {
      var st = sample(now);
      if (st.finished) {
        stop();
      } else {
        wordmarkText.style.transform = 'rotate(' + st.angle + 'deg)';
        rafId = requestAnimationFrame(frame);
      }
    }

    function start(nextAnim) {
      cancelAnimationFrame(rafId);
      anim = nextAnim;
      wordmarkText.style.willChange = 'transform';
      wordmarkText.dataset.spinning = 'true';
      rafId = requestAnimationFrame(frame);
    }

    function spinOnce() {
      if (reduceMQ.matches || document.hidden) return;
      var now = performance.now();
      var angle = sample(now).angle;
      var rem = 360 - (((angle % 360) + 360) % 360);
      if (rem < 180) rem += 360;
      start({
        from: angle,
        target: angle + rem,
        started: now,
        speed: 1.05,
        fastFor: 120,
        coastFor: (2 * (rem - 126)) / 1.05,
      });
    }

    function coastOut() {
      if (!anim) return;
      var now = performance.now();
      var st = sample(now);
      if (st.finished || st.speed <= 0) {
        stop();
      } else {
        start({
          from: st.angle,
          target: anim.target,
          started: now,
          speed: st.speed,
          fastFor: 0,
          coastFor: (2 * (anim.target - st.angle)) / st.speed,
        });
      }
    }

    function scheduleAutoSpin() {
      window.clearInterval(timerId);
      if (reduceMQ.matches || document.hidden) {
        hovered = false;
        stop();
        return;
      }
      if (!hovered && document.activeElement !== anchor) {
        timerId = window.setInterval(function () {
          if (!anim && !hovered) spinOnce();
        }, 3000);
      }
    }

    anchor.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || hovered) return;
      hovered = true;
      window.clearInterval(timerId);
      spinOnce();
    });
    anchor.addEventListener('pointerleave', function () {
      hovered = false;
      coastOut();
      scheduleAutoSpin();
    });
    anchor.addEventListener('focus', function () {
      window.clearInterval(timerId);
      if (!hovered && anchor.matches(':focus-visible')) spinOnce();
    });
    anchor.addEventListener('blur', function () {
      if (!hovered) coastOut();
      scheduleAutoSpin();
    });
    reduceMQ.addEventListener('change', scheduleAutoSpin);
    document.addEventListener('visibilitychange', scheduleAutoSpin);
    scheduleAutoSpin();
  }

  function initThemeToggle() {
    var btn = document.querySelector('.theme-toggle');
    if (!btn) return;

    function syncUI() {
      var dark = document.documentElement.dataset.theme === 'dark';
      btn.setAttribute('aria-pressed', String(dark));
      var spans = btn.querySelectorAll('.wave-icon-track > span');
      var iconMarkup = dark ? SUN_SVG : MOON_SVG;
      spans.forEach(function (sp) { sp.innerHTML = iconMarkup; });
    }

    btn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('portfolio-theme', next);
      } catch (e) {}
      window.dispatchEvent(new Event(THEME_EVENT));
      syncUI();
    });

    window.addEventListener(THEME_EVENT, syncUI);
    window.addEventListener('storage', syncUI);
    syncUI();
  }

  function initNavDialog() {
    var trigger = document.querySelector('.nav-menu-trigger');
    var dialog = document.getElementById('navigation-panel');
    if (!trigger || !dialog) return;

    var closeBtn = dialog.querySelector('.nav-panel-close');
    var panel = dialog.querySelector('.nav-panel');
    var activeAnims = [];
    var closeTimers = [];
    var state = 'closed';
    var prevOverflow = '';

    function unlockScroll() {
      document.body.style.overflow = prevOverflow;
    }

    function cancelActiveMotion() {
      activeAnims.forEach(function (a) {
        try { a.cancel(); } catch (e) {}
      });
      activeAnims = [];
      closeTimers.forEach(function (t) { clearTimeout(t); });
      closeTimers = [];
    }

    function resetDialogStyles() {
      dialog.style.removeProperty('transform');
      dialog.style.removeProperty('opacity');
      dialog.style.removeProperty('visibility');
      dialog.style.removeProperty('transform-origin');
      dialog.style.removeProperty('will-change');
      dialog.style.setProperty('--nav-backdrop-opacity', '1');
      dialog.querySelectorAll('.nav-menu-piece').forEach(function (el) {
        el.style.removeProperty('transform');
        el.style.removeProperty('opacity');
        el.style.removeProperty('visibility');
        el.style.removeProperty('will-change');
      });
    }

    function openDialog() {
      if (state !== 'closed') return;
      cancelActiveMotion();
      resetDialogStyles();
      state = 'open';
      dialog.dataset.motion = 'opening';
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      dialog.showModal();
      trigger.setAttribute('aria-expanded', 'true');
      if (panel) panel.scrollTop = 0;

      // Pure CSS/WAAPI entrance from the trigger button corner
      if (!reduceMQ.matches && typeof dialog.animate === 'function') {
        var trigRect = trigger.getBoundingClientRect();
        var dlgRect = dialog.getBoundingClientRect();
        var sx = Math.max(0.08, trigRect.width / Math.max(1, dlgRect.width));
        var sy = Math.max(0.05, trigRect.height / Math.max(1, dlgRect.height));
        var dx = trigRect.right - dlgRect.right;
        var dy = trigRect.top - dlgRect.top;

        dialog.style.transformOrigin = 'top right';
        dialog.style.setProperty('--nav-backdrop-opacity', '0');
        var anim = dialog.animate(
          [
            {
              transform: 'translate3d(' + dx + 'px, ' + dy + 'px, 0) scale(' + sx + ', ' + sy + ')',
              opacity: 0,
            },
            {
              transform: 'translate3d(0, 0, 0) scale(1, 1)',
              opacity: 1,
            },
          ],
          {
            duration: 420,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        );
        activeAnims.push(anim);
        requestAnimationFrame(function () {
          dialog.style.setProperty('--nav-backdrop-opacity', '1');
        });
        anim.onfinish = function () {
          dialog.dataset.motion = 'open';
          resetDialogStyles();
          try { anim.cancel(); } catch (e) {}
        };
      } else {
        dialog.dataset.motion = 'open';
      }
    }

    function closeDialog(afterClose) {
      if (!dialog.open || state === 'closing') return;
      cancelActiveMotion();
      state = 'closing';
      dialog.dataset.motion = 'closing';

      var finish = function () {
        cancelActiveMotion();
        resetDialogStyles();
        if (dialog.open) dialog.close();
        if (typeof afterClose === 'function') afterClose();
      };

      if (reduceMQ.matches || typeof dialog.animate !== 'function') {
        finish();
        return;
      }

      var pieces = Array.from(dialog.querySelectorAll('.nav-menu-piece'));
      var dlgRect = dialog.getBoundingClientRect();
      var trigRect = trigger.getBoundingClientRect();

      // Gravity-fall scatter for each menu character piece
      var maxPieceEnd = 220;
      pieces.forEach(function (el, idx) {
        var fallY = dlgRect.bottom - el.getBoundingClientRect().top + 80;
        var driftX = ((29 * idx) % 83) - 41;
        var rot = ((37 * idx) % 97) - 48;
        var staggerMs = ((idx * 53) % 180);
        var delayMs = 140 + staggerMs;
        var durMs = 640;
        if (delayMs + durMs > maxPieceEnd) maxPieceEnd = delayMs + durMs;

        el.style.willChange = 'transform, opacity';
        var pAnim = el.animate(
          [
            { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1, offset: 0 },
            { transform: 'translate3d(' + (driftX * 0.7) + 'px, ' + (fallY * 0.65) + 'px, 0) rotate(' + (rot * 0.7) + 'deg)', opacity: 1, offset: 0.72 },
            { transform: 'translate3d(' + driftX + 'px, ' + fallY + 'px, 0) rotate(' + rot + 'deg)', opacity: 0, offset: 1 },
          ],
          {
            delay: delayMs,
            duration: durMs,
            easing: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
            fill: 'forwards',
          }
        );
        activeAnims.push(pAnim);
      });

      // Collapse dialog smoothly back toward trigger corner
      var collapseDelay = Math.max(520, maxPieceEnd - 120);
      var tCollapse = window.setTimeout(function () {
        var sx = trigRect ? Math.max(0.06, trigRect.width / Math.max(1, dlgRect.width)) : 0.06;
        var sy = trigRect ? Math.max(0.04, trigRect.height / Math.max(1, dlgRect.height)) : 0.04;
        var dx = trigRect ? trigRect.right - dlgRect.right : 0;
        var dy = trigRect ? trigRect.top - dlgRect.top : -16;

        dialog.style.transformOrigin = 'top right';
        dialog.style.setProperty('--nav-backdrop-opacity', '0');

        var dAnim = dialog.animate(
          [
            { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 },
            { transform: 'translate3d(' + dx + 'px, ' + dy + 'px, 0) scale(' + sx + ', ' + sy + ')', opacity: 0 },
          ],
          {
            duration: 420,
            easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
            fill: 'forwards',
          }
        );
        activeAnims.push(dAnim);
        dAnim.onfinish = finish;
      }, collapseDelay);
      closeTimers.push(tCollapse);

      // Guaranteed fallback timer so dialog always closes
      var tGuard = window.setTimeout(finish, collapseDelay + 560);
      closeTimers.push(tGuard);
    }

    trigger.addEventListener('click', openDialog);
    if (closeBtn) closeBtn.addEventListener('click', function () { closeDialog(); });

    dialog.addEventListener('cancel', function (e) {
      e.preventDefault();
      closeDialog();
    });

    dialog.addEventListener('close', function () {
      cancelActiveMotion();
      resetDialogStyles();
      state = 'closed';
      delete dialog.dataset.motion;
      trigger.setAttribute('aria-expanded', 'false');
      unlockScroll();
      trigger.focus({ preventScroll: true });
    });

    dialog.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var focusables = dialog.querySelectorAll('a[href], button:not([disabled])');
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    dialog.addEventListener('click', function (e) {
      var rect = dialog.getBoundingClientRect();
      if (
        e.target === dialog &&
        (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      ) {
        closeDialog();
        return;
      }
      var link = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!link || link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var href = link.href;
      closeDialog(function () {
        if (!navigateHash(href, false)) {
          window.location.assign(href);
        }
      });
    });

    // Track active section for aria-current="location"
    var sectionIds = ['about', 'skills', 'projects', 'experience', 'contact'];
    var sectionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var activeId = entry.target.id;
          dialog.querySelectorAll('.nav-panel-links a[href*="#"]').forEach(function (a) {
            var hash = (a.getAttribute('href') || '').split('#')[1];
            if (hash === activeId) {
              a.setAttribute('aria-current', 'location');
            } else {
              a.removeAttribute('aria-current');
            }
          });
        });
      },
      { rootMargin: '-15% 0px -65% 0px', threshold: 0 }
    );
    sectionIds.forEach(function (id) {
      var sec = document.getElementById(id);
      if (sec) sectionObserver.observe(sec);
    });
  }

  /* --------------------------------------------------------------------------
     7. Section Scroll Reveals & Native Scroll-Flow Progress (Pure CSS + JS)
     -------------------------------------------------------------------------- */
  function initSectionReveals() {
    var root = document.querySelector('.portfolio') || document.querySelector('.freelance-page');
    if (!root) return;

    var targets = Array.from(
      root.querySelectorAll(
        '.bio-introduction, .bio-description, #skills, #projects, #experience, #contact, .footer-top, ' +
          '.freelance-work, .freelance-services, .freelance-demos, .freelance-questions, .freelance-cta'
      )
    );
    var done = new WeakSet();
    var io = null;

    function revealEl(el, instant) {
      if (done.has(el)) return;
      done.add(el);
      if (io) io.unobserve(el);
      if (instant || reduceMQ.matches || el.contains(document.activeElement)) {
        el.dataset.animReveal = 'done';
        el.dataset.textReveal = 'done';
        return;
      }
      el.dataset.animReveal = 'visible';
      el.dataset.textReveal = 'playing';
      window.setTimeout(function () {
        if (el.dataset.animReveal === 'visible') {
          el.dataset.animReveal = 'done';
          el.dataset.textReveal = 'done';
        }
      }, 950);
    }

    function revealVisibleTargets(instant) {
      var vh = window.innerHeight || document.documentElement.clientHeight || 800;
      targets.forEach(function (el) {
        if (done.has(el)) return;
        var rect = el.getBoundingClientRect();
        if (rect.top < vh + 64 && rect.bottom > -64) {
          revealEl(el, instant);
        }
      });
    }

    function setup() {
      if (io) io.disconnect();
      root.dataset.textMotion = reduceMQ.matches ? 'static' : 'section-fade';

      if (reduceMQ.matches) {
        targets.forEach(function (el) {
          done.add(el);
          el.dataset.animReveal = 'done';
          el.dataset.textReveal = 'done';
        });
        return;
      }

      if ('IntersectionObserver' in window) {
        io = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              revealEl(entry.target, false);
            });
          },
          { threshold: 0.01, rootMargin: '0px 0px 64px 0px' }
        );
      }

      var vh = window.innerHeight || document.documentElement.clientHeight || 800;
      targets.forEach(function (el) {
        if (done.has(el)) return;
        if (el.getBoundingClientRect().top < vh) {
          revealEl(el, true);
          return;
        }
        el.dataset.animReveal = 'hidden';
        if (io) io.observe(el);
      });
    }

    root.addEventListener('focusin', function (e) {
      targets.forEach(function (el) {
        if (e.target instanceof Node && el.contains(e.target)) {
          revealEl(el, true);
        }
      });
    });

    onMQChange(reduceMQ, setup);
    setup();

    // Native scroll-flow progress tracker for [data-sc-act="flow"] sections
    var flowActs = Array.from(root.querySelectorAll('[data-sc-act="flow"]'));
    var scrollTicking = false;

    function updateScrollFlow() {
      scrollTicking = false;
      var vh = window.innerHeight || document.documentElement.clientHeight || 800;
      for (var i = 0; i < flowActs.length; i++) {
        var el = flowActs[i];
        var rect = el.getBoundingClientRect();
        var total = Math.max(1, rect.height + vh);
        var p = Math.max(0, Math.min(1, (vh - rect.top) / total));
        el.style.setProperty('--sc-p', p.toFixed(4));
      }
      revealVisibleTargets(false);
    }

    function scheduleScrollFlow() {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(updateScrollFlow);
      }
    }

    document.documentElement.classList.add('sc-ready');
    window.addEventListener('scroll', scheduleScrollFlow, { passive: true });
    window.addEventListener('resize', scheduleScrollFlow, { passive: true });
    window.addEventListener('load', function () {
      revealVisibleTargets(false);
      updateScrollFlow();
    });
    window.addEventListener('pageshow', function () {
      revealVisibleTargets(true);
      updateScrollFlow();
    });
    updateScrollFlow();
  }

  /* --------------------------------------------------------------------------
     8. Interactive 3D Project Folders + Study Drawer + SmartOps Route Switcher
     -------------------------------------------------------------------------- */
  function initProjects() {
    var section = document.getElementById('projects');
    if (!section) return;

    var grid = section.querySelector('.project-folder-grid');
    var panel = document.getElementById('project-details-panel');
    var toolbarTitle = panel ? panel.querySelector('.project-panel-toolbar > span') : null;
    var closeBtn = panel ? panel.querySelector('.project-panel-toolbar button') : null;

    var selectedId = null;

    function getFolders() {
      return Array.from(section.querySelectorAll('.project-folder'));
    }

    function getStudies() {
      return panel ? Array.from(panel.querySelectorAll('.project-study')) : [];
    }

    function tagBuiltInStudies() {
      if (!panel) return;
      var legacy = {
        'jaks-case-study': panel.querySelector('.jaks-case-study'),
        smartops: panel.querySelector('.smartops-act'),
        resumelens: panel.querySelector('.study-resumelens'),
        cris: panel.querySelector('.study-cris'),
      };
      Object.keys(legacy).forEach(function (id) {
        if (legacy[id] && !legacy[id].dataset.studyId) {
          legacy[id].dataset.studyId = id;
        }
      });
    }

    function findStudy(id) {
      if (!panel || !id) return null;
      tagBuiltInStudies();
      var studies = getStudies();
      for (var i = 0; i < studies.length; i++) {
        if (studies[i].dataset.studyId === id) return studies[i];
      }
      return null;
    }

    function openFolder(id) {
      if (!panel || !id) return;
      var activeStudy = findStudy(id);
      if (!activeStudy) return;

      var same = selectedId === id;
      selectedId = id;

      getFolders().forEach(function (btn) {
        btn.setAttribute('aria-expanded', String(btn.dataset.folderId === id));
      });

      getStudies().forEach(function (art) {
        art.hidden = art !== activeStudy;
      });

      if (toolbarTitle) {
        toolbarTitle.textContent = id === 'jaks-case-study' ? 'Professional case study' : 'Project details';
      }

      panel.setAttribute('aria-labelledby', id + '-title');
      panel.hidden = false;

      activeStudy.querySelectorAll('details').forEach(function (d) { d.open = true; });
      if (!same && !reduceMQ.matches) {
        activeStudy.classList.remove('is-entering');
        void activeStudy.offsetWidth;
        activeStudy.classList.add('is-entering');
        activeStudy.addEventListener(
          'animationend',
          function () { activeStudy.classList.remove('is-entering'); },
          { once: true }
        );
      }

      panel.focus({ preventScroll: true });
      panel.scrollIntoView({
        behavior: reduceMQ.matches ? 'instant' : 'smooth',
        block: 'start',
      });
    }

    function closePanel(skipFocus) {
      if (!panel) return;
      var returnBtn =
        selectedId
          ? getFolders().find(function (b) { return b.dataset.folderId === selectedId; }) || null
          : null;
      selectedId = null;
      panel.hidden = true;
      panel.removeAttribute('aria-labelledby');
      getFolders().forEach(function (btn) { btn.setAttribute('aria-expanded', 'false'); });
      getStudies().forEach(function (art) { art.hidden = true; });
      if (!skipFocus && returnBtn) returnBtn.focus();
    }

    if (grid) {
      var activeLeanFolder = null;

      grid.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || reduceMQ.matches) return;
        var btn = e.target instanceof Element ? e.target.closest('.project-folder') : null;
        if (activeLeanFolder && activeLeanFolder !== btn) {
          activeLeanFolder.style.setProperty('--folder-lean', '0deg');
        }
        activeLeanFolder = btn;
        if (!btn) return;
        var rect = btn.getBoundingClientRect();
        var lean = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 10;
        btn.style.setProperty('--folder-lean', lean.toFixed(2) + 'deg');
      });

      grid.addEventListener('pointerleave', function () {
        if (activeLeanFolder) {
          activeLeanFolder.style.setProperty('--folder-lean', '0deg');
          activeLeanFolder = null;
        }
      });

      grid.addEventListener('click', function (e) {
        var btn = e.target instanceof Element ? e.target.closest('.project-folder') : null;
        if (!btn || !btn.dataset.folderId) return;
        openFolder(btn.dataset.folderId);
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', function () { closePanel(false); });
    }

    tagBuiltInStudies();

    // Allow dynamic project updates from site-assets.js without breaking open state or animations
    window.__PORTFOLIO_REFRESH_PROJECTS__ = function () {
      tagBuiltInStudies();
      if (selectedId && !findStudy(selectedId)) {
        closePanel(true);
      } else if (selectedId) {
        var stillFolder = getFolders().some(function (b) { return b.dataset.folderId === selectedId; });
        if (!stillFolder) closePanel(true);
      }
    };

    // SmartOps Architecture Route Switcher (CSV vs PDF)
    var exhibit = section.querySelector('.architecture-exhibit');
    if (exhibit) {
      var buttons = Array.from(exhibit.querySelectorAll('.route-switch button'));
      var inputBox = exhibit.querySelector('.diagram-input');
      var engineNodes = Array.from(exhibit.querySelectorAll('.engine-node'));
      var explanation = exhibit.querySelector('.route-explanation p');

      var csvIcon =
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-spreadsheet" aria-hidden="true">' +
        '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M8 13h2"></path><path d="M14 13h2"></path><path d="M8 17h2"></path><path d="M14 17h2"></path></svg>';
      var pdfIcon =
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text" aria-hidden="true">' +
        '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg>';

      function setRoute(route) {
        exhibit.dataset.route = route;
        if (buttons[0]) buttons[0].setAttribute('aria-pressed', String(route === 'csv'));
        if (buttons[1]) buttons[1].setAttribute('aria-pressed', String(route === 'pdf'));
        if (inputBox) {
          inputBox.innerHTML =
            (route === 'csv' ? csvIcon : pdfIcon) +
            '<span>' + (route === 'csv' ? 'Structured data' : 'Unstructured document') + '</span>';
        }
        if (engineNodes[0]) engineNodes[0].classList.toggle('engine-active', route === 'csv');
        if (engineNodes[1]) engineNodes[1].classList.toggle('engine-active', route === 'pdf');
        if (explanation) {
          explanation.textContent =
            route === 'csv'
              ? 'Calculations execute locally through Python for reliable numerical computation.'
              : 'PDF text is embedded and searched through Qdrant for context-aware answers.';
        }
      }

      if (buttons[0]) buttons[0].addEventListener('click', function () { setRoute('csv'); });
      if (buttons[1]) buttons[1].addEventListener('click', function () { setRoute('pdf'); });
    }
  }

  /* --------------------------------------------------------------------------
     9. Experience Section Winding SVG Roadmap Draw Animation
     -------------------------------------------------------------------------- */
  function initExperienceRoad() {
    var roadmap = document.querySelector('.journey-roadmap');
    if (!roadmap) return;
    var svg = roadmap.querySelector('.journey-road');
    var basePath = svg ? svg.querySelector('.journey-road-base') : null;
    var inkPath = svg ? svg.querySelector('.journey-road-ink') : null;
    if (!svg || !basePath || !inkPath) return;

    function updateRoad() {
      var box = roadmap.getBoundingClientRect();
      var points = Array.from(roadmap.querySelectorAll('.journey-stop-marker')).map(function (marker) {
        var r = marker.getBoundingClientRect();
        return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
      });
      if (points.length < 2) return;

      var vertical = window.matchMedia('(max-width: 1000px)').matches;
      var d = 'M ' + points[0].x + ' ' + points[0].y;
      for (var i = 1; i < points.length; i++) {
        var prev = points[i - 1];
        var curr = points[i];
        if (vertical) {
          var midY = (prev.y + curr.y) / 2;
          d += ' C ' + (prev.x + 28) + ' ' + midY + ', ' + (curr.x - 20) + ' ' + midY + ', ' + curr.x + ' ' + curr.y;
        } else {
          var midX = (prev.x + curr.x) / 2;
          d += ' C ' + midX + ' ' + prev.y + ', ' + midX + ' ' + curr.y + ', ' + curr.x + ' ' + curr.y;
        }
      }
      svg.setAttribute('viewBox', '0 0 ' + Math.max(1, box.width) + ' ' + Math.max(1, box.height));
      basePath.setAttribute('d', d);
      inkPath.setAttribute('d', d);
    }

    var ro = new ResizeObserver(updateRoad);
    ro.observe(roadmap);
    roadmap.querySelectorAll('.journey-stop').forEach(function (stop) { ro.observe(stop); });

    new IntersectionObserver(
      function (entries) {
        roadmap.dataset.drawn = String(entries[0].isIntersecting);
      },
      { threshold: 0.2 }
    ).observe(roadmap);

    updateRoad();
    window.addEventListener('load', updateRoad);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateRoad);
    }
  }

  /* --------------------------------------------------------------------------
     10. Contact Form Draft Builder + Copy Email Button
     -------------------------------------------------------------------------- */
  function initContact() {
    var section = document.getElementById('contact');
    if (!section) return;

    var emailLink = section.querySelector('.email-link');
    var email = emailLink ? emailLink.getAttribute('href').replace(/^mailto:/i, '') : 'meinkxun@gmail.com';
    var copyBtn = section.querySelector('.copy-email');
    var copyStatus = section.querySelector('.copy-status');

    var copyIcon =
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-copy" aria-hidden="true">' +
      '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>';
    var checkIcon =
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check" aria-hidden="true">' +
      '<path d="M20 6 9 17l-5-5"></path></svg>';

    if (copyBtn) {
      var resetTimer = 0;
      copyBtn.addEventListener('click', function () {
        var setCopyState = function (st) {
          var iconMarkup = st === 'copied' ? checkIcon : copyIcon;
          copyBtn.querySelectorAll('.wave-icon-track > span').forEach(function (sp) { sp.innerHTML = iconMarkup; });
          copyBtn.setAttribute('aria-label', st === 'copied' ? 'Email copied' : 'Copy email address');
          if (copyStatus) {
            copyStatus.textContent = st === 'copied' ? 'Email copied' : st === 'failed' ? 'Please use the email link' : '';
          }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(email).then(
            function () { setCopyState('copied'); },
            function () { setCopyState('failed'); }
          );
        } else {
          setCopyState('failed');
        }
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () { setCopyState('idle'); }, 3000);
      });
    }

    var form = section.querySelector('.contact-form');
    if (form) {
      var draftEl = null;
      function clearDraft() {
        if (draftEl) {
          draftEl.remove();
          draftEl = null;
        }
      }
      form.addEventListener('input', clearDraft);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!form.reportValidity()) return;
        var fd = new FormData(form);
        var body = 'Name: ' + fd.get('name') + '\nEmail: ' + fd.get('email') + '\n\n' + fd.get('project');
        var mailtoUrl =
          'mailto:' + email + '?subject=' + encodeURIComponent('Portfolio inquiry') + '&body=' + encodeURIComponent(body);
        clearDraft();
        draftEl = document.createElement('div');
        draftEl.className = 'draft-ready';
        draftEl.setAttribute('role', 'status');
        draftEl.innerHTML =
          '<p>Your draft is ready.</p>' +
          '<a class="draft-link wave-target" href="' + mailtoUrl.replace(/"/g, '&quot;') + '">' +
          '<span class="wave-text"><span class="sr-only">Open in email app</span><span class="wave-words" aria-hidden="true">' +
          '<span class="wave-window"><span class="wave-glyph" data-char="Open">Open</span></span> ' +
          '<span class="wave-window"><span class="wave-glyph" data-char="in">in</span></span> ' +
          '<span class="wave-window"><span class="wave-glyph" data-char="email">email</span></span> ' +
          '<span class="wave-window"><span class="wave-glyph" data-char="app">app</span></span>' +
          '</span></span>' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-right" aria-hidden="true"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg>' +
          '</a>';
        form.appendChild(draftEl);
      });
    }
  }

  /* --------------------------------------------------------------------------
     11. Footer Bengaluru Church Street 2-Layer Interactive Crowd Scene
         - Automatically uses /footer/bengaluru/crowd-01..07.webp if present,
           or generates a crisp editorial 105-character illustrated pedestrian
           sprite atlas on offscreen canvases (zero broken assets).
     -------------------------------------------------------------------------- */
  function buildEditorialCrowdSheets() {
    var sheets = [];
    var cellW = 160, cellH = 200;
    var cols = 5, rows = 3;

    function rand(seed) {
      var v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    }

    var coatColors = [
      '#1e1e1c', '#2d2d2a', '#3c3b37', '#4a4944', '#262930', '#33312e',
      '#55534c', '#1c2026', '#403b35', '#2c312e', '#635f57', '#211f1d',
      '#7a756b', '#383633', '#242422', '#4c453d', '#31363b', '#5d5952',
    ];
    var pantColors = ['#181817', '#262624', '#333330', '#1d2024', '#2b2926', '#3d3b36'];
    var skinTones = ['#d8b08c', '#c69772', '#a87654', '#8d5f40', '#e0be9d', '#b88662'];
    var accentColors = ['#e5b93b', '#c85a3a', '#486b7a', '#5a785c', '#9c6848', '#d4a644', '#6d5c78'];

    for (var sIdx = 0; sIdx < 7; sIdx++) {
      var c = document.createElement('canvas');
      c.width = cols * cellW;
      c.height = rows * cellH;
      var ctx = c.getContext('2d');
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      for (var slot = 0; slot < 15; slot++) {
        var id = sIdx * 15 + slot;
        var gx = (slot % cols) * cellW;
        var gy = Math.floor(slot / cols) * cellH;

        var r1 = rand(id + 1);
        var r2 = rand(id + 17);
        var r3 = rand(id + 33);
        var r4 = rand(id + 51);
        var r5 = rand(id + 79);
        var r6 = rand(id + 103);

        var isChild = r1 < 0.12;
        var isElder = !isChild && r1 > 0.88;
        var isSareeOrKurta = !isChild && r2 > 0.62;
        var hasBag = r3 > 0.48;
        var hasPhoneOrCup = r4 > 0.52;
        var hasHeadphones = !isElder && r5 > 0.72;
        var hasAccent = r6 > 0.78;

        var topCol = hasAccent
          ? accentColors[Math.floor(rand(id + 121) * accentColors.length)]
          : coatColors[Math.floor(rand(id + 131) * coatColors.length)];
        var botCol = pantColors[Math.floor(rand(id + 141) * pantColors.length)];
        var skin = skinTones[Math.floor(rand(id + 151) * skinTones.length)];

        ctx.save();
        ctx.translate(gx + cellW / 2, gy + cellH - 8);
        var scale = isChild ? 0.74 : 0.92 + r2 * 0.1;
        ctx.scale(scale, scale);

        var stride = (r4 - 0.5) * 18;
        var stroke = '#141414';

        // Ground shadow
        ctx.fillStyle = 'rgba(20,20,20,0.08)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 24, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Legs
        ctx.strokeStyle = botCol;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(-7, -72);
        ctx.lineTo(-10 - stride * 0.6, -10);
        ctx.moveTo(7, -72);
        ctx.lineTo(10 + stride * 0.6, -10);
        ctx.stroke();

        // Shoes
        ctx.fillStyle = r5 > 0.84 ? '#e8c443' : '#161614';
        ctx.beginPath();
        ctx.ellipse(-10 - stride * 0.6 + 3, -6, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.ellipse(10 + stride * 0.6 + 3, -6, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Optional saree / kurta drape
        if (isSareeOrKurta) {
          ctx.fillStyle = topCol;
          ctx.beginPath();
          ctx.moveTo(-20, -126);
          ctx.lineTo(20, -126);
          ctx.lineTo(24, -44);
          ctx.lineTo(-24, -44);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Saree sash / dupatta line
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-16, -124);
          ctx.lineTo(18, -76);
          ctx.stroke();
        } else {
          // Jacket / hoodie / shirt torso
          ctx.fillStyle = topCol;
          ctx.beginPath();
          ctx.roundRect(-21, -128, 42, 62, 12);
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        // Backpack / tote bag
        if (hasBag) {
          ctx.fillStyle = r6 > 0.5 ? '#262421' : '#8a6d4b';
          ctx.beginPath();
          ctx.roundRect(-29, -118, 12, 34, 5);
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Arms
        ctx.strokeStyle = topCol;
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(-19, -118);
        ctx.lineTo(-24 + stride * 0.4, -76);
        ctx.moveTo(19, -118);
        if (hasPhoneOrCup) {
          ctx.lineTo(25, -94);
          ctx.lineTo(16, -88);
        } else {
          ctx.lineTo(24 - stride * 0.4, -76);
        }
        ctx.stroke();

        // Hands
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.arc(-24 + stride * 0.4, -74, 4.2, 0, Math.PI * 2);
        if (hasPhoneOrCup) {
          ctx.arc(16, -88, 4.2, 0, Math.PI * 2);
        } else {
          ctx.arc(24 - stride * 0.4, -74, 4.2, 0, Math.PI * 2);
        }
        ctx.fill();

        // Phone or coffee cup
        if (hasPhoneOrCup) {
          ctx.fillStyle = r3 > 0.5 ? '#1c1c1e' : '#e6dfd1';
          ctx.fillRect(14, -97, 7, 11);
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(14, -97, 7, 11);
        }

        // Walking stick for elders
        if (isElder) {
          ctx.strokeStyle = '#5c4631';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(26, -74);
          ctx.lineTo(30, -4);
          ctx.stroke();
        }

        // Neck + Head
        ctx.fillStyle = skin;
        ctx.fillRect(-5, -137, 10, 11);
        ctx.beginPath();
        ctx.arc(0, -148, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Hair (varied styles)
        ctx.fillStyle = isElder ? '#cfcdc8' : '#181715';
        ctx.beginPath();
        ctx.arc(0, -151, 15.5, Math.PI * 1.02, Math.PI * 1.98);
        if (r2 > 0.55) {
          ctx.lineTo(17, -138);
          ctx.lineTo(12, -138);
        }
        ctx.closePath();
        ctx.fill();

        // Glasses / Headphones
        if (hasHeadphones) {
          ctx.strokeStyle = '#222';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, -149, 17, Math.PI * 1.05, Math.PI * 1.95);
          ctx.stroke();
          ctx.fillStyle = '#222';
          ctx.fillRect(-19, -152, 4, 10);
          ctx.fillRect(15, -152, 4, 10);
        } else if (r4 > 0.75) {
          ctx.strokeStyle = '#181818';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-9, -151, 7, 5);
          ctx.strokeRect(2, -151, 7, 5);
          ctx.beginPath();
          ctx.moveTo(-2, -149);
          ctx.lineTo(2, -149);
          ctx.stroke();
        }

        // Minimal editorial facial dots
        ctx.fillStyle = '#141414';
        ctx.beginPath();
        ctx.arc(-5, -148, 1.3, 0, Math.PI * 2);
        ctx.arc(5, -148, 1.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
      sheets.push(c);
    }
    return sheets;
  }

  function initFooterCrowd() {
    var backToTop = document.querySelector('.footer-finale-heading > a');
    if (backToTop) {
      backToTop.addEventListener('click', function (e) {
        e.preventDefault();
        window.dispatchEvent(new Event(HERO_RETURN_EVENT));
        window.scrollTo({ top: 0, behavior: reduceMQ.matches ? 'instant' : 'smooth' });
      });
    }

    var scene = document.querySelector('.footer-crowd-scene');
    if (!scene) return;
    var backCanvas = scene.querySelector('.footer-crowd-back');
    var frontCanvas = scene.querySelector('.footer-crowd-front');
    var portrait = scene.querySelector('.footer-crowd-portrait');
    if (!backCanvas || !frontCanvas || !portrait) return;

    var canvases = [backCanvas, frontCanvas];
    var ctxs = canvases.map(function (c) { return c.getContext('2d'); });
    if (!ctxs[0] || !ctxs[1]) return;

    var paused = false, reduced = reduceMQ.matches, ready = false, inView = false;
    var width = 0, height = 0, dpr = 1, clock = 0, lastTs = 0, rafId = 0;
    var maxW = 0, spanX = 0, cast = [], sheets = [];

    function hash(n) {
      var v = Math.sin(127.1 * n + 311.7) * 43758.5453;
      return v - Math.floor(v);
    }

    var scales = Array.from({ length: 105 }, function (_, i) {
      return hash(i + 1) < 0.12 ? 0.78 : 1;
    });

    function syncButtonState() {
      scene.disabled = reduced;
      scene.setAttribute('aria-pressed', String(paused || reduced));
      var nameEl = scene.querySelector('.footer-crowd-name');
      var labelName = nameEl ? nameEl.textContent.trim() : 'PRASHANT.';
      scene.setAttribute(
        'aria-label',
        paused ? labelName + ' Resume crowd animation' : labelName + ' Pause crowd animation'
      );
    }

    function drawFrame() {
      ctxs.forEach(function (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
      });
      cast.forEach(function (p) {
        var t = p.phase + (clock * p.speed) / 10;
        var loop = Math.floor(t);
        var frac = t - loop;
        var cell = (p.cell + 37 * loop) % 105;
        var sheet = sheets[Math.floor(cell / 15)];
        if (!sheet) return;
        var sw = (sheet.naturalWidth || sheet.width) / 5;
        var sh = (sheet.naturalHeight || sheet.height) / 3;
        var slot = cell % 15;
        var x = (p.direction === 1 ? frac : 1 - frac) * spanX - maxW;
        var bob = (1 - Math.cos((clock * p.speed + 10 * p.phase) * Math.PI * 4)) * 5;
        var sc = scales[cell] || 1;
        var ctx = ctxs[p.layer];
        ctx.save();
        ctx.translate(x, p.baseline + p.h * (1 - sc) - bob);
        ctx.scale(p.direction, 1);
        ctx.drawImage(sheet, (slot % 5) * sw, Math.floor(slot / 5) * sh, sw, sh, (-p.w * sc) / 2, 0, p.w * sc, p.h * sc);
        ctx.restore();
      });
    }

    function tick(now) {
      if (lastTs) clock += Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      drawFrame();
      rafId = requestAnimationFrame(tick);
    }

    function syncAnim() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
      if (!ready) return;
      drawFrame();
      if (inView && !document.hidden && !paused && !reduced) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function layout() {
      if (!ready) return;
      var cw = scene.clientWidth;
      var ch = scene.clientHeight;
      if (!cw || !ch) return;
      if (cw === width && ch === height) return;
      width = cw;
      height = ch;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var portraitH = portrait.getBoundingClientRect().height || Math.min(365, ch - 24);
      canvases.forEach(function (c) {
        c.width = Math.round(width * dpr);
        c.height = Math.round(height * dpr);
      });
      var wide = width >= 600;
      var s = Math.min(1, portraitH / 310);
      var ratio = width / (1440 * Math.max(s, 0.25));
      var counts = wide ? [25, 16] : [Math.max(9, Math.round(25 * ratio)), Math.max(6, Math.round(16 * ratio))];
      var total = counts[0] + counts[1];

      cast = Array.from({ length: total }, function (_, i) {
        var row = i < counts[0] ? 0 : 1;
        var idx = i - (row === 0 ? 0 : counts[0]);
        var count = counts[row];
        var h = (row === 1 ? 250 + 30 * hash(i + 8) : 170 + 35 * hash(i + 8)) * s;
        var baseline = row === 0 ? height - portraitH - 12 + 24 * hash(i + 4) : height - h + 30 * s + 15 * hash(i + 4);
        var cell = (37 * Math.floor((105 * i) / total)) % 105;
        var speed = (row === 0 ? 0.7 : 1.05) * (0.88 + 0.24 * hash(i + 97));
        return {
          cell: cell,
          layer: row > 0 || idx % 3 === 0 ? 1 : 0,
          h: h,
          w: 0.8 * h,
          baseline: baseline,
          speed: speed,
          phase: (idx + 0.85 * hash(i + 41)) / count,
          direction: row === 1 ? -1 : 1,
        };
      }).sort(function (a, b) { return a.baseline - b.baseline; });

      maxW = Math.max.apply(null, cast.map(function (p) { return p.w; }));
      spanX = width + 2 * maxW;
      syncAnim();
    }

    scene.addEventListener('click', function () {
      if (reduced) return;
      paused = !paused;
      syncButtonState();
      syncAnim();
    });

    reduceMQ.addEventListener('change', function () {
      reduced = reduceMQ.matches;
      syncButtonState();
      syncAnim();
    });

    new IntersectionObserver(
      function (entries) {
        inView = entries[0].isIntersecting;
        syncAnim();
      },
      { rootMargin: '80px' }
    ).observe(scene);

    new ResizeObserver(layout).observe(scene);
    document.addEventListener('visibilitychange', syncAnim);
    syncButtonState();

    // Try real /footer/bengaluru/crowd-01..07.webp first; fallback seamlessly to procedural editorial sprites
    var probe = new Image();
    probe.onload = function () {
      var imgs = Array.from({ length: 7 }, function (_, idx) {
        var img = new Image();
        img.src = '/footer/bengaluru/crowd-' + String(idx + 1).padStart(2, '0') + '.webp';
        return img;
      });
      Promise.all(imgs.map(function (img) { return img.decode ? img.decode() : Promise.resolve(); }))
        .then(function () {
          sheets = imgs;
          ready = true;
          scene.dataset.ready = 'true';
          layout();
        })
        .catch(function () {
          sheets = buildEditorialCrowdSheets();
          ready = true;
          scene.dataset.ready = 'true';
          layout();
        });
    };
    probe.onerror = function () {
      sheets = buildEditorialCrowdSheets();
      ready = true;
      scene.dataset.ready = 'true';
      layout();
    };
    probe.src = '/footer/bengaluru/crowd-01.webp';
  }

  /* --------------------------------------------------------------------------
     12. Freelance Page 3D Flip Deck Carousel (.td-root)
     -------------------------------------------------------------------------- */
  function initDemoDeck() {
    var root = document.querySelector('.td-root');
    if (!root) return;
    var scene = root.querySelector('.td-scene');
    var cardEls = Array.from(root.querySelectorAll('.td-card'));
    var imgEls = cardEls.map(function (c) { return c.querySelector('img'); });
    var captionEl = document.querySelector('.deck-caption');
    var catBtns = Array.from(document.querySelectorAll('.demo-categories button'));
    if (!scene || !cardEls.length) return;

    var cards = [
      { id: 'dealership', title: 'Car dealership', description: 'Put your inventory in the spotlight.', src: '/assets/demos/dealership.svg' },
      { id: 'gym', title: 'Gym & fitness', description: 'Turn first visits into new members.', src: '/assets/demos/gym.svg' },
      { id: 'clothing', title: 'Clothing & ecommerce', description: 'A storefront with your own sense of style.', src: '/assets/demos/clothing.svg' },
      { id: 'restaurant', title: 'Restaurant', description: 'A website with the flavour of your kitchen.', src: '/assets/demos/restaurant.svg' },
      { id: 'cafe', title: 'Cafe', description: 'A little taste of your favourite corner.', src: '/assets/demos/cafe.svg' },
    ];
    var h = cards.length;
    var m = cardEls.length;
    var mod = function (n, d) { return ((n % d) + d) % d; };
    var clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };

    var cur = 0, target = 0, cardH = 200, zStep = 48, rafId = 0, lastTs = 0;
    var drag = null, didDrag = false, snapTimer = 0;

    function updateCaption(activeIdx) {
      var item = cards[activeIdx];
      if (!item) return;
      if (captionEl) {
        var idxSpan = captionEl.querySelector('.deck-index');
        var h3 = captionEl.querySelector('h3');
        var p = captionEl.querySelector('p');
        if (idxSpan) idxSpan.textContent = String(activeIdx + 1).padStart(2, '0') + ' / ' + String(h).padStart(2, '0');
        if (h3) h3.textContent = item.title;
        if (p) p.textContent = item.description;
      }
      catBtns.forEach(function (b, i) {
        b.setAttribute('aria-pressed', String(i === activeIdx));
      });
    }

    function render() {
      var base = Math.floor(cur) - 2;
      cardEls.forEach(function (el, idx) {
        var img = imgEls[idx];
        var slot = base + mod(idx - base, m);
        var item = cards[mod(slot, h)];
        if (img && img.dataset.card !== item.id) {
          img.src = item.src;
          img.dataset.card = item.id;
        }
        var d = cur - slot;
        var rotX = 0, z = 0, liftY = 0, op = 1;
        if (d >= 1) {
          rotX = -90;
          liftY = (slot - Math.floor(cur) + 3) * 0.6;
          op = d < 3 ? 1 : 0;
        } else if (d > 0) {
          var p = clamp01(d);
          rotX = p <= 0.78
            ? -90 * Math.pow(p / 0.78, 3)
            : -90 + 6 * Math.sin((Math.PI * (p - 0.78)) / 0.22) * (1 - (p - 0.78) / 0.22);
          liftY = (slot - Math.floor(cur) + 3) * 0.6;
        } else {
          var s = clamp01((cur - Math.floor(cur) - 0.28) / 0.6);
          var dist = slot - (Math.floor(cur) + s * s * (3 - 2 * s));
          z = -Math.max(dist, 0);
          op = clamp01(6 - dist);
        }
        el.style.transform = 'translate3d(0,' + (-liftY) + 'px,' + (z * zStep) + 'px) rotateX(' + rotX + 'deg)';
        el.style.opacity = String(op);
        el.style.visibility = op > 0 ? 'visible' : 'hidden';
        el.style.setProperty('--td-shade', String((-rotX / 90) * 0.06));
      });
      updateCaption(mod(Math.round(cur), h));
    }

    function tick(now) {
      var dt = Math.min((now - (lastTs || now - 16)) / 1000, 0.05);
      lastTs = now;
      cur += (target - cur) * (1 - Math.exp(-9 * dt));
      if (Math.abs(target - cur) < 0.002) {
        cur = target;
        rafId = 0;
        lastTs = 0;
      } else {
        rafId = requestAnimationFrame(tick);
      }
      render();
    }

    function setTarget(next) {
      target = Math.max(Math.round(cur) - 3, Math.min(Math.round(cur) + 3, next));
      if (reduceMQ.matches) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        cur = Math.round(target);
        render();
      } else if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function snap(dir) {
      setTarget(dir > 0 ? Math.floor(target + 0.7) : dir < 0 ? Math.ceil(target - 0.7) : Math.round(target));
    }

    function step(delta) {
      setTarget(Math.round(target) + delta);
    }

    function goTo(idx) {
      var diff = idx - mod(Math.round(target), h);
      if (diff > h / 2) diff -= h;
      if (diff < -h / 2) diff += h;
      setTarget(Math.round(target) + diff);
    }

    function layout() {
      var w = root.clientWidth;
      var ht = root.clientHeight;
      cardH = Math.max(60, Math.min((w * (w < 420 ? 0.76 : 0.655)) / 2.06, 0.42 * ht, 620));
      zStep = 0.24 * cardH;
      var top = ht / 2 - 0.62 * cardH;
      scene.style.perspective = (6 * cardH) + 'px';
      scene.style.perspectiveOrigin = '50% ' + (top - 1.66 * cardH) + 'px';
      root.style.setProperty('--td-w', (2.06 * cardH) + 'px');
      root.style.setProperty('--td-h', cardH + 'px');
      root.style.setProperty('--td-top', top + 'px');
      render();
    }

    new ResizeObserver(layout).observe(root);
    layout();

    root.addEventListener('wheel', function (e) {
      if (document.activeElement !== root || e.ctrlKey) return;
      e.preventDefault();
      var delta =
        (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? root.clientHeight : 1);
      if (reduceMQ.matches) {
        clearTimeout(snapTimer);
        snapTimer = setTimeout(function () { step(Math.sign(delta)); }, 100);
        return;
      }
      setTarget(target + delta / 240);
      clearTimeout(snapTimer);
      snapTimer = setTimeout(function () { snap(Math.sign(delta)); }, 140);
    }, { passive: false });

    root.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, y: e.clientY, dist: 0, dir: 0 };
      didDrag = false;
      clearTimeout(snapTimer);
    });
    root.addEventListener('pointermove', function (e) {
      if (!drag || drag.id !== e.pointerId) return;
      var dy = drag.y - e.clientY;
      drag.y = e.clientY;
      drag.dist += Math.abs(dy);
      if (dy) drag.dir = Math.sign(dy);
      if (drag.dist > 6 && !didDrag) {
        didDrag = true;
        root.setPointerCapture(e.pointerId);
      }
      if (didDrag && !reduceMQ.matches) setTarget(target + dy / (1.1 * cardH));
    });
    function endDrag(e) {
      if (!drag || drag.id !== e.pointerId) return;
      if (didDrag) {
        if (reduceMQ.matches) step(drag.dir);
        else snap(drag.dir);
      }
      drag = null;
    }
    root.addEventListener('pointerup', endDrag);
    root.addEventListener('pointercancel', endDrag);
    root.addEventListener('click', function () { if (!didDrag) step(1); });
    root.addEventListener('keydown', function (e) {
      if (['ArrowRight', 'ArrowDown', ' ', 'Enter'].indexOf(e.key) !== -1) {
        e.preventDefault();
        step(1);
      } else if (['ArrowLeft', 'ArrowUp'].indexOf(e.key) !== -1) {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'Escape') {
        root.blur();
      }
    });

    catBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () { goTo(idx); });
    });
  }

  /* --------------------------------------------------------------------------
     Bootstrap on DOMContentLoaded (isolated per module so one failure never
     blocks scroll, portrait, reveal, or footer animations)
     -------------------------------------------------------------------------- */
  function safeInit(name, fn) {
    try {
      fn();
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) {
        console.error('[portfolio] ' + name + ' failed:', err);
      }
    }
  }

  function boot() {
    safeInit('initSectionNavigation', initSectionNavigation);
    safeInit('initHeroTitleIntro', initHeroTitleIntro);
    safeInit('initGlyphBackground', initGlyphBackground);
    safeInit('initTerminalText', initTerminalText);
    safeInit('initPortraitJourney', initPortraitJourney);
    safeInit('initWordmarkSpin', initWordmarkSpin);
    safeInit('initThemeToggle', initThemeToggle);
    safeInit('initNavDialog', initNavDialog);
    safeInit('initSectionReveals', initSectionReveals);
    safeInit('initProjects', initProjects);
    safeInit('initExperienceRoad', initExperienceRoad);
    safeInit('initContact', initContact);
    safeInit('initFooterCrowd', initFooterCrowd);
    safeInit('initDemoDeck', initDemoDeck);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
