/* ==========================================================================
   灰域档案 / GRAYZONE ARCHIVE — 原生交互脚本
   - 接入加载动画 → 就绪后点击「进入网站」→ 首屏编排入场（入场可跳过）
   - UTC+8 时钟 / 吸顶导航收紧 / 当前章节
   - 全屏移动菜单、项目档案弹层（焦点管理 + Esc + 滚动锁定）
   - 日志折叠、邮箱复制、12 列栅格彩蛋
   - 工牌翻面、技术栈书签、树根生长动画
   ========================================================================== */

(function () {
  'use strict';

  var root = document.documentElement;
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var prefersReducedMotion = function () { return !!motionQuery.matches; };
  var liveRegion = document.getElementById('live-region');
  var announceTimer = 0;

  function announce(message) {
    if (!liveRegion) return;
    window.clearTimeout(announceTimer);
    liveRegion.textContent = '';
    announceTimer = window.setTimeout(function () { liveRegion.textContent = message; }, 30);
  }

  /* ----------------------------------------------------------------------
     1. 接入加载动画 → 用户点击「进入网站」→ 首屏编排入场
        - 加载到 100% 后停在就绪态并显示按钮；不自动进入，点击按钮才进入
        - 首屏入场同一标签页只播放一次，仍可点击或按任意键跳过
        - 减少动态 / 深链 / 无 JS 时完全不显示加载画面
     ---------------------------------------------------------------------- */
  var preloader = document.getElementById('preloader');
  var preloaderCount = document.getElementById('preloader-count');
  var preloaderBar = document.getElementById('preloader-bar');
  var preloaderPhase = document.getElementById('preloader-phase');
  var preloaderPhaseEn = document.getElementById('preloader-phase-en');
  var preloaderStep = document.getElementById('preloader-step');
  var preloaderHint = document.getElementById('preloader-hint');
  var preloaderEnter = document.getElementById('preloader-enter');
  var mainEl = document.getElementById('main');
  var preloaderSteps = Array.prototype.slice.call(document.querySelectorAll('[data-loader-step]'));
  var preloaderInertEls = Array.prototype.slice.call(document.querySelectorAll('.skip-link, .site-header, .section-rail, #main'));
  var loaderPhases = [
    { step: '01', cn: '捕获信号', en: 'ACQUIRING SIGNAL' },
    { step: '02', cn: '解析碎片', en: 'DECODING FRAGMENTS' },
    { step: '03', cn: '锁定零点', en: 'LOCKING ZERO POINT' },
    { step: '04', cn: '链路就绪', en: 'LINK ESTABLISHED' }
  ];
  var loaderMinDuration = 1500;
  var loaderExitDuration = 680;
  var loaderProgress = 0;
  var loaderPhaseIndex = -1;
  var loaderStartedAt = 0;
  var loaderTickHandle = 0;
  var loaderExitHandle = 0;
  var loaderLoadReady = document.readyState === 'complete';
  var loaderFontsReady = !(document.fonts && document.fonts.ready);
  var preloaderActive = false;
  var preloaderLeaving = false;
  var loaderReady = false;
  var introTimer = 0;
  var introSkipArmed = false;

  function rememberEntry() {
    try { sessionStorage.setItem('grayzone-entered', '1'); } catch (e) {}
  }

  function setPreloaderInert(on) {
    preloaderInertEls.forEach(function (el) {
      if (on) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
  }

  function resetPreloaderUi() {
    if (preloader) {
      preloader.classList.remove('is-leaving', 'is-ready', 'is-locking');
      preloader.style.setProperty('--load', '0%');
      preloader.setAttribute('aria-label', '页面正在载入');
    }
    if (preloaderEnter) {
      preloaderEnter.disabled = false;
      preloaderEnter.hidden = true;
    }
    if (preloaderHint) preloaderHint.textContent = '正在捕获信号 / ACQUIRING SIGNAL';
  }

  function renderPreloader(progress) {
    var value = Math.max(0, Math.min(100, progress));
    if (preloaderCount) preloaderCount.textContent = String(Math.round(value)).padStart(3, '0');
    if (preloaderBar) preloaderBar.style.transform = 'scaleX(' + (value / 100).toFixed(4) + ')';
    if (preloader) {
      preloader.style.setProperty('--load', value.toFixed(2) + '%');
      preloader.classList.toggle('is-locking', value >= 70 && value < 99.5);
      if (value < 99.5) preloader.classList.remove('is-ready');
    }
    var phaseIndex = value >= 99.5 ? 3 : value >= 70 ? 2 : value >= 35 ? 1 : 0;
    if (phaseIndex === loaderPhaseIndex) return;
    loaderPhaseIndex = phaseIndex;
    var phase = loaderPhases[phaseIndex];
    if (preloaderPhase) preloaderPhase.textContent = phase.cn;
    if (preloaderPhaseEn) preloaderPhaseEn.textContent = phase.en;
    if (preloaderStep) preloaderStep.textContent = phase.step;
    preloaderSteps.forEach(function (item, index) {
      item.classList.toggle('is-active', index === phaseIndex);
      item.classList.toggle('is-done', index < phaseIndex);
    });
  }

  function skipIntro(event) {
    if (event && event.type === 'keydown' && event.repeat) return;
    if (root.classList.contains('intro')) finishIntro();
  }

  function armIntroSkip() {
    if (introSkipArmed) return;
    document.addEventListener('pointerdown', skipIntro, true);
    document.addEventListener('keydown', skipIntro, true);
    introSkipArmed = true;
  }

  function disarmIntroSkip() {
    if (!introSkipArmed) return;
    document.removeEventListener('pointerdown', skipIntro, true);
    document.removeEventListener('keydown', skipIntro, true);
    introSkipArmed = false;
  }

  function startHeroIntro() {
    if (!root.classList.contains('intro-pending')) return;
    root.classList.remove('intro-pending');
    if (prefersReducedMotion() || window.location.hash || window.scrollY > 40) {
      rememberEntry();
      return;
    }
    root.classList.add('intro');
    armIntroSkip();
    window.clearTimeout(introTimer);
    introTimer = window.setTimeout(finishIntro, 940);
  }

  function finishIntro() {
    if (root.classList.contains('intro-pending')) {
      root.classList.remove('intro-pending');
      rememberEntry();
    }
    if (!root.classList.contains('intro')) return;
    root.classList.remove('intro');
    root.classList.add('is-ready');
    window.clearTimeout(introTimer);
    rememberEntry();
    disarmIntroSkip();
  }

  function showEnterButton() {
    if (!preloaderActive || preloaderLeaving || loaderReady) return;
    loaderReady = true;
    renderPreloader(100);
    if (preloader) {
      preloader.classList.add('is-ready');
      preloader.setAttribute('aria-label', '页面加载完成，请点击进入网站按钮');
    }
    if (preloaderHint) preloaderHint.textContent = 'SIGNAL LOCKED / 点击按钮进入档案';
    if (preloaderEnter) {
      preloaderEnter.hidden = false;
      preloaderEnter.disabled = false;
      try { preloaderEnter.focus({ preventScroll: true }); } catch (e) { try { preloaderEnter.focus(); } catch (e2) {} }
    }
    announce('信号已锁定，载入完成，请点击「进入网站」按钮。');
  }

  function finalizePreloader() {
    if (!preloaderActive) return;
    preloaderActive = false;
    preloaderLeaving = false;
    loaderReady = false;
    window.clearTimeout(loaderExitHandle);
    root.classList.remove('is-preloading', 'intro-pending');
    resetPreloaderUi();
    setPreloaderInert(false);
    document.documentElement.style.overflow = '';
    if (mainEl) {
      try { mainEl.focus({ preventScroll: true }); } catch (e) { try { mainEl.focus(); } catch (e2) {} }
    }
    announce('页面已载入。');
  }

  function enterSite(event) {
    if (event) event.preventDefault();
    if (!preloaderActive || preloaderLeaving || !loaderReady) return;
    preloaderLeaving = true;
    window.clearTimeout(loaderExitHandle);
    if (preloaderEnter) preloaderEnter.disabled = true;
    if (preloaderHint) preloaderHint.textContent = 'ENTERING / 正在进入档案';
    if (preloader) preloader.classList.add('is-leaving');
    startHeroIntro();
    loaderExitHandle = window.setTimeout(finalizePreloader, loaderExitDuration);
  }

  function completeEntryImmediately() {
    window.cancelAnimationFrame(loaderTickHandle);
    window.clearTimeout(loaderExitHandle);
    window.clearTimeout(introTimer);
    preloaderActive = false;
    preloaderLeaving = false;
    loaderReady = false;
    root.classList.remove('is-preloading', 'intro', 'intro-pending');
    resetPreloaderUi();
    setPreloaderInert(false);
    document.documentElement.style.overflow = '';
    disarmIntroSkip();
    rememberEntry();
  }

  function preloaderTick(now) {
    if (!preloaderActive || preloaderLeaving || loaderReady) return;
    var elapsed = Math.max(0, now - loaderStartedAt);
    var timed = Math.min(100, (elapsed / loaderMinDuration) * 100);
    var assetsReady = loaderLoadReady && loaderFontsReady;
    var target = assetsReady ? timed : Math.min(timed, 94);
    loaderProgress += (target - loaderProgress) * 0.22;
    if (target >= 100 && loaderProgress > 99.2) {
      loaderProgress = 100;
      renderPreloader(100);
      showEnterButton();
      return;
    }
    renderPreloader(loaderProgress);
    loaderTickHandle = window.requestAnimationFrame(preloaderTick);
  }

  if (root.classList.contains('is-preloading') && preloader) {
    preloaderActive = true;
    window.__grayzoneLoaderOwned = true;
    loaderStartedAt = window.performance && window.performance.now ? window.performance.now() : Date.now();
    document.documentElement.style.overflow = 'hidden';
    setPreloaderInert(true);
    if (preloaderEnter) {
      preloaderEnter.hidden = true;
      preloaderEnter.disabled = false;
      preloaderEnter.addEventListener('click', enterSite);
    }
    renderPreloader(0);
    if (!loaderLoadReady) {
      window.addEventListener('load', function () { loaderLoadReady = true; }, { once: true });
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { loaderFontsReady = true; }, function () { loaderFontsReady = true; });
    }
    loaderTickHandle = window.requestAnimationFrame(preloaderTick);
  } else if (root.classList.contains('is-preloading')) {
    window.__grayzoneLoaderOwned = true;
    root.classList.remove('is-preloading');
    startHeroIntro();
  }

  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function (event) {
      if (event.matches) completeEntryImmediately();
    });
  }
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) completeEntryImmediately();
  });

  /* ----------------------------------------------------------------------
     2. UTC+8 时钟
     ---------------------------------------------------------------------- */
  var clockEl = document.getElementById('clock');
  var clockFormatter = null;
  try {
    clockFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
  } catch (e) {
    clockFormatter = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  }

  function updateClock() {
    if (!clockEl) return;
    var now = new Date();
    clockEl.textContent = clockFormatter.format(now);
    try {
      if (typeof clockFormatter.formatToParts === 'function') {
        var parts = {};
        clockFormatter.formatToParts(now).forEach(function (part) { parts[part.type] = part.value; });
        var day = new Date(now.getTime() + 8 * 60 * 60 * 1000);
        var iso = day.getUTCFullYear() + '-' + String(day.getUTCMonth() + 1).padStart(2, '0') + '-' + String(day.getUTCDate()).padStart(2, '0') +
          'T' + parts.hour.padStart(2, '0') + ':' + parts.minute.padStart(2, '0') + ':' + parts.second.padStart(2, '0') + '+08:00';
        clockEl.setAttribute('datetime', iso);
      }
    } catch (e) {}
  }

  function tickClock() {
    updateClock();
    window.setTimeout(tickClock, 1000 - (Date.now() % 1000) + 12);
  }
  if (clockEl) tickClock();

  /* ----------------------------------------------------------------------
     3. 滚动状态：导航收紧 + 当前章节
     ---------------------------------------------------------------------- */
  var headerEl = document.getElementById('site-header');
  var sections = Array.prototype.slice.call(document.querySelectorAll('main > section[id]'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('[data-nav]'));
  var railLinks = Array.prototype.slice.call(document.querySelectorAll('[data-rail]'));
  var menuLinks = Array.prototype.slice.call(document.querySelectorAll('[data-menu-link]'));
  var activeSection = '';
  var scrollTicking = false;

  function setActiveSection(id) {
    if (!id || id === activeSection) return;
    activeSection = id;
    var navId = id === 'stack-band' ? 'profile' : id;
    navLinks.forEach(function (link) {
      if (link.getAttribute('data-nav') === navId) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    railLinks.forEach(function (link) {
      if (link.getAttribute('data-rail') === navId) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    menuLinks.forEach(function (link) {
      if (link.getAttribute('data-menu-link') === navId) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    var rail = document.querySelector('.section-rail');
    if (rail) {
      rail.classList.toggle('is-on-dark', navId === 'home' || navId === 'works');
      rail.classList.toggle('is-on-orange', id === 'stack-band' || id === 'contact');
    }
  }

  function computeActiveSection() {
    if (document.documentElement.classList.contains('is-locked')) return activeSection || 'home';
    var probe = window.scrollY + window.innerHeight * 0.4;
    var current = 'home';
    sections.forEach(function (section) {
      var top = section.getBoundingClientRect().top + window.scrollY;
      if (top <= probe) current = section.id;
    });
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 6) current = 'contact';
    return current;
  }

  function updateScrollState() {
    if (headerEl) {
      var compact = window.scrollY > Math.max(160, window.innerHeight * 0.78);
      headerEl.classList.toggle('is-compact', compact);
    }
    setActiveSection(computeActiveSection());
    scrollTicking = false;
  }

  function requestScrollUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateScrollState);
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });
  updateScrollState();

  /* ----------------------------------------------------------------------
     4. 滚动进入时淡入上移（默认可见；仅 JS + 未要求减少动态时启用）
     ---------------------------------------------------------------------- */
  var revealObserver = null;
  function initReveal() {
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    if (revealObserver) return;
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (!items.length) return;
    root.classList.add('reveal-ready');
    revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    items.forEach(function (item) { revealObserver.observe(item); });
  }
  initReveal();
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function (event) {
      if (event.matches) {
        root.classList.remove('reveal-ready');
        if (revealObserver) { revealObserver.disconnect(); revealObserver = null; }
      } else {
        initReveal();
      }
    });
  }

  /* ----------------------------------------------------------------------
     5. 作品区有机根系：按卡片实际位置生成蜿蜒主干、切线分枝与渐细根须
        - 宽屏：主干居中向下，三条分枝分别抵达三张项目卡
        - 窄屏：顶部种子，主干沿卡片外侧左右蜿蜒，分枝斜向探入卡片
        - 默认（无 JS / 减少动态）完整可见；进入视口后只播放一次
     ---------------------------------------------------------------------- */
  var rootStage = document.getElementById('root-stage');
  var rootObserver = null;
  var rootGrowTimer = 0;
  var rootResizeTimer = 0;
  var rootTipRaf = 0;
  var rootTips = [];
  var rootHasGrown = false;
  var ROOT_BRANCH_DELAYS = [0.72, 0.94, 1.16];
  var ROOT_BRANCH_DUR = 0.58;
  var ROOT_TRUNK_DUR = 0.9;
  var ROOT_SVG_NS = 'http://www.w3.org/2000/svg';

  function rootClamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function rootFmt(value) { return (Math.round(value * 10) / 10).toString(); }
  function rootDist(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); }
  function rootLerp(a, b, t) { return a + (b - a) * t; }

  function rootSampleCubic(seg, steps) {
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var mt = 1 - t;
      var a = mt * mt * mt;
      var b = 3 * mt * mt * t;
      var c = 3 * mt * t * t;
      var d = t * t * t;
      pts.push([
        a * seg[0][0] + b * seg[1][0] + c * seg[2][0] + d * seg[3][0],
        a * seg[0][1] + b * seg[1][1] + c * seg[2][1] + d * seg[3][1]
      ]);
    }
    return pts;
  }

  function rootSegLength(seg) {
    return rootDist(seg[0], seg[1]) + rootDist(seg[1], seg[2]) + rootDist(seg[2], seg[3]);
  }

  function rootSampleSegments(segs) {
    var pts = [];
    segs.forEach(function (seg) {
      var steps = rootClamp(Math.ceil(rootSegLength(seg) / 8), 7, 36);
      var sp = rootSampleCubic(seg, steps);
      if (pts.length) sp.shift();
      pts = pts.concat(sp);
    });
    return pts;
  }

  function rootPolyPath(points) {
    var d = '';
    points.forEach(function (p, i) { d += (i ? ' L' : 'M') + rootFmt(p[0]) + ' ' + rootFmt(p[1]); });
    return d;
  }

  function rootOutlinePath(points, r0, r1) {
    var n = points.length;
    if (n < 2) return '';
    var left = [];
    var right = [];
    var cum = [0];
    var total = 0;
    var i;
    for (i = 1; i < n; i++) { total += rootDist(points[i - 1], points[i]); cum.push(total); }
    if (total < 1) total = 1;
    for (i = 0; i < n; i++) {
      var prev = points[Math.max(0, i - 1)];
      var next = points[Math.min(n - 1, i + 1)];
      var tx = next[0] - prev[0];
      var ty = next[1] - prev[1];
      var tl = Math.sqrt(tx * tx + ty * ty) || 1;
      tx /= tl; ty /= tl;
      var nx = -ty;
      var ny = tx;
      var r = rootLerp(r0, r1, Math.pow(cum[i] / total, 0.92));
      left.push([points[i][0] + nx * r, points[i][1] + ny * r]);
      right.push([points[i][0] - nx * r, points[i][1] - ny * r]);
    }
    var last = points[n - 1];
    var before = points[n - 2];
    var etx = last[0] - before[0];
    var ety = last[1] - before[1];
    var etl = Math.sqrt(etx * etx + ety * ety) || 1;
    etx /= etl; ety /= etl;
    var enx = -ety;
    var eny = etx;
    var d = 'M' + rootFmt(left[0][0]) + ' ' + rootFmt(left[0][1]);
    for (i = 1; i < n; i++) d += ' L' + rootFmt(left[i][0]) + ' ' + rootFmt(left[i][1]);
    for (var angle = Math.PI / 6; angle < Math.PI - 0.01; angle += Math.PI / 6) {
      var ca = Math.cos(angle);
      var sa = Math.sin(angle);
      d += ' L' + rootFmt(last[0] + enx * r1 * ca + etx * r1 * sa) + ' ' + rootFmt(last[1] + eny * r1 * ca + ety * r1 * sa);
    }
    for (i = n - 1; i >= 0; i--) d += ' L' + rootFmt(right[i][0]) + ' ' + rootFmt(right[i][1]);
    return d + ' Z';
  }

  function rootPointInfo(points, frac) {
    var total = 0;
    var lens = [];
    var i;
    for (i = 1; i < points.length; i++) {
      var d = rootDist(points[i - 1], points[i]);
      lens.push(d);
      total += d;
    }
    var target = rootClamp(frac, 0, 1) * total;
    var acc = 0;
    for (i = 1; i < points.length; i++) {
      var segLen = lens[i - 1];
      if (acc + segLen >= target || i === points.length - 1) {
        var t = segLen ? rootClamp((target - acc) / segLen, 0, 1) : 0;
        var a = points[i - 1];
        var b = points[i];
        var tx = b[0] - a[0];
        var ty = b[1] - a[1];
        var tl = Math.sqrt(tx * tx + ty * ty) || 1;
        return { x: rootLerp(a[0], b[0], t), y: rootLerp(a[1], b[1], t), tx: tx / tl, ty: ty / tl };
      }
      acc += segLen;
    }
    var end = points[points.length - 1];
    return { x: end[0], y: end[1], tx: 0, ty: 1 };
  }

  function rootPointAt(points, t) {
    var info = rootPointInfo(points, t);
    return [info.x, info.y];
  }

  function buildRootGeometry() {
    if (!rootStage) return;
    var old = rootStage.querySelector('.root-engine');
    if (old) old.remove();
    rootStage.classList.add('is-measuring');
    var stageRect = rootStage.getBoundingClientRect();
    var W = Math.round(stageRect.width);
    var H = Math.round(stageRect.height);
    var cards = Array.prototype.slice.call(rootStage.querySelectorAll('.root-project')).map(function (el) {
      var rect = el.getBoundingClientRect();
      var portEl = el.querySelector('.root-project__port');
      var pr = portEl.getBoundingClientRect();
      return {
        el: el,
        left: rect.left - stageRect.left,
        top: rect.top - stageRect.top,
        right: rect.right - stageRect.left,
        bottom: rect.bottom - stageRect.top,
        h: rect.height,
        cx: rect.left - stageRect.left + rect.width / 2,
        port: { x: pr.left + pr.width / 2 - stageRect.left, y: pr.top + pr.height / 2 - stageRect.top }
      };
    });
    rootStage.classList.remove('is-measuring');
    if (W < 40 || H < 40 || !cards.length) return;

    var stacked = window.matchMedia('(max-width: 960px)').matches;
    var items = [];
    var seed = [W * 0.56, 24];
    var originScale = 1;

    function pushRoot(points, r0, r1, delay, dur, soft, tipRadius) {
      items.push({ points: points, r0: r0, r1: r1, delay: delay, dur: dur, soft: !!soft, tipRadius: tipRadius || 0 });
    }

    function addRootlet(parentPoints, frac, side, length, delay, dur, r0, r1) {
      var info = rootPointInfo(parentPoints, frac);
      var angle = 0.7;
      var cand = [];
      [1, -1].forEach(function (s) {
        var cs = Math.cos(angle * s);
        var sn = Math.sin(angle * s);
        var dx = info.tx * cs - info.ty * sn;
        var dy = info.tx * sn + info.ty * cs;
        cand.push([dx, dy]);
      });
      var dir;
      if (side === 1 || side === -1) {
        dir = side === 1 ? cand[0] : cand[1];
      } else {
        dir = cand[0][1] >= cand[1][1] ? cand[0] : cand[1];
      }
      dir = [dir[0], Math.max(dir[1] + 0.24, 0.42)];
      var dl = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1]) || 1;
      dir[0] /= dl; dir[1] /= dl;
      var end = [rootClamp(info.x + dir[0] * length, 6, W - 6), Math.min(info.y + dir[1] * length + length * 0.1, H - 6)];
      var c1 = [info.x + dir[0] * length * 0.42, info.y + dir[1] * length * 0.42];
      var c2 = [info.x + dir[0] * length * 0.78, info.y + dir[1] * length * 0.78 + length * 0.06];
      pushRoot(rootSampleCubic([[info.x, info.y], c1, c2, end], 12), r0, r1, delay, dur, true, 0);
    }

    if (!stacked) {
      originScale = rootClamp(W / 1224, 0.84, 1.12);
      var seedY = 24;
      var baseX = W * 0.56;
      var amp = Math.min(28, W * 0.022);
      var trunkX = function (y) {
        return baseX + Math.sin(y * 0.011 + 0.4) * amp + Math.sin(y * 0.023) * amp * 0.3;
      };
      var sorted = cards.slice().sort(function (a, b) { return a.port.y - b.port.y; });
      var prevFork = seedY + 46;
      sorted.forEach(function (card, i) {
        var diff = card.port.y - prevFork;
        var forkY = card.port.y - rootClamp(diff * 0.42, 34, 74);
        forkY = Math.max(forkY, prevFork + 42);
        if (card.port.y - forkY < 24) forkY = card.port.y - 24;
        card.forkY = forkY;
        card.forkX = trunkX(forkY);
        card.bDelay = ROOT_BRANCH_DELAYS[i] || (0.72 + i * 0.22);
        card.bDur = ROOT_BRANCH_DUR;
        prevFork = forkY;
      });

      var tailY = H - 24;
      var trunkPts = [];
      var special = sorted.map(function (c) { return c.forkY; });
      var y = seedY;
      while (y < tailY) {
        var nearFork = special.some(function (fy) { return Math.abs(y - fy) < 6; });
        if (!nearFork && Math.abs(y - tailY) > 6) trunkPts.push([trunkX(y), y]);
        y += 10;
      }
      special.forEach(function (fy) { trunkPts.push([trunkX(fy), fy]); });
      trunkPts.push([trunkX(tailY), tailY]);
      trunkPts.sort(function (a, b) { return a[1] - b[1]; });
      seed = [trunkX(seedY), seedY];

      var trunkR0 = 10.5 * originScale;
      var trunkR1 = 3.2 * originScale;
      pushRoot(trunkPts, trunkR0, trunkR1, 0, ROOT_TRUNK_DUR, false, 4.8 * originScale);

      sorted.forEach(function (card, i) {
        var fx = card.forkX;
        var fy = card.forkY;
        var dx = card.port.x - fx;
        var dy = card.port.y - fy;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var tx = trunkX(fy + 5) - trunkX(fy - 5);
        var ty = 10;
        var tl = Math.sqrt(tx * tx + ty * ty) || 1;
        tx /= tl; ty /= tl;
        var c1 = [fx + tx * len * 0.26, fy + ty * len * 0.26];
        var c2 = [card.port.x - dx * 0.3 - (c1[0] - fx) * 0.12, card.port.y - Math.max(14, Math.abs(dy) * 0.34)];
        var pts = rootSampleSegments([[[fx, fy], c1, c2, [card.port.x, card.port.y]]]);
        pushRoot(pts, 4.4 * originScale, 1.9 * originScale, card.bDelay, card.bDur, false, 3.2 * originScale);
        card.branchPts = pts;
        card.branchLen = len;
        card.el.style.setProperty('--card-delay', (card.bDelay + card.bDur - 0.03).toFixed(2) + 's');
      });

      [0.14, 0.27, 0.4, 0.53, 0.66, 0.79, 0.9].forEach(function (frac, i) {
        var side = i % 2 === 0 ? 1 : -1;
        var len = (46 + ((i * 17) % 26)) * originScale;
        addRootlet(trunkPts, frac, side, len, Math.min(1.36, 0.5 + i * 0.13), 0.42, 1.8 * originScale, 0.65 * originScale);
      });
      sorted.forEach(function (card, i) {
        addRootlet(card.branchPts, 0.42, null, rootClamp(card.branchLen * 0.3, 20, 58) * originScale, card.bDelay + card.bDur * 0.56, 0.38, 1.5 * originScale, 0.55 * originScale);
        if (i === 1) {
          addRootlet(card.branchPts, 0.68, 1, rootClamp(card.branchLen * 0.26, 18, 44) * originScale, card.bDelay + card.bDur * 0.78, 0.34, 1.3 * originScale, 0.5 * originScale);
        }
      });
      addRootlet(trunkPts, 0.96, null, 28 * originScale, 1.52, 0.36, 1.5 * originScale, 0.55 * originScale);
    } else {
      originScale = rootClamp(W / 700, 0.72, 1.05);
      var laneOffset = rootClamp(W * 0.055, 19, 32);
      var order = cards.slice().sort(function (a, b) { return a.top - b.top; });
      seed = [W * 0.5, 20];
      order.forEach(function (card, i) {
        var portOnRight = card.port.x > card.cx;
        card.laneSide = portOnRight ? 1 : -1;
        card.laneX = rootClamp(card.port.x + card.laneSide * laneOffset, 10, W - 10);
        card.bDelay = ROOT_BRANCH_DELAYS[i] || (0.72 + i * 0.22);
        card.bDur = ROOT_BRANCH_DUR;
      });

      var trunkR0s = rootClamp(W * 0.0175, 5.8, 8.6);
      var trunkR1s = 2.9;
      var segs = [];
      var cur = [seed[0], seed[1]];
      var forks = [];
      function pushSeg(seg) { segs.push(seg); cur = seg[3]; }
      function curveTo(laneX, endY) {
        var y0 = cur[1];
        pushSeg([[cur[0], y0], [cur[0], rootLerp(y0, endY, 0.36)], [laneX, rootLerp(y0, endY, 0.64)], [laneX, endY]]);
      }
      function lineTo(endY) {
        if (Math.abs(endY - cur[1]) < 1) return;
        pushSeg([[cur[0], cur[1]], [cur[0], rootLerp(cur[1], endY, 0.34)], [cur[0], rootLerp(cur[1], endY, 0.66)], [cur[0], endY]]);
      }
      order.forEach(function (card, i) {
        var topY = card.top - (i === 0 ? 18 : 11);
        curveTo(card.laneX, topY);
        var forkY = Math.max(topY + 10, card.port.y - rootClamp(card.h * 0.3, 40, 62));
        lineTo(forkY);
        forks.push([card.laneX, forkY]);
        card.forkY = forkY;
        lineTo(card.bottom + 6);
      });
      var tailYs = H - 16;
      var endX = cur[0] + (cur[0] > W / 2 ? -1 : 1) * Math.min(24, W * 0.06);
      pushSeg([[cur[0], cur[1]], [cur[0], rootLerp(cur[1], tailYs, 0.42)], [endX, rootLerp(cur[1], tailYs, 0.72)], [endX, tailYs]]);

      var trunkPtsS = rootSampleSegments(segs);
      pushRoot(trunkPtsS, trunkR0s, trunkR1s, 0, ROOT_TRUNK_DUR, false, 4.2 * originScale);

      order.forEach(function (card, i) {
        var fork = forks[i];
        var dx = card.port.x - fork[0];
        var dy = card.port.y - fork[1];
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var c1 = [fork[0], fork[1] + Math.max(14, dy * 0.44)];
        var c2 = [card.port.x + (fork[0] - card.port.x) * 0.42, card.port.y - Math.max(2, dy * 0.06)];
        var pts = rootSampleSegments([[[fork[0], fork[1]], c1, c2, [card.port.x, card.port.y]]]);
        pushRoot(pts, 3.1 * originScale, 1.4 * originScale, card.bDelay, card.bDur, false, 2.6 * originScale);
        card.branchPts = pts;
        card.branchLen = len;
        card.el.style.setProperty('--card-delay', (card.bDelay + card.bDur - 0.03).toFixed(2) + 's');
        addRootlet(pts, 0.46, null, rootClamp(len * 0.52, 14, 32), card.bDelay + card.bDur * 0.55, 0.36, 1.3 * originScale, 0.5 * originScale);
      });
      [0.15, 0.32, 0.49, 0.66, 0.82, 0.94].forEach(function (frac, i) {
        var info = rootPointInfo(trunkPtsS, frac);
        var side = info.x > W / 2 ? 1 : -1;
        var len = rootClamp(W * 0.07, 20, 44) * (0.85 + (i % 2) * 0.25);
        addRootlet(trunkPtsS, frac, side, len, Math.min(1.38, 0.5 + i * 0.14), 0.4, 1.4 * originScale, 0.5 * originScale);
      });
    }

    var svg = document.createElementNS(ROOT_SVG_NS, 'svg');
    svg.setAttribute('class', 'root-canvas root-engine');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var defs = document.createElementNS(ROOT_SVG_NS, 'defs');
    var shapes = document.createElementNS(ROOT_SVG_NS, 'g');
    var tips = document.createElementNS(ROOT_SVG_NS, 'g');
    var origin = document.createElementNS(ROOT_SVG_NS, 'g');
    svg.appendChild(defs);
    svg.appendChild(shapes);
    svg.appendChild(tips);
    svg.appendChild(origin);

    var builtTips = [];
    items.forEach(function (item, idx) {
      var maskId = 'root-mask-' + idx;
      var mask = document.createElementNS(ROOT_SVG_NS, 'mask');
      mask.setAttribute('id', maskId);
      mask.setAttribute('maskUnits', 'userSpaceOnUse');
      mask.setAttribute('x', '0');
      mask.setAttribute('y', '0');
      mask.setAttribute('width', W);
      mask.setAttribute('height', H);
      var mp = document.createElementNS(ROOT_SVG_NS, 'path');
      mp.setAttribute('class', 'root-mask-path');
      mp.setAttribute('d', rootPolyPath(item.points));
      mp.setAttribute('pathLength', '100');
      mp.setAttribute('stroke-width', rootFmt(2 * Math.max(item.r0, item.r1) + 12));
      mp.setAttribute('style', '--delay:' + item.delay.toFixed(2) + 's;--dur:' + item.dur.toFixed(2) + 's');
      mask.appendChild(mp);
      defs.appendChild(mask);
      var shape = document.createElementNS(ROOT_SVG_NS, 'path');
      shape.setAttribute('class', 'root-shape' + (item.soft ? ' root-shape--soft' : ''));
      shape.setAttribute('d', rootOutlinePath(item.points, item.r0, item.r1));
      shape.setAttribute('mask', 'url(#' + maskId + ')');
      shapes.appendChild(shape);
      if (item.tipRadius > 0) {
        var tip = document.createElementNS(ROOT_SVG_NS, 'circle');
        tip.setAttribute('class', 'root-tip');
        tip.setAttribute('r', rootFmt(item.tipRadius));
        tip.setAttribute('cx', rootFmt(item.points[0][0]));
        tip.setAttribute('cy', rootFmt(item.points[0][1]));
        tip.style.setProperty('opacity', '0', 'important');
        tips.appendChild(tip);
        builtTips.push({ el: tip, points: item.points, delay: item.delay, dur: item.dur });
      }
    });

    var ring = document.createElementNS(ROOT_SVG_NS, 'circle');
    ring.setAttribute('class', 'root-origin-ring');
    ring.setAttribute('cx', rootFmt(seed[0]));
    ring.setAttribute('cy', rootFmt(seed[1]));
    ring.setAttribute('r', rootFmt(11 * originScale));
    ring.setAttribute('stroke-width', '1.2');
    origin.appendChild(ring);
    var dot = document.createElementNS(ROOT_SVG_NS, 'circle');
    dot.setAttribute('class', 'root-origin-dot');
    dot.setAttribute('cx', rootFmt(seed[0]));
    dot.setAttribute('cy', rootFmt(seed[1]));
    dot.setAttribute('r', rootFmt(4.6 * originScale));
    origin.appendChild(dot);

    var firstCard = rootStage.querySelector('.root-project');
    rootStage.insertBefore(svg, firstCard || null);
    rootTips = builtTips;
  }

  function stopRootTips() {
    if (rootTipRaf) { window.cancelAnimationFrame(rootTipRaf); rootTipRaf = 0; }
    rootTips.forEach(function (tip) { tip.el.style.setProperty('opacity', '0', 'important'); });
  }

  function startRootTips() {
    stopRootTips();
    if (!rootTips.length || prefersReducedMotion()) return;
    var startTime = null;
    function frame(now) {
      if (startTime === null) startTime = now;
      var elapsed = (now - startTime) / 1000;
      var active = false;
      rootTips.forEach(function (tip) {
        var local = elapsed - tip.delay;
        if (local < 0 || local >= tip.dur) {
          tip.el.style.setProperty('opacity', '0', 'important');
          return;
        }
        var t = 1 - Math.pow(1 - local / tip.dur, 2);
        var p = rootPointAt(tip.points, t);
        tip.el.setAttribute('cx', rootFmt(p[0]));
        tip.el.setAttribute('cy', rootFmt(p[1]));
        tip.el.style.setProperty('opacity', '1', 'important');
        active = true;
      });
      if (active) rootTipRaf = window.requestAnimationFrame(frame);
      else rootTipRaf = 0;
    }
    rootTipRaf = window.requestAnimationFrame(frame);
  }

  function resetRootSequence() {
    window.clearTimeout(rootGrowTimer);
    stopRootTips();
    if (rootObserver) {
      rootObserver.disconnect();
      rootObserver = null;
    }
    if (!rootStage) return;
    rootHasGrown = false;
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      rootStage.classList.remove('is-armed', 'is-growing', 'is-grown');
      buildRootGeometry();
      return;
    }
    rootStage.classList.remove('is-growing', 'is-grown', 'is-armed');
    buildRootGeometry();
    rootStage.classList.add('is-armed');
    rootObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        rootObserver = null;
        entry.target.classList.add('is-growing');
        startRootTips();
        window.clearTimeout(rootGrowTimer);
        rootGrowTimer = window.setTimeout(function () {
          entry.target.classList.remove('is-armed', 'is-growing');
          entry.target.classList.add('is-grown');
          stopRootTips();
          rootHasGrown = true;
        }, 2500);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
    rootObserver.observe(rootStage);
  }

  function rebuildRootGeometry() {
    if (!rootStage) return;
    var wasGrowing = rootStage.classList.contains('is-growing');
    var wasGrown = rootStage.classList.contains('is-grown') || rootHasGrown;
    stopRootTips();
    buildRootGeometry();
    if (wasGrowing) {
      window.clearTimeout(rootGrowTimer);
      rootStage.classList.remove('is-armed', 'is-growing');
      rootStage.classList.add('is-grown');
      rootHasGrown = true;
      stopRootTips();
    } else if (wasGrown) {
      rootStage.classList.remove('is-armed', 'is-growing');
      rootStage.classList.add('is-grown');
      rootHasGrown = true;
      stopRootTips();
    }
  }

  resetRootSequence();
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function () {
      if (prefersReducedMotion()) resetRootSequence();
      else if (!rootHasGrown) resetRootSequence();
    });
  }
  if (rootStage) {
    if ('ResizeObserver' in window) {
      var rootResizeObserver = new ResizeObserver(function () {
        window.clearTimeout(rootResizeTimer);
        rootResizeTimer = window.setTimeout(rebuildRootGeometry, 140);
      });
      rootResizeObserver.observe(rootStage);
    } else {
      window.addEventListener('resize', function () {
        window.clearTimeout(rootResizeTimer);
        rootResizeTimer = window.setTimeout(rebuildRootGeometry, 180);
      }, { passive: true });
    }
    window.addEventListener('orientationchange', function () {
      window.setTimeout(rebuildRootGeometry, 260);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { window.setTimeout(rebuildRootGeometry, 60); });
    }
  }

  /* ----------------------------------------------------------------------
     5b. 首屏背景板：轻微指针视差（减少动态与触屏不启用）
     ---------------------------------------------------------------------- */
  var heroEl = document.getElementById('home');
  var heroLogo = document.getElementById('hero-logo');
  if (heroEl && heroLogo && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var heroRaf = 0;
    var heroTargetX = 0;
    var heroTargetY = 0;
    var heroCurX = 0;
    var heroCurY = 0;
    var heroStep = function () {
      heroRaf = 0;
      heroCurX += (heroTargetX - heroCurX) * 0.14;
      heroCurY += (heroTargetY - heroCurY) * 0.14;
      heroLogo.style.setProperty('--hx', heroCurX.toFixed(2) + 'px');
      heroLogo.style.setProperty('--hy', heroCurY.toFixed(2) + 'px');
      if (Math.abs(heroTargetX - heroCurX) > 0.25 || Math.abs(heroTargetY - heroCurY) > 0.25) {
        heroRaf = window.requestAnimationFrame(heroStep);
      }
    };
    var queueHeroStep = function () { if (!heroRaf) heroRaf = window.requestAnimationFrame(heroStep); };
    heroEl.addEventListener('pointermove', function (event) {
      if (prefersReducedMotion()) return;
      var rect = heroEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      heroTargetX = ((event.clientX - rect.left) / rect.width - 0.5) * 24;
      heroTargetY = ((event.clientY - rect.top) / rect.height - 0.5) * 16;
      queueHeroStep();
    });
    heroEl.addEventListener('pointerleave', function () {
      heroTargetX = 0;
      heroTargetY = 0;
      queueHeroStep();
    });
  }

  /* ----------------------------------------------------------------------
     6. 滚动锁定（对话框与菜单共用）
     ---------------------------------------------------------------------- */
  var scrollLockY = 0;
  var scrollLocked = false;

  function lockScroll() {
    if (scrollLocked) return;
    scrollLockY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('is-locked');
    document.body.style.top = '-' + scrollLockY + 'px';
    document.body.classList.add('is-locked');
    scrollLocked = true;
  }

  function unlockScroll() {
    if (!scrollLocked) return;
    var restoreY = scrollLockY;
    scrollLocked = false;
    document.documentElement.classList.remove('is-locked');
    document.body.classList.remove('is-locked');
    document.body.style.top = '';
    window.scrollTo({ top: restoreY, left: 0, behavior: 'instant' });
  }

  /* ----------------------------------------------------------------------
     7. 键盘焦点约束
     ---------------------------------------------------------------------- */
  var focusableSelector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  function trapFocus(container, event) {
    if (event.key !== 'Tab') return;
    var focusable = Array.prototype.slice.call(container.querySelectorAll(focusableSelector)).filter(function (el) {
      return !el.hasAttribute('hidden') && el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden';
    });
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    var active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !container.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !container.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ----------------------------------------------------------------------
     8. 移动端全屏菜单
     ---------------------------------------------------------------------- */
  var mobileMenu = document.getElementById('mobile-menu');
  var menuToggle = document.getElementById('menu-toggle');
  var menuClose = document.getElementById('mobile-menu-close');

  function openMenu() {
    if (!mobileMenu || mobileMenu.open) return;
    menuToggle.setAttribute('aria-expanded', 'true');
    lockScroll();
    mobileMenu.showModal();
    var target = mobileMenu.querySelector('[data-menu-link="' + activeSection + '"]') || mobileMenu.querySelector('[data-menu-link]') || menuClose;
    if (target) target.focus({ preventScroll: true });
  }

  function closeMenu(restoreFocus) {
    if (!mobileMenu || !mobileMenu.open) return;
    mobileMenu.close();
    menuToggle.setAttribute('aria-expanded', 'false');
    unlockScroll();
    if (restoreFocus !== false) menuToggle.focus({ preventScroll: true });
  }

  if (mobileMenu && menuToggle) {
    menuToggle.addEventListener('click', openMenu);
    if (menuClose) menuClose.addEventListener('click', function () { closeMenu(true); });
    mobileMenu.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeMenu(true);
    });
    mobileMenu.addEventListener('keydown', function (event) { trapFocus(mobileMenu, event); });
    mobileMenu.addEventListener('click', function (event) {
      if (event.target === mobileMenu) closeMenu(true);
    });
    mobileMenu.addEventListener('close', function () {
      menuToggle.setAttribute('aria-expanded', 'false');
      if (scrollLocked && !(projectDialog && projectDialog.open)) unlockScroll();
    });
    var desktopQuery = window.matchMedia('(min-width: 961px)');
    var handleDesktopChange = function (event) { if (event.matches) closeMenu(false); };
    if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', handleDesktopChange);
    else if (desktopQuery.addListener) desktopQuery.addListener(handleDesktopChange);
  }

  /* ----------------------------------------------------------------------
     9. 项目档案弹层
     ---------------------------------------------------------------------- */
  var projectDialog = document.getElementById('project-dialog');
  var projectDialogScroll = document.getElementById('project-dialog-scroll');
  var projectDialogClose = document.getElementById('project-dialog-close');
  var projectDialogCount = document.getElementById('project-dialog-count');
  var projectTriggers = Array.prototype.slice.call(document.querySelectorAll('[data-project]'));
  var projectKeys = ['tide', 'refract', 'ember'];
  var projectNumbers = { tide: '01', refract: '02', ember: '03' };
  var lastProjectTrigger = null;

  function openProject(key, trigger) {
    if (!projectDialog || !projectDialogScroll) return;
    var source = document.querySelector('[data-project-detail="' + key + '"]');
    if (!source) return;
    var clone = source.cloneNode(true);
    var oldTitle = clone.querySelector('.project-detail__title');
    clone.removeAttribute('id');
    clone.removeAttribute('tabindex');
    clone.removeAttribute('aria-labelledby');
    Array.prototype.forEach.call(clone.querySelectorAll('[id]'), function (node) { node.removeAttribute('id'); });
    Array.prototype.forEach.call(clone.querySelectorAll('[aria-labelledby]'), function (node) { node.removeAttribute('aria-labelledby'); });

    if (oldTitle) {
      var newTitle = document.createElement('h2');
      newTitle.className = oldTitle.className;
      newTitle.id = 'project-dialog-title';
      while (oldTitle.firstChild) newTitle.appendChild(oldTitle.firstChild);
      oldTitle.parentNode.replaceChild(newTitle, oldTitle);
    }
    Array.prototype.forEach.call(clone.querySelectorAll('.project-detail__narrative h4'), function (heading) {
      var nextHeading = document.createElement('h3');
      Array.prototype.forEach.call(heading.attributes, function (attr) {
        nextHeading.setAttribute(attr.name, attr.value);
      });
      while (heading.firstChild) nextHeading.appendChild(heading.firstChild);
      heading.parentNode.replaceChild(nextHeading, heading);
    });
    clone.classList.add('project-detail--dialog');
    projectDialogScroll.replaceChildren(clone);
    if (projectDialogCount) projectDialogCount.textContent = (projectNumbers[key] || '01') + ' / 0' + projectKeys.length;
    projectDialog.setAttribute('aria-labelledby', 'project-dialog-title');
    lastProjectTrigger = trigger || document.activeElement;
    if (!projectDialog.open) {
      lockScroll();
      projectDialog.showModal();
    }
    projectDialogScroll.scrollTop = 0;
    if (projectDialogClose) projectDialogClose.focus({ preventScroll: true });
  }

  function closeProject() {
    if (!projectDialog || !projectDialog.open) return;
    projectDialog.close();
  }

  projectTriggers.forEach(function (trigger) {
    trigger.addEventListener('click', function (event) {
      event.preventDefault();
      openProject(trigger.getAttribute('data-project'), trigger);
    });
  });

  if (projectDialog) {
    if (projectDialogClose) projectDialogClose.addEventListener('click', closeProject);
    projectDialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeProject();
    });
    projectDialog.addEventListener('click', function (event) {
      if (event.target === projectDialog) closeProject();
    });
    projectDialog.addEventListener('keydown', function (event) { trapFocus(projectDialog, event); });
    projectDialog.addEventListener('close', function () {
      unlockScroll();
      if (lastProjectTrigger && typeof lastProjectTrigger.focus === 'function') {
        lastProjectTrigger.focus({ preventScroll: true });
      }
      lastProjectTrigger = null;
    });
  }

  /* ----------------------------------------------------------------------
     10. 站内锚点：平滑滚动、历史记录、移动菜单联动
     ---------------------------------------------------------------------- */
  function compactNavHeight() {
    if (window.matchMedia('(max-width: 600px)').matches) return 58;
    if (window.matchMedia('(max-width: 960px)').matches) return 60;
    return 66;
  }

  function scrollToTarget(id) {
    var target = document.getElementById(id);
    if (!target) return false;
    var top;
    if (id === 'home' || id === 'main') {
      top = id === 'main' ? Math.max(0, target.getBoundingClientRect().top + window.scrollY) : 0;
    } else {
      top = target.getBoundingClientRect().top + window.scrollY - compactNavHeight() - 10;
    }
    window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    try {
      if (window.location.hash === '#' + id) window.history.replaceState(null, '', '#' + id);
      else window.history.pushState(null, '', '#' + id);
    } catch (e) {}
    return true;
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
    if (!link) return;
    if (link.hasAttribute('data-project')) return;
    var href = link.getAttribute('href');
    if (!href || href === '#') return;
    var id = href.slice(1);
    var target = document.getElementById(id);
    if (!target) return;

    if (link.classList.contains('skip-link')) {
      event.preventDefault();
      scrollToTarget('main');
      target.focus({ preventScroll: true });
      return;
    }

    event.preventDefault();
    if (mobileMenu && mobileMenu.open) {
      closeMenu(false);
      window.requestAnimationFrame(function () { scrollToTarget(id); });
    } else {
      scrollToTarget(id);
    }
  });

  /* ----------------------------------------------------------------------
     11. 工作日志：原生按钮折叠，aria-expanded 同步
     ---------------------------------------------------------------------- */
  var logButtons = Array.prototype.slice.call(document.querySelectorAll('.log-entry__trigger'));
  logButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var entry = button.closest('.log-entry');
      if (!entry) return;
      var next = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(next));
      entry.classList.toggle('is-open', next);
    });
  });

  /* ----------------------------------------------------------------------
     12. 复制邮箱：Clipboard API + 兼容回退，成功 / 失败反馈与实时提示
     ---------------------------------------------------------------------- */
  var copyButton = document.getElementById('copy-email');
  var copyLabel = copyButton ? copyButton.querySelector('.copy-email__label') : null;
  var copyFeedback = document.getElementById('copy-feedback');
  var copyFeedbackText = copyFeedback ? copyFeedback.querySelector('.copy-feedback__text') : null;
  var copyResetTimer = 0;

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '-9999px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    var copied = false;
    try {
      area.focus();
      area.select();
      area.setSelectionRange(0, text.length);
      copied = document.execCommand('copy');
    } catch (e) {
      copied = false;
    }
    area.remove();
    if (copyButton) copyButton.focus({ preventScroll: true });
    return copied;
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {}
    }
    return fallbackCopy(text);
  }

  if (copyButton) {
    copyButton.addEventListener('click', async function () {
      var email = copyButton.getAttribute('data-email') || 'hello@chenxu.studio';
      window.clearTimeout(copyResetTimer);
      copyButton.classList.remove('is-copied');
      if (copyFeedback) copyFeedback.classList.remove('is-visible');
      if (copyLabel) copyLabel.textContent = '复制邮箱';
      if (copyFeedbackText) copyFeedbackText.textContent = '';

      var copied = await copyText(email);
      if (copied) {
        copyButton.classList.add('is-copied');
        if (copyLabel) copyLabel.textContent = '已复制';
        if (copyFeedbackText) copyFeedbackText.textContent = '已复制：' + email;
        if (copyFeedback) copyFeedback.classList.add('is-visible');
      } else {
        if (copyLabel) copyLabel.textContent = '请手动复制';
        if (copyFeedbackText) copyFeedbackText.textContent = '未能自动复制，请手动选择上方邮箱地址。';
        if (copyFeedback) copyFeedback.classList.add('is-visible');
      }
      copyResetTimer = window.setTimeout(function () {
        copyButton.classList.remove('is-copied');
        if (copyLabel) copyLabel.textContent = '复制邮箱';
        if (copyFeedback) copyFeedback.classList.remove('is-visible');
        if (copyFeedbackText) copyFeedbackText.textContent = '';
      }, 2600);
    });
  }

  /* ----------------------------------------------------------------------
     13. 12 列栅格 + 基线彩蛋：页脚开关与 G 键
     ---------------------------------------------------------------------- */
  var gridOverlay = document.getElementById('grid-overlay');
  var gridToggle = document.getElementById('grid-toggle');
  var gridState = gridToggle ? gridToggle.querySelector('.grid-toggle__state') : null;
  var gridOn = false;

  function setGrid(next, notify) {
    if (!gridOverlay || !gridToggle) return;
    next = !!next;
    if (gridOn === next) return;
    gridOn = next;
    gridOverlay.classList.toggle('is-visible', next);
    gridToggle.setAttribute('aria-pressed', String(next));
    if (gridState) gridState.textContent = next ? 'ON' : 'OFF';
    if (notify !== false) {
      announce(next ? '栅格已显示：12 列，8 像素基线。' : '栅格已隐藏。');
    }
  }

  if (gridToggle) {
    gridToggle.addEventListener('click', function () { setGrid(!gridOn, true); });
  }

  document.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var key = event.key ? event.key.toLowerCase() : '';
    if (key !== 'g' && event.code !== 'KeyG') return;
    if (projectDialog && projectDialog.open) return;
    if (mobileMenu && mobileMenu.open) return;
    var target = event.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    event.preventDefault();
    setGrid(!gridOn, true);
  });

  /* ----------------------------------------------------------------------
     14. 个人工牌：悬停翻面、点击固定或翻回，键盘可切换
     ---------------------------------------------------------------------- */
  var badgeStage = document.querySelector('.profile__badge-stage');
  var badgeFlip = document.getElementById('badge-flip');

  if (badgeStage && badgeFlip) {
    var badgeLabels = {
      front: '翻转工牌：查看个人简介',
      back: '翻转工牌：回到正面身份'
    };
    var syncBadgeLabel = function () {
      var flipped = badgeFlip.getAttribute('aria-pressed') === 'true';
      badgeFlip.setAttribute('aria-label', flipped ? badgeLabels.back : badgeLabels.front);
    };
    badgeFlip.addEventListener('pointerenter', function (event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      badgeStage.classList.add('is-hovering');
    });
    badgeFlip.addEventListener('pointerleave', function (event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      badgeStage.classList.remove('is-hovering');
    });
    badgeFlip.addEventListener('click', function () {
      var next = badgeFlip.getAttribute('aria-pressed') !== 'true';
      badgeFlip.setAttribute('aria-pressed', String(next));
      if (!next) badgeStage.classList.remove('is-hovering');
      syncBadgeLabel();
      announce(next ? '已翻到工牌背面：个人简介。' : '已翻回工牌正面：身份信息。');
    });
  }

  /* ----------------------------------------------------------------------
     15. 技术栈书签：点击展开或收起；未点击时正文保持隐藏
     ---------------------------------------------------------------------- */
  var bookmarkToggles = Array.prototype.slice.call(document.querySelectorAll('.bookmark__toggle'));
  bookmarkToggles.forEach(function (button) {
    var bookmark = button.closest('.bookmark');
    var panel = bookmark ? bookmark.querySelector('.bookmark__panel') : null;
    var cue = button.querySelector('.bookmark__cue-text');
    var count = panel ? panel.querySelectorAll('li').length : 0;
    var label = button.getAttribute('data-stack-label') || '';
    button.addEventListener('click', function () {
      var next = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(next));
      if (bookmark) bookmark.classList.toggle('is-open', next);
      if (cue) cue.textContent = next ? '收起' : '点击展开';
      button.setAttribute('aria-label', label + '书签：' + (next ? '收起' : '展开查看 ' + count + ' 项技术栈'));
      announce(next ? '已展开「' + label + '」书签：' + count + ' 项技术栈。' : '已收起「' + label + '」书签。');
    });
  });

  window.addEventListener('orientationchange', function () {
    window.setTimeout(updateScrollState, 180);
  });
})();
