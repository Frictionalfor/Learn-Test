/* ==========================================================================
   Learn&Test — NotebookLM-Inspired Interactive Landing Page
   ========================================================================== */

(function () {
  'use strict';

  var prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- Theme toggle ---
  var themeToggle = document.getElementById('themeToggle');
  var moonIcon = document.getElementById('themeIconMoon');
  var sunIcon = document.getElementById('themeIconSun');

  function syncThemeUI() {
    var isDark = document.documentElement.classList.contains('dark');
    if (moonIcon && sunIcon) {
      if (isDark) {
        moonIcon.setAttribute('hidden', '');
        sunIcon.removeAttribute('hidden');
      } else {
        moonIcon.removeAttribute('hidden');
        sunIcon.setAttribute('hidden', '');
      }
    }
    if (themeToggle) {
      themeToggle.setAttribute(
        'aria-label',
        isDark ? 'Switch to light theme' : 'Switch to dark theme'
      );
    }
  }
  syncThemeUI();

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var isDark = document.documentElement.classList.toggle('dark');
      try {
        localStorage.setItem('learntest_site_theme', isDark ? 'dark' : 'light');
      } catch (e) {}
      syncThemeUI();
    });
  }

  // --- OS Detection for Download Hub & Hero CTA ---
  function detectOS() {
    var ua = (navigator.userAgent || '').toLowerCase();
    var platform = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '').toLowerCase();
    if (platform.indexOf('win') !== -1 || ua.indexOf('windows') !== -1) return 'windows';
    if (platform.indexOf('mac') !== -1 || ua.indexOf('mac os') !== -1) return 'macos';
    return 'linux';
  }

  var detectedOS = detectOS();
  var osMeta = {
    linux: { name: 'Linux', cta: 'Get for Linux', tag: 'Detected · AppImage' },
    windows: { name: 'Windows', cta: 'Get for Windows', tag: 'Detected · NSIS .exe' },
    macos: { name: 'macOS', cta: 'Build for macOS', tag: 'Detected · DMG on Mac' }
  };

  var heroDownloadLabel = document.getElementById('heroDownloadLabel');
  var navDownloadLabel = document.getElementById('navDownloadLabel');
  var detectedOsText = document.getElementById('detectedOsText');
  var activeDlCard = document.getElementById('dl-card-' + detectedOS);
  var activeDlTag = document.getElementById('tag-' + detectedOS);

  if (heroDownloadLabel) heroDownloadLabel.textContent = osMeta[detectedOS].cta;
  if (navDownloadLabel) navDownloadLabel.textContent = osMeta[detectedOS].cta;
  if (detectedOsText) {
    detectedOsText.textContent =
      'Detected ' + osMeta[detectedOS].name + ' — highlighted package command below';
  }
  if (activeDlCard) activeDlCard.classList.add('recommended');
  if (activeDlTag) activeDlTag.textContent = osMeta[detectedOS].tag;

  document.querySelectorAll('[data-jump-os]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var os = btn.getAttribute('data-jump-os');
      document.querySelectorAll('.dl-card').forEach(function (c) {
        c.classList.toggle('recommended', c.getAttribute('data-os') === os);
      });
      var card = document.getElementById('dl-card-' + os);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  // --- Mobile nav ---
  var mobileMenuBtn = document.getElementById('mobileMenuBtn');
  var mobileNav = document.getElementById('mobileNav');
  if (mobileMenuBtn && mobileNav) {
    mobileMenuBtn.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('open');
      mobileMenuBtn.setAttribute('aria-expanded', String(open));
      mobileMenuBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    });
    mobileNav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        mobileNav.classList.remove('open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // --- Ambient neural mesh canvas ---
  var canvas = document.getElementById('aiMeshCanvas');
  if (canvas && !prefersReducedMotion) {
    var ctx = canvas.getContext('2d');
    var nodes = [];
    var pointer = { x: -9999, y: -9999 };
    var rafId = null;
    var w = 0;
    var h = 0;

    function resize() {
      var r = canvas.parentElement.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var count = Math.min(30, Math.max(12, Math.floor(w / 50)));
      if (nodes.length !== count) {
        nodes = [];
        for (var i = 0; i < count; i++) {
          nodes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.25,
            r: 1.5 + Math.random() * 1.6,
            tone: i % 3
          });
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      var dark = document.documentElement.classList.contains('dark');
      var tones = dark
        ? ['96, 165, 250', '52, 211, 153', '167, 139, 250']
        : ['37, 99, 235', '5, 150, 105', '124, 58, 237'];

      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > w) n.vx *= -1;
        if (n.y < 0 || n.y > h) n.vy *= -1;
        var dx = pointer.x - n.x;
        var dy = pointer.y - n.y;
        var d = Math.hypot(dx, dy);
        if (d < 160 && d > 1) {
          n.x += (dx / d) * 0.25;
          n.y += (dy / d) * 0.25;
        }
      }

      for (var a = 0; a < nodes.length; a++) {
        for (var b = a + 1; b < nodes.length; b++) {
          var dist = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y);
          if (dist < 145) {
            ctx.strokeStyle = 'rgba(' + tones[nodes[a].tone] + ',' + ((1 - dist / 145) * (dark ? 0.2 : 0.13)).toFixed(3) + ')';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(nodes[a].x, nodes[a].y);
            ctx.lineTo(nodes[b].x, nodes[b].y);
            ctx.stroke();
          }
        }
      }

      for (var k = 0; k < nodes.length; k++) {
        var p = nodes[k];
        ctx.fillStyle = 'rgba(' + tones[p.tone] + ',' + (dark ? 0.55 : 0.35) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener('resize', resize);
    canvas.parentElement.addEventListener('pointermove', function (e) {
      var r = canvas.parentElement.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    });
    canvas.parentElement.addEventListener('pointerleave', function () {
      pointer.x = -9999;
      pointer.y = -9999;
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && !rafId) {
        draw();
      }
    });
  }

  // --- Studio Source Toggle ---
  var sourceBtns = Array.prototype.slice.call(document.querySelectorAll('.source-item'));
  var selectedSourceCount = document.getElementById('selectedSourceCount');

  function updateSourceCount() {
    var active = sourceBtns.filter(function (b) {
      return b.getAttribute('aria-pressed') === 'true';
    }).length;
    if (selectedSourceCount) selectedSourceCount.textContent = active + ' / ' + sourceBtns.length;
  }

  sourceBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      updateSourceCount();
    });
  });

  // --- Local-Only Toggle ---
  var privacyToggle = document.getElementById('demoPrivacyToggle');
  var privacyPip = document.getElementById('demoPrivacyPip');
  var privacyLabel = document.getElementById('demoPrivacyLabel');
  var modelPip = document.getElementById('demoModelPip');
  var modelName = document.getElementById('demoModelName');
  var assistantLabel = document.getElementById('demoAssistantLabel');

  function setDemoPrivacyMode(local) {
    if (!privacyToggle) return;
    privacyToggle.setAttribute('aria-pressed', String(local));
    if (privacyLabel) privacyLabel.textContent = local ? 'Local-Only: On' : 'Local-Only: Off';
    if (privacyPip) privacyPip.className = 'live-pip ' + (local ? 'local' : 'cloud');
    if (modelPip) modelPip.className = 'live-pip ' + (local ? 'local' : 'cloud');
    if (modelName) modelName.textContent = local ? 'Ollama · qwen3:1.7b' : 'Gemini · Flash';
    if (assistantLabel) assistantLabel.textContent = local ? 'qwen3:1.7b · Local runtime' : 'Gemini Flash · Cloud';
  }

  if (privacyToggle) {
    privacyToggle.addEventListener('click', function () {
      var local = privacyToggle.getAttribute('aria-pressed') !== 'true';
      setDemoPrivacyMode(local);
      selectScenario(local ? 'local-only' : 'standard-cloud');
    });
  }

  // --- Streaming Chat & Citations ---
  var citations = {
    '1': {
      title: 'Source 1 · kernels_chapter3.pdf',
      meta: 'Page 42 · Chunk 14',
      excerpt: '"Monolithic kernels execute process scheduling, virtual memory, file systems, and device drivers in a single privileged address space. A memory fault inside any driver propagates directly to kernel state."'
    },
    '2': {
      title: 'Source 2 · kernels_chapter3.pdf',
      meta: 'Page 44 · Chunk 17',
      excerpt: '"By delegating file systems and drivers to user-space processes, microkernels keep only inter-process communication, basic scheduling, and address-space mapping inside supervisor mode."'
    },
    '3': {
      title: 'Source 3 · ipc_benchmarks.md',
      meta: 'Section: Latency · Chunk 06',
      excerpt: '"Synchronous IPC round-trips require trapping into the microkernel and switching address spaces twice, adding measurable overhead compared with direct function calls."'
    },
    '4': {
      title: 'Source 4 · lecture_notes_week4.txt',
      meta: 'Lines 88–94 · Chunk 09',
      excerpt: '"Zero-copy message passing and fast-path register IPC reduce overhead for small payloads, yet heavy storage drivers still benefit from fewer privilege transitions."'
    },
    '5': {
      title: 'Source 5 · SECURITY.md',
      meta: 'ModelRouter Privacy Rules',
      excerpt: '"When Local-Only Privacy Mode is enabled, cloud providers and cloud fallbacks are disabled. Explicit requests for a cloud model raise a SECURITY error immediately."'
    }
  };

  var promptScenarios = {
    isolation: {
      query: 'How do microkernels isolate driver failures compared with monolithic kernels?',
      defaultCite: '1',
      segments: [
        { text: 'In a monolithic kernel, device drivers and file systems share kernel address space, so a fault in one subsystem can crash the entire OS' },
        { cite: '1' },
        { text: '. Microkernels keep only minimal IPC, scheduling, and address-space primitives in privileged mode while moving drivers to isolated user-space servers' },
        { cite: '2' },
        { text: '. That lowers crash blast radius, though frequent IPC context switches add latency compared with direct kernel calls' },
        { cite: '3' },
        { text: '.' }
      ]
    },
    ipc: {
      query: 'Why do synchronous IPC calls add latency in microkernel designs?',
      defaultCite: '3',
      segments: [
        { text: 'Each synchronous IPC round-trip traps into the kernel, switches address spaces twice, and schedules the target server before returning' },
        { cite: '3' },
        { text: '. Fast-path register IPC and zero-copy buffers narrow the gap for small payloads, while heavy storage workloads favor fewer privilege transitions' },
        { cite: '4' },
        { text: '.' }
      ]
    },
    privacy: {
      query: 'What stops Learn&Test from falling back to cloud AI if Ollama stops?',
      defaultCite: '5',
      segments: [
        { text: 'In Local-Only Privacy Mode, ModelRouter strips all cloud candidates before routing and raises a SECURITY error on explicit cloud requests' },
        { cite: '5' },
        { text: '. If the health probe detects Ollama offline, AIGateway stops immediately with LOCAL_RUNTIME_UNAVAILABLE.' }
      ]
    }
  };

  var studioFrame = document.getElementById('studioFrame');
  var demoQueryText = document.getElementById('demoQueryText');
  var demoAnswerText = document.getElementById('demoAnswerText');
  var demoStreamState = document.getElementById('demoStreamState');
  var thinkingIndicator = document.getElementById('thinkingIndicator');
  var thinkingLabel = document.getElementById('thinkingLabel');
  var citeInspector = document.getElementById('citationInspector');
  var citeTitle = document.getElementById('citeTitle');
  var citeMeta = document.getElementById('citeMeta');
  var citeExcerpt = document.getElementById('citeExcerpt');
  var promptChips = Array.prototype.slice.call(document.querySelectorAll('.prompt-chip'));
  var replayStreamBtn = document.getElementById('replayStreamBtn');
  var activePrompt = 'isolation';
  var timers = [];

  function clearTimers() {
    while (timers.length) window.clearTimeout(timers.pop());
  }

  function showCitation(id, animate) {
    var entry = citations[id];
    if (!entry) return;
    document.querySelectorAll('.cite-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-cite') === id));
    });
    citeTitle.textContent = entry.title;
    citeMeta.textContent = entry.meta;
    citeExcerpt.textContent = entry.excerpt;
    if (animate && citeInspector) {
      citeInspector.classList.remove('flash');
      void citeInspector.offsetWidth;
      citeInspector.classList.add('flash');
    }
  }

  function makeCite(id, animate) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cite-btn' + (animate ? ' pop-in' : '');
    b.setAttribute('data-cite', id);
    b.setAttribute('aria-pressed', 'false');
    b.textContent = id;
    b.addEventListener('click', function () { showCitation(id, true); });
    return b;
  }

  function renderInstant(s) {
    demoQueryText.textContent = s.query;
    demoAnswerText.innerHTML = '';
    s.segments.forEach(function (seg) {
      if (seg.text) demoAnswerText.appendChild(document.createTextNode(seg.text));
      else if (seg.cite) {
        demoAnswerText.appendChild(document.createTextNode(' '));
        demoAnswerText.appendChild(makeCite(seg.cite, false));
      }
    });
    showCitation(s.defaultCite, false);
    thinkingIndicator.setAttribute('hidden', '');
    studioFrame.classList.remove('is-streaming');
    demoStreamState.textContent = 'Click any citation pill';
  }

  function streamPrompt(id) {
    var s = promptScenarios[id];
    if (!s) return;
    activePrompt = id;
    promptChips.forEach(function (c) {
      c.setAttribute('aria-pressed', String(c.getAttribute('data-prompt-id') === id));
    });
    clearTimers();
    if (prefersReducedMotion) {
      renderInstant(s);
      return;
    }

    demoQueryText.textContent = s.query;
    demoAnswerText.innerHTML = '';
    studioFrame.classList.add('is-streaming');
    thinkingLabel.textContent = 'Searching SQLite FTS5 chunks…';
    thinkingIndicator.removeAttribute('hidden');
    demoStreamState.textContent = 'Streaming…';

    timers.push(window.setTimeout(function () {
      thinkingLabel.textContent = 'Drafting cited answer…';
    }, 260));

    timers.push(window.setTimeout(function () {
      thinkingIndicator.setAttribute('hidden', '');
      var cursor = document.createElement('span');
      cursor.className = 'stream-cursor';
      cursor.setAttribute('aria-hidden', 'true');
      demoAnswerText.appendChild(cursor);

      var queue = [];
      s.segments.forEach(function (seg) {
        if (seg.cite) queue.push({ cite: seg.cite });
        else if (seg.text) {
          (seg.text.match(/\S+|\s+/g) || []).forEach(function (tok) {
            queue.push({ text: tok });
          });
        }
      });

      var i = 0;
      function tick() {
        if (i >= queue.length) {
          if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
          studioFrame.classList.remove('is-streaming');
          demoStreamState.textContent = 'Click any citation pill';
          showCitation(s.defaultCite, true);
          return;
        }
        var tok = queue[i++];
        if (tok.cite) {
          demoAnswerText.insertBefore(document.createTextNode(' '), cursor);
          demoAnswerText.insertBefore(makeCite(tok.cite, true), cursor);
          showCitation(tok.cite, true);
        } else {
          demoAnswerText.insertBefore(document.createTextNode(tok.text), cursor);
        }
        timers.push(window.setTimeout(tick, tok.cite ? 110 : tok.text.trim() === '' ? 7 : 22));
      }
      tick();
    }, 520));
  }

  document.querySelectorAll('.cite-btn').forEach(function (b) {
    b.addEventListener('click', function () { showCitation(b.getAttribute('data-cite'), true); });
  });
  promptChips.forEach(function (c) {
    c.addEventListener('click', function () { streamPrompt(c.getAttribute('data-prompt-id')); });
  });
  if (replayStreamBtn) {
    replayStreamBtn.addEventListener('click', function () { streamPrompt(activePrompt); });
  }
  if (!prefersReducedMotion) {
    timers.push(window.setTimeout(function () { streamPrompt('isolation'); }, 600));
  }

  // --- Studio Right Tabs ---
  var stTabs = Array.prototype.slice.call(document.querySelectorAll('[data-studio-tab]'));
  var stPanels = {
    exam: document.getElementById('studio-exam'),
    card: document.getElementById('studio-card'),
    note: document.getElementById('studio-note')
  };

  stTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var target = tab.getAttribute('data-studio-tab');
      stTabs.forEach(function (t) {
        t.setAttribute('aria-selected', String(t === tab));
      });
      Object.keys(stPanels).forEach(function (k) {
        if (stPanels[k]) stPanels[k].classList.toggle('active', k === target);
      });
    });
  });

  // --- Mini Exam ---
  var examOpts = Array.prototype.slice.call(document.querySelectorAll('.mini-opt'));
  var examFeedback = document.getElementById('examFeedback');
  function pickExam(choice) {
    examOpts.forEach(function (o) {
      var a = o.getAttribute('data-answer');
      o.classList.remove('correct', 'incorrect');
      if (a === 'B') o.classList.add('correct');
      else if (a === choice) o.classList.add('incorrect');
    });
    examFeedback.innerHTML = choice === 'B'
      ? '<strong>Correct!</strong> User-space services communicate via kernel IPC and context switches.'
      : '<strong>Answer is B.</strong> User-space servers trade call speed for fault isolation.';
  }
  examOpts.forEach(function (o) {
    o.addEventListener('click', function () { pickExam(o.getAttribute('data-answer')); });
  });
  document.addEventListener('keydown', function (e) {
    if (['INPUT', 'TEXTAREA'].indexOf(e.target.tagName) !== -1) return;
    if (!stPanels.exam || !stPanels.exam.classList.contains('active')) return;
    var k = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' }[e.key] || e.key.toUpperCase();
    if (['A', 'B', 'C', 'D'].indexOf(k) !== -1) pickExam(k);
  });

  // --- 3D Flashcard ---
  var deck = [
    { q: 'What three mechanisms stay in privileged mode in a minimal microkernel?', a: 'IPC, basic scheduling, and low-level address-space mapping.', d: 'MEDIUM' },
    { q: 'How does Local-Only Mode prevent accidental cloud requests?', a: 'ModelRouter blocks cloud targets with a SECURITY error and excludes cloud fallbacks.', d: 'EASY' },
    { q: 'What happens if local embeddings are unavailable?', a: 'Retriever logs a warning and falls back deterministically to SQLite FTS5 BM25.', d: 'MEDIUM' }
  ];
  var fcIdx = 0;
  var flipped = false;
  var fcBtn = document.getElementById('flashcardBtn');
  var fcFront = document.getElementById('fcFrontText');
  var fcBack = document.getElementById('fcBackText');
  var fcReadout = document.getElementById('fcReadout');

  function renderCard() {
    var c = deck[fcIdx];
    fcFront.textContent = c.q;
    fcBack.textContent = c.a;
    document.querySelectorAll('.fc-diff').forEach(function (el) { el.textContent = c.d; });
    fcBtn.classList.toggle('is-flipped', flipped);
    fcBtn.setAttribute('aria-pressed', String(flipped));
  }

  if (fcBtn) {
    fcBtn.addEventListener('click', function () { flipped = !flipped; renderCard(); });
  }
  document.getElementById('fcNeedPractice').addEventListener('click', function () {
    fcReadout.textContent = 'Practice · Review again in 1 day';
  });
  document.getElementById('fcMastered').addEventListener('click', function () {
    fcReadout.textContent = 'Mastered · Next review in 6 days';
  });
  document.getElementById('fcNextCard').addEventListener('click', function () {
    fcIdx = (fcIdx + 1) % deck.length;
    flipped = false;
    fcReadout.textContent = 'Card ' + (fcIdx + 1) + ' of ' + deck.length + ' · SM-2 scheduling';
    renderCard();
  });

  // --- Privacy & Routing Simulator ---
  var scenarios = {
    'local-only': {
      tag: 'privacy_local_only = true',
      rows: [
        { name: 'Ollama (qwen3:1.7b)', detail: 'http://127.0.0.1:11434 · reachable', s: 'active', l: 'Selected' },
        { name: 'LM Studio', detail: 'http://127.0.0.1:1234/v1', s: 'standby', l: 'Standby' },
        { name: 'Google Gemini', detail: 'Cloud endpoint', s: 'blocked', l: 'Blocked (SECURITY)' },
        { name: 'OpenAI / Anthropic', detail: 'Cloud endpoints', s: 'blocked', l: 'Blocked (SECURITY)' }
      ],
      note: 'Local-Only Mode strictly blocks all cloud providers and silent fallbacks in the main process.'
    },
    'stale-key': {
      tag: 'decrypt_failed -> fallback',
      rows: [
        { name: 'Google Gemini', detail: 'Stored safe:* token undecryptable', s: 'skipped', l: 'Skipped (AUTH)' },
        { name: 'Ollama (qwen3:1.7b)', detail: 'http://127.0.0.1:11434 · reachable', s: 'active', l: 'Fallback active' },
        { name: 'OpenAI', detail: 'No key saved', s: 'skipped', l: 'No key' },
        { name: 'Anthropic Claude', detail: 'No key saved', s: 'skipped', l: 'No key' }
      ],
      note: 'ModelRouter verifies decryptability first so a stale cloud key never blocks local study workflows.'
    },
    'standard-cloud': {
      tag: 'cloud_enabled = true',
      rows: [
        { name: 'Google Gemini', detail: 'Flash cascade · 15 s hop timeout', s: 'active', l: 'Primary' },
        { name: 'Ollama (qwen3:1.7b)', detail: 'http://127.0.0.1:11434 · reachable', s: 'standby', l: 'Fallback' },
        { name: 'LM Studio', detail: 'http://127.0.0.1:1234/v1', s: 'standby', l: 'Standby' },
        { name: 'OpenRouter', detail: 'No key saved', s: 'skipped', l: 'No key' }
      ],
      note: 'High-demand 503 or timeout errors cascade across Gemini Flash tiers (including gemini-flash-lite-latest) before falling back to Ollama.'
    },
    'offline-local': {
      tag: 'local_runtime = offline',
      rows: [
        { name: 'Ollama (qwen3:1.7b)', detail: '5 s probe: ECONNREFUSED', s: 'skipped', l: 'Offline' },
        { name: 'LM Studio', detail: '5 s probe: unreachable', s: 'skipped', l: 'Offline' },
        { name: 'Google Gemini', detail: 'Cloud endpoint', s: 'blocked', l: 'Blocked (SECURITY)' },
        { name: 'OpenAI / Anthropic', detail: 'Cloud endpoints', s: 'blocked', l: 'Blocked (SECURITY)' }
      ],
      note: 'Stops immediately with LOCAL_RUNTIME_UNAVAILABLE instead of routing private material to the cloud.'
    }
  };

  var scBtns = Array.prototype.slice.call(document.querySelectorAll('[data-scenario]'));
  var scTag = document.getElementById('scenarioTag');
  var rcRows = document.getElementById('routingRows');
  var rcNote = document.getElementById('routingNote');

  function renderScenario(key) {
    var sc = scenarios[key];
    if (!sc) return;
    scTag.textContent = sc.tag;
    rcNote.textContent = sc.note;
    rcRows.innerHTML = sc.rows.map(function (r) {
      return '<div class="routing-row"><div class="routing-provider"><strong>' + r.name + '</strong><span>' + r.detail + '</span></div><span class="routing-outcome ' + r.s + '">' + r.l + '</span></div>';
    }).join('');
    setDemoPrivacyMode(key === 'local-only' || key === 'offline-local');
  }

  function selectScenario(key) {
    var selected = scBtns.find(function (button) {
      return button.getAttribute('data-scenario') === key;
    });
    if (!selected) return;
    scBtns.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button === selected));
    });
    renderScenario(key);
  }

  scBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      selectScenario(b.getAttribute('data-scenario'));
    });
  });
  selectScenario('local-only');

  // --- Setup Tabs & Copy Buttons ---
  var setupTabs = Array.prototype.slice.call(document.querySelectorAll('[data-setup-tab]'));
  var setupPanels = {
    dev: document.getElementById('setup-dev'),
    ollama: document.getElementById('setup-ollama'),
    lmstudio: document.getElementById('setup-lmstudio')
  };
  setupTabs.forEach(function (t) {
    t.addEventListener('click', function () {
      var id = t.getAttribute('data-setup-tab');
      setupTabs.forEach(function (x) { x.setAttribute('aria-selected', String(x === t)); });
      Object.keys(setupPanels).forEach(function (k) {
        if (setupPanels[k]) setupPanels[k].classList.toggle('active', k === id);
      });
    });
  });

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = document.getElementById(btn.getAttribute('data-copy'));
      if (!target || !navigator.clipboard) return;
      navigator.clipboard.writeText(target.textContent).then(function () {
        btn.textContent = 'Copied';
        btn.classList.add('copied');
        window.setTimeout(function () {
          btn.textContent = 'Copy';
          btn.classList.remove('copied');
        }, 1600);
      });
    });
  });

  // --- Demo Video Chapter Navigation ---
  var demoVideo = document.getElementById('demoVideo');
  var chapterBtns = Array.prototype.slice.call(document.querySelectorAll('.chapter-btn'));
  if (demoVideo && chapterBtns.length > 0) {
    var chapterStarts = chapterBtns.map(function (b) {
      return parseFloat(b.getAttribute('data-seek')) || 0;
    });

    function setActiveChapter(activeIndex) {
      chapterBtns.forEach(function (btn, idx) {
        btn.setAttribute('aria-pressed', String(idx === activeIndex));
      });
    }

    chapterBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        demoVideo.currentTime = chapterStarts[idx];
        setActiveChapter(idx);
        var playPromise = demoVideo.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function () {});
        }
      });
    });

    demoVideo.addEventListener('timeupdate', function () {
      var t = demoVideo.currentTime;
      var active = 0;
      for (var i = 0; i < chapterStarts.length; i++) {
        if (t >= chapterStarts[i] - 0.1) active = i;
      }
      setActiveChapter(active);
    });
  }

  // --- Scroll reveal ---
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.1 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  // --- Desktop / Mobile + Live Sync Demo switcher ---
  var demoModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-demo-mode]'));
  var desktopPane = document.getElementById('desktopDemoPane');
  var mobileSyncPane = document.getElementById('mobileSyncDemoPane');
  demoModeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-demo-mode');
      demoModeBtns.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      if (desktopPane) desktopPane.hidden = mode !== 'desktop';
      if (mobileSyncPane) mobileSyncPane.hidden = mode !== 'mobile-sync';
    });
  });

  var syncDemoMode = 'auto';
  var syncModeChips = Array.prototype.slice.call(document.querySelectorAll('[data-sync-mode]'));
  syncModeChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      syncDemoMode = chip.getAttribute('data-sync-mode') || 'auto';
      syncModeChips.forEach(function (c) { c.classList.toggle('active', c === chip); });
    });
  });

  var runSyncBtn = document.getElementById('runSyncDemoBtn');
  var syncIcon = document.getElementById('syncDemoIcon');
  var syncBtnLabel = document.getElementById('syncDemoBtnLabel');
  var syncBar = document.getElementById('syncDemoBar');
  var syncStatus = document.getElementById('syncDemoStatus');
  var syncApproveBox = document.getElementById('syncApproveBox');
  var syncApproveBtn = document.getElementById('syncApproveBtn');
  var syncDeclineBtn = document.getElementById('syncDeclineBtn');
  var phoneSyncedNote = document.getElementById('phoneSyncedNote');

  if (runSyncBtn && syncIcon && syncBtnLabel && syncBar && syncStatus) {
    runSyncBtn.addEventListener('click', function () {
      runSyncBtn.disabled = true;
      if (syncApproveBox) syncApproveBox.hidden = true;
      if (phoneSyncedNote) phoneSyncedNote.hidden = true;
      syncIcon.classList.add('sync-spin');
      syncBtnLabel.textContent = 'Syncing…';
      syncBar.style.width = '20%';
      syncStatus.textContent = 'Encrypting with OTP 482910 (AES-256-GCM)…';

      window.setTimeout(function () {
        syncBar.style.width = '78%';
        syncStatus.textContent = 'Transferring Virtual Memory Lab over LAN…';
      }, 420);

      window.setTimeout(function () {
        syncBar.style.width = '100%';
        syncIcon.classList.remove('sync-spin');
        runSyncBtn.disabled = false;
        syncBtnLabel.textContent = 'Sync again';

        if (syncDemoMode === 'ask' && syncApproveBox) {
          syncApproveBox.hidden = false;
          syncStatus.textContent = 'Waiting for approval on Phone (Ask mode)…';
        } else {
          if (phoneSyncedNote) phoneSyncedNote.hidden = false;
          syncStatus.textContent = 'Synced · Merged 1 note over AES-256-GCM';
        }
      }, 1050);
    });
  }

  if (syncApproveBtn && syncApproveBox && phoneSyncedNote && syncStatus) {
    syncApproveBtn.addEventListener('click', function () {
      syncApproveBox.hidden = true;
      phoneSyncedNote.hidden = false;
      syncStatus.textContent = 'Approved · Virtual Memory Lab added to Phone';
    });
  }
  if (syncDeclineBtn && syncApproveBox && syncStatus) {
    syncDeclineBtn.addEventListener('click', function () {
      syncApproveBox.hidden = true;
      syncStatus.textContent = 'Declined · No changes applied on Phone';
    });
  }

  // Interactive Android phone mockup tabs & export preview
  var phoneTabBtns = Array.prototype.slice.call(document.querySelectorAll('[data-phone-tab]'));
  var phonePanels = Array.prototype.slice.call(document.querySelectorAll('[data-phone-panel]'));
  phoneTabBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-phone-tab');
      phoneTabBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
      phonePanels.forEach(function (p) { p.hidden = p.getAttribute('data-phone-panel') !== target; });
    });
  });

  var phoneExportMsg = document.getElementById('phoneExportMsg');
  document.querySelectorAll('[data-phone-export]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!phoneExportMsg) return;
      var fmt = btn.getAttribute('data-phone-export');
      phoneExportMsg.hidden = false;
      phoneExportMsg.textContent = 'Saved study_notes.' + fmt.toLowerCase() + ' via Android SAF';
    });
  });
})();
