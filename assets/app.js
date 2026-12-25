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
  var preloaderArc = document.getElementById('preloader-arc');
  var preloaderPhase = document.getElementById('preloader-phase');
  var preloaderPhaseEn = document.getElementById('preloader-phase-en');
  var preloaderStep = document.getElementById('preloader-step');
  var preloaderHint = document.getElementById('preloader-hint');
  var preloaderEnter = document.getElementById('preloader-enter');
  var mainEl = document.getElementById('main');
  var preloaderSteps = Array.prototype.slice.call(document.querySelectorAll('[data-loader-step]'));
  var preloaderInertEls = Array.prototype.slice.call(document.querySelectorAll('.skip-link, .site-header, .section-rail, #main'));
  var loaderPhases = [
    { step: '01', cn: '测量基准', en: 'CALIBRATING DATUM' },
    { step: '02', cn: '读取档案', en: 'READING ARCHIVE' },
    { step: '03', cn: '校准信号', en: 'ALIGNING SIGNAL' },
    { step: '04', cn: '链路就绪', en: 'LINK ESTABLISHED' }
  ];
  var loaderMinDuration = 760;
  var loaderExitDuration = 600;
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
      preloader.classList.remove('is-leaving', 'is-ready');
      preloader.setAttribute('aria-label', '页面正在载入');
    }
    if (preloaderEnter) {
      preloaderEnter.disabled = false;
      preloaderEnter.hidden = true;
    }
    if (preloaderHint) preloaderHint.textContent = '正在校准通道 / CALIBRATING';
  }

  function renderPreloader(progress) {
    var value = Math.max(0, Math.min(100, progress));
    if (preloaderCount) preloaderCount.textContent = String(Math.round(value)).padStart(3, '0');
    if (preloaderBar) preloaderBar.style.transform = 'scaleX(' + (value / 100).toFixed(4) + ')';
    if (preloaderArc) preloaderArc.style.strokeDashoffset = (703.72 * (1 - value / 100)).toFixed(2);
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
    if (preloaderHint) preloaderHint.textContent = 'READY / 请点击按钮进入';
    if (preloaderEnter) {
      preloaderEnter.hidden = false;
      preloaderEnter.disabled = false;
      try { preloaderEnter.focus({ preventScroll: true }); } catch (e) { try { preloaderEnter.focus(); } catch (e2) {} }
    }
    announce('载入完成，请点击「进入网站」按钮。');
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
    navLinks.forEach(function (link) {
      if (link.getAttribute('data-nav') === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    railLinks.forEach(function (link) {
      if (link.getAttribute('data-rail') === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    menuLinks.forEach(function (link) {
      if (link.getAttribute('data-menu-link') === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    var rail = document.querySelector('.section-rail');
    if (rail) rail.classList.toggle('is-on-dark', id === 'contact');
  }

  function computeActiveSection() {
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
     5. 作品树根：滚入视口后先画主干，再长出分支与项目卡
        默认（无 JS / 减少动态）完整可见；离开视口不重置，只播放一次
     ---------------------------------------------------------------------- */
  var rootStage = document.getElementById('root-stage');
  var rootObserver = null;
  var rootGrowTimer = 0;

  function resetRootSequence() {
    window.clearTimeout(rootGrowTimer);
    if (rootObserver) {
      rootObserver.disconnect();
      rootObserver = null;
    }
    if (!rootStage) return;
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      rootStage.classList.remove('is-armed', 'is-growing', 'is-grown');
      return;
    }
    rootStage.classList.remove('is-growing', 'is-grown');
    rootStage.classList.add('is-armed');
    rootObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        rootObserver = null;
        entry.target.classList.add('is-growing');
        window.clearTimeout(rootGrowTimer);
        rootGrowTimer = window.setTimeout(function () {
          entry.target.classList.remove('is-armed', 'is-growing');
          entry.target.classList.add('is-grown');
        }, 2500);
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    rootObserver.observe(rootStage);
  }
  resetRootSequence();
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function () { resetRootSequence(); });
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
