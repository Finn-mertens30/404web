/* ==========================================================================
   灰域档案 / GRAYZONE ARCHIVE — 原生交互脚本
   - 首屏编排入场（可跳过，约 0.9s）
   - UTC+8 时钟 / 吸顶导航收紧 / 当前章节
   - 全屏移动菜单、项目档案弹层（焦点管理 + Esc + 滚动锁定）
   - 日志折叠、邮箱复制、12 列栅格彩蛋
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
     1. 首屏入场：任何点击 / 按键立即跳过
     ---------------------------------------------------------------------- */
  var introCleanup = null;
  var introTimer = 0;

  function finishIntro() {
    if (!root.classList.contains('intro')) return;
    root.classList.remove('intro');
    root.classList.add('is-ready');
    window.clearTimeout(introTimer);
    try { sessionStorage.setItem('grayzone-entered', '1'); } catch (e) {}
    if (introCleanup) { introCleanup(); introCleanup = null; }
  }

  if (root.classList.contains('intro')) {
    var skipIntro = function () { finishIntro(); };
    document.addEventListener('pointerdown', skipIntro, true);
    document.addEventListener('keydown', skipIntro, true);
    introCleanup = function () {
      document.removeEventListener('pointerdown', skipIntro, true);
      document.removeEventListener('keydown', skipIntro, true);
    };
    introTimer = window.setTimeout(finishIntro, 940);
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener('change', function (event) {
        if (event.matches) finishIntro();
      });
    }
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) finishIntro();
    });
  }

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
     5. 项目作品排版：桌面端精确错位（无 JS 时自动退回不重叠布局）
     ---------------------------------------------------------------------- */
  var worksStage = document.getElementById('works-stage');
  var tideCard = worksStage ? worksStage.querySelector('.work--tide') : null;

  function syncWorksRows() {
    if (!worksStage || !tideCard) return;
    if (window.matchMedia('(min-width: 1000px)').matches) {
      worksStage.style.setProperty('--works-row1', Math.ceil(tideCard.getBoundingClientRect().height) + 'px');
    } else {
      worksStage.style.removeProperty('--works-row1');
    }
  }
  if (worksStage && tideCard) {
    syncWorksRows();
    window.addEventListener('resize', function () {
      window.requestAnimationFrame(syncWorksRows);
    }, { passive: true });
    window.addEventListener('load', syncWorksRows);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncWorksRows);
    if ('ResizeObserver' in window) {
      var worksResizeObserver = new ResizeObserver(function () { window.requestAnimationFrame(syncWorksRows); });
      worksResizeObserver.observe(tideCard);
    }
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

  /* 初始化完成后，让只读弹层的最小高度正确 */
  window.addEventListener('orientationchange', function () {
    window.setTimeout(syncWorksRows, 180);
    window.setTimeout(updateScrollState, 180);
  });
})();
