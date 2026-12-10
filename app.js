/* ============================================================
   交互层
   ============================================================ */
(function () {
  'use strict';

  const $  = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const filtersEl = $('#filters');
  const stage     = $('#stage');
  const reelEl    = $('#reel');
  const reelWin   = $('#reelWindow');
  const reelScroll= $('#reelScroll');
  const reelTrack = $('#reelTrack');
  const reelPerfs = $('#reelPerfs');
  const reelShell = $('#reelShell');
  const reelProg  = $('#reelProgress');
  const reelHint  = $('#reelHint');
  const stageHead = $('#stageHead');

  /* 视频条目汇总（灯箱用） */
  const VIDEOS = [];
  PARTS.forEach(function (p) {
    p.items.forEach(function (it) {
      if (it.src) { it._part = p.id; VIDEOS.push(it); }
    });
  });

  /* ============================================================
     卷筒几何
     卷筒轮廓是一条竖向的弧：中间鼓、上下收。
     这条弧同时决定三件事 —— 外形裁剪、粉色外沿、齿孔位置。
     ============================================================ */
  const REEL = {
    A: 0.042,      // 上下端部相对卷宽的内收比例
    T: 0.012,      // 上下角再往里收一点
    perfW: 18,     // 齿孔宽
    perfH: 26,     // 齿孔高
    perfGap: 4,    // 齿孔离外沿的距离
    pitch: 47      // 齿孔间距
  };

  /* 卷筒轮廓（0~1 归一化坐标）：侧边基本是直的，只在上下微微收口 */
  function reelPath() {
    const A = REEL.A, T = REEL.T;
    return 'M ' + A + ',' + T +
      ' C 0.22,0.002 0.78,0.002 ' + (1 - A) + ',' + T +
      ' C 0.958,0.13 1,0.32 1,0.5' +
      ' C 1,0.68 0.958,0.87 ' + (1 - A) + ',' + (1 - T) +
      ' C 0.78,0.998 0.22,0.998 ' + A + ',' + (1 - T) +
      ' C 0.042,0.87 0,0.68 0,0.5' +
      ' C 0,0.32 0.042,0.13 ' + A + ',' + T + ' Z';
  }

  /* 左外沿的两段贝塞尔（齿孔要贴着它走） */
  const SEG_LOWER = [[REEL.A, 1 - REEL.T], [0.042, 0.87], [0, 0.68], [0, 0.5]];
  const SEG_UPPER = [[0, 0.5], [0, 0.32], [0.042, 0.13], [REEL.A, REEL.T]];

  function bez(p0, p1, p2, p3, u) {
    const m = 1 - u;
    return m * m * m * p0 + 3 * m * m * u * p1 + 3 * m * u * u * p2 + u * u * u * p3;
  }

  /* 某个高度上，左外沿离卷筒左边多远（0~1） */
  function edgeX(t) {
    const seg = (t >= 0.5) ? SEG_LOWER : SEG_UPPER;
    let lo = 0, hi = 1, u = 0;
    for (let i = 0; i < 36; i++) {
      u = (lo + hi) / 2;
      const y = bez(seg[0][1], seg[1][1], seg[2][1], seg[3][1], u);
      if (y > t) lo = u; else hi = u;
    }
    u = (lo + hi) / 2;
    return bez(seg[0][0], seg[1][0], seg[2][0], seg[3][0], u);
  }

  /* 轮廓裁剪：clip-path 用（0~1 相对自身尺寸） */
  function ensureClip() {
    const defs = document.getElementById('svgDefs');
    if (!defs) return;
    let clip = document.getElementById('reelClip');
    if (!clip) {
      clip = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
      clip.setAttribute('id', 'reelClip');
      clip.setAttribute('clipPathUnits', 'objectBoundingBox');
      defs.appendChild(clip);
    }
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', reelPath());
    clip.innerHTML = '';
    clip.appendChild(p);
  }

  /* 粉色外沿：同一条弧，放大 1000 倍塞进 SVG */
  function buildShell() {
    if (!reelShell) return;
    const d = reelPath().replace(/-?\d*\.?\d+/g, function (m) {
      return (parseFloat(m) * 1000).toFixed(2);
    });
    reelShell.setAttribute('viewBox', '0 0 1000 1000');
    reelShell.setAttribute('preserveAspectRatio', 'none');
    reelShell.innerHTML =
      '<path class="edge-glow" d="' + d + '" vector-effect="non-scaling-stroke"/>' +
      '<path class="edge-line" d="' + d + '" vector-effect="non-scaling-stroke"/>';
  }

  /* ============================================================
     1. 渲染：左侧索引
     ============================================================ */
  const CART_SVG =
    '<svg class="cart" viewBox="0 0 44 54" aria-hidden="true">' +
      '<rect class="cart__body"  x="11" y="13" width="22" height="37" rx="5"/>' +
      '<rect class="cart__label" x="15" y="19" width="14" height="16" rx="2"/>' +
      '<rect class="cart__cap"   x="15" y="4"  width="13" height="11" rx="3.5"/>' +
      '<rect class="cart__tab"   x="33" y="27" width="6"  height="11" rx="2.5"/>' +
    '</svg>';

  function renderFilters() {
    filtersEl.innerHTML = PARTS.map(function (p) {
      const n = p.items.length;
      return '<button type="button" data-part="' + p.id + '" aria-pressed="false">' +
               CART_SVG +
               '<span class="filters__name">' + p.title + '</span>' +
               '<span class="filters__n">' + (n ? n : '待补') + '</span>' +
             '</button>';
    }).join('');
  }

  /* ============================================================
     2. 每一格的画面
     ============================================================ */
  function slot(text, hint, block) {
    if (text) return block ? '<span class="slot slot--block">' + text + '</span>' : text;
    return '<span class="slot' + (block ? ' slot--block' : '') + '">' + hint + '</span>';
  }

  function videoFrameHTML(w, i) {
    const tall = w.ratio === 'tall' ? ' data-fit="contain"' : '';
    const meta = [w.role, w.year].filter(Boolean).join('  ');
    /* 没有真实文字时，底部那条字幕块整个不渲染（现在是占位符，不如干净） */
    const cap = (w.title || meta)
      ? '<div class="frame__cap">' +
          '<h3 class="frame__title">' + (w.title || '（待填标题）') + '</h3>' +
          '<span class="frame__meta">' +
            (meta ? '<span>' + meta + '</span>' : '') +
            (w.year ? '<span class="frame__year">' + w.year + '</span>' : '') +
          '</span>' +
        '</div>'
      : '';
    return '<article class="frame" style="animation-delay:' + (i * 55) + 'ms">' +
             '<button class="frame__hit" type="button" data-vid="' + VIDEOS.indexOf(w) + '"' + tall +
               ' aria-label="放大播放第 ' + w.no + ' 格">' +
               '<span class="frame__no">' + w.no + '</span>' +
               /* 视频本体就放在格子里：poster 先垫着，滚到这一格才真正加载并播放。
                  不写死 muted —— 用户互动过之后浏览器就允许带声音自动播了 */
               '<video class="frame__vid" poster="' + w.poster + '" data-src="' + w.src + '"' +
                 ' loop playsinline preload="none" disablepictureinpicture></video>' +
               '<span class="frame__play" aria-hidden="true">' +
                 '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#fff" ' +
                   'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                   '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>' +
               '</span>' +
               (w.ratio === 'tall' ? '<span class="frame__still">9:16</span>' : '') +
             '</button>' +
             cap +
           '</article>';
  }

  /* ============================================================
     2.5 卷轴内嵌视频：滚到哪一格，就播哪一支
     —— 视频本体在格子里，滚过去自动播，离开窗口自动暂停
     —— 只有露在窗口里的那几支才真正下载，其余不占带宽
     —— 用几何位置判断可见性（比 IntersectionObserver 更稳，
        不依赖浏览器什么时候派发观察回调）
     ============================================================ */
  const reelVisible = new Set();     /* 当前露在卷轴窗口里的视频 */
  let inlineBlocked = false;         /* 灯箱打开时，内嵌视频全部让位 */
  let syncPending = false;

  /* 浏览器只在「用户已经和页面互动过」时才允许带声音自动播放。
     还没互动过就静音播，等互动过了再把声音放出来。 */
  function canPlayWithSound() {
    return !!(navigator.userActivation && navigator.userActivation.hasBeenActive);
  }

  function videoPlay(v) {
    if (!v.getAttribute('src')) {
      v.setAttribute('src', v.getAttribute('data-src') || '');
      v.load();
    }
    v.muted = !canPlayWithSound();
    const p = v.play();
    if (p && p.catch) {
      p.catch(function () {
        /* 被自动播放策略拦下 → 至少让它静音播出来 */
        if (!v.muted) { v.muted = true; v.play().catch(function () {}); }
      });
    }
  }

  function videoPause(v) { try { v.pause(); } catch (e) {} }

  /* 用户一旦互动过，就把在播的那支的声音放出来 */
  function unlockReelSound() {
    if (!canPlayWithSound() || inlineBlocked) return;
    reelVisible.forEach(function (v) {
      if (v.muted) { v.muted = false; v.play().catch(function () {}); }
    });
  }

  /* 露得最多的那一支在播，其余一律暂停 —— 卷轴里同时只有一支视频 */
  function syncReelVideos() {
    const vids = $$('.frame__vid', reelTrack);
    if (!vids.length) { reelVisible.clear(); return; }
    const win = reelScroll.getBoundingClientRect();
    let best = null, bestRatio = 0;
    vids.forEach(function (v) {
      const r = v.getBoundingClientRect();
      const vis = Math.min(r.bottom, win.bottom) - Math.max(r.top, win.top);
      const ratio = r.height > 0 ? Math.max(0, vis / r.height) : 0;
      if (ratio > bestRatio) { bestRatio = ratio; best = v; }
    });
    vids.forEach(function (v) {
      if (v === best && bestRatio >= 0.5) {
        reelVisible.add(v);
        if (!inlineBlocked) videoPlay(v);
      } else {
        reelVisible.delete(v);
        videoPause(v);
      }
    });
  }

  function scheduleSync() {
    /* 同步算，不等 rAF —— 保证「滚到哪一格」这一瞬间就切到哪一支 */
    syncReelVideos();
  }

  function initReelVideos() {
    reelVisible.clear();
    $$('.frame__vid', reelTrack).forEach(function (v) {
      videoPause(v);
      /* 浏览器有时会自己把元素掐成静音 —— 允许出声了就把它放回来 */
      v.onvolumechange = function () {
        if (v.muted && canPlayWithSound() && !inlineBlocked) {
          v.muted = false;
          v.play().catch(function () {});
        }
      };
    });
    /* 首帧可能还没排版完，两个兜底都留上 */
    requestAnimationFrame(function () { syncReelVideos(); });
    setTimeout(syncReelVideos, 80);
    setTimeout(syncReelVideos, 400);
  }

  function pauseInlineVideos() {
    inlineBlocked = true;
    reelVisible.forEach(videoPause);
  }

  function resumeInlineVideos() {
    inlineBlocked = false;
    reelVisible.forEach(function (v) { videoPlay(v); });
  }


  function photoFrameHTML(w, i) {
    return '<article class="frame frame--photo" style="animation-delay:' + (i * 40) + 'ms">' +
             '<div class="frame__hit frame__hit--static">' +
               '<span class="frame__no">' + w.no + '</span>' +
               '<img class="frame__img" src="' + w.img + '" alt="' + (w.name || '摄影作品 ' + w.no) + '" loading="lazy">' +
             '</div>' +
             (w.name ? '<div class="frame__cap"><h3 class="frame__title">' + w.name + '</h3></div>' : '') +
           '</article>';
  }

  function emptyFrameHTML(p) {
    return '<article class="frame frame--empty">' +
             '<div class="note">' +
               '<p class="note__tag">ARCHIVE · ' + p.no + '</p>' +
               '<h3 class="note__title">' + p.title + '</h3>' +
               '<p class="note__en">' + slot(p.en, '英文小标题') + '</p>' +
               '<div class="note__body">' + slot(p.note, '这一段写这个方向是做什么的', true) + '</div>' +
               '<ul class="note__points">' +
                 '<li>' + slot('', '要点 1') + '</li>' +
                 '<li>' + slot('', '要点 2') + '</li>' +
                 '<li>' + slot('', '要点 3') + '</li>' +
               '</ul>' +
             '</div>' +
           '</article>';
  }

  /* ============================================================
     3. 切换到某一卷
     ============================================================ */
  let current = null;

  function showPart(id) {
    const p = PARTS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    current = p;

    $$('#filters button').forEach(function (b) {
      const on = (b.dataset.part === p.id);
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    const isPhoto = (p.id === 'photo');
    reelTrack.innerHTML = p.items.length
      ? p.items.map(isPhoto ? photoFrameHTML : videoFrameHTML).join('')
      : emptyFrameHTML(p);

    /* 只有标记了 scroll 的那一卷才做成可滑动的卷轴窗口 */
    reelEl.classList.toggle('reel--scroll', !!p.scroll);

    stageHead.innerHTML =
      '<b>' + p.no + '</b><i>/</i><span>' + p.title + '</span><i>/</i><span>' + p.en + '</span>';

    reelHint.innerHTML = p.scroll
      ? '<button class="reel-step" type="button" data-step="-1" aria-label="上一格">↑</button>' +
        '<span>上下拖动 · 一卷一支 · 点格子放大看（有声）</span>' +
        '<button class="reel-step" type="button" data-step="1" aria-label="下一格">↓</button>'
      : '';

    /* 新的一卷：重新接管内嵌视频的加载与播放 */
    reelIndex = 0;
    initReelVideos();

    requestAnimationFrame(function () { fitReel(); });

    /* 画面高度会随图片加载变化，跟着它重排一次 */
    if (window.ResizeObserver) {
      if (!fitReel._ro) {
        fitReel._ro = new ResizeObserver(function () { fitReel(); });
      }
      fitReel._ro.disconnect();
      fitReel._ro.observe(reelTrack);
    }
  }

  /* ============================================================
     4. 齿孔排布 + 卷轴高度
     ============================================================ */
  function trackPad() {
    return parseFloat(getComputedStyle(reelTrack).paddingTop) || 0;
  }

  function fitReel() {
    reelWin.style.height = '';

    if (reelEl.classList.contains('reel--scroll')) {
      /* 窗口高度 = 一格画面 + 顶部留白 —— 窗口里一次只放一支视频 */
      const first = reelTrack.querySelector('.frame');
      const fh = first ? first.getBoundingClientRect().height : 0;
      const contentH = reelTrack.getBoundingClientRect().height;
      if (fh) reelWin.style.height = Math.round(Math.min(fh + trackPad(), contentH)) + 'px';
    }

    layoutPerfs();

    const canScroll = (reelScroll.scrollHeight > reelScroll.clientHeight + 4);
    reelEl.classList.toggle('is-scrollable', canScroll);
    updateBar();
  }

  function layoutPerfs() {
    const W = reelEl.clientWidth;
    const H = reelWin.clientHeight;
    if (!W || !H) { reelPerfs.innerHTML = ''; return; }

    let html = '';
    for (let y = REEL.pitch / 2; y < H - 6; y += REEL.pitch) {
      const off = (edgeX(y / H) * W + REEL.perfGap).toFixed(1);
      const top = (y - REEL.perfH / 2).toFixed(1);
      html += '<i class="perf" style="left:' + off + 'px;top:' + top + 'px"></i>';
      html += '<i class="perf perf--r" style="right:' + off + 'px;top:' + top + 'px"></i>';
    }
    reelPerfs.innerHTML = html;
  }

  /* ============================================================
     5. 页脚胶片盒
     ============================================================ */
  const stripEl = $('#footerStrip');
  function renderStrip() {
    stripEl.innerHTML = CARTS.map(function (c) {
      return '<svg class="cart" viewBox="0 0 72 54" style="color:' + c.c + '">' +
             '<use href="#cartridge"></use></svg>';
    }).join('');
  }

  /* ============================================================
     6. 灯箱
     ============================================================ */
  const lb       = $('#lightbox');
  const lbVideo  = $('#lbVideo');
  const lbMeta   = $('.lightbox__meta');
  const lbNo     = $('#lbNo');
  const lbTitle  = $('#lbTitle');
  const lbSub    = $('#lbSub');
  const lbDesc   = $('#lbDesc');
  const lbTags   = $('#lbTags');
  let lbIndex    = 0;
  let lastFocus  = null;
  let soundOn    = true;          /* 喇叭默认开：点开就有声音 */

  /* 被浏览器的自动播放策略拦下时：给一个「点一下」的补救按钮 */
  function hideTap() {
    const t = $('#lbTap');
    if (t) t.remove();
  }

  function showTap(text) {
    const exist = $('#lbTap');
    if (exist) { exist.querySelector('b').textContent = text; return; }
    const d = document.createElement('div');
    d.className = 'lightbox__tap';
    d.id = 'lbTap';
    d.innerHTML = '<span><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
                  '<path d="M8 5v14l11-7z"/></svg><b></b></span>';
    d.querySelector('b').textContent = text;
    d.addEventListener('click', function () {
      hideTap();
      /* 这一下是用户手势 —— 直接把声音打开，别再套用上次的状态 */
      lbVideo.muted = false;
      lbVideo.volume = 1;
      soundOn = true;
      lbVideo.play().catch(function () {});
      syncSound();
    });
    /* 放进面板里，这样左上角的喇叭/全屏按钮仍能点到（z-index 比它高） */
    const panel = $('.lightbox__panel');
    (panel || lb).appendChild(d);
  }

  /* 声音状态同步：浏览器可能悄悄把声音掐掉，这时必须明确告诉用户 */
  function syncSound() {
    const off = lbVideo.muted;
    const b = $('#lbSound');
    if (b) {
      b.classList.toggle('is-off', off);
      b.classList.toggle('is-on', !off);
      b.setAttribute('aria-pressed', String(off));
    }
    const h = $('#soundBtn');
    if (h) {
      h.classList.toggle('is-off', off);
      h.setAttribute('aria-pressed', String(off));
    }
    if (lb.hidden) { hideTap(); return; }
    if (off) showTap('点一下开声音');
    else hideTap();
  }

  function lbPlay() {
    const p = lbVideo.play();
    if (p && p.catch) {
      p.catch(function (err) {
        if (err && err.name === 'NotAllowedError') showTap('点一下播放（含声音）');
      });
    }
  }

  function openLightbox(i) {
    const w = VIDEOS[i];
    if (!w) return;
    lbIndex = i;
    lastFocus = document.activeElement;

    pauseInlineVideos();          /* 大画面播的时候，卷轴里的小画面让位 */

    hideTap();
    lbVideo.poster = w.poster;
    lbVideo.src = w.src;
    lbVideo.muted = !soundOn;
    lbVideo.volume = 1;
    lbVideo.load();
    lbNo.textContent = 'FRAME ' + w.no + ' / ' + String(VIDEOS.length).padStart(2, '0');
    lbTitle.textContent = w.title || '（待填标题）';
    const sub = [w.titleEn, w.role, w.tool, w.year].filter(Boolean).join('  ·  ');
    lbSub.textContent = sub || '（英文标题 · 角色 · 工具 · 年份）';
    lbDesc.textContent = w.desc || '';
    lbDesc.hidden = !w.desc;
    lbTags.innerHTML = (w.tags || []).map(function (t) { return '<li>' + t + '</li>'; }).join('');
    /* 没有真实内容时，这块资料卡整个不显示 —— 现在全是占位符，不如画面干净点。
       等你把标题/角色/工具/年份填进 data.js，它会自己回来。 */
    const hasMeta = !!(w.title || w.titleEn || w.role || w.tool || w.year ||
                       w.desc || (w.tags && w.tags.length));
    if (lbMeta) lbMeta.hidden = !hasMeta;

    lb.hidden = false;
    document.body.classList.add('is-locked');
    syncSound();
    lbPlay();
    /* 数据没就绪时先不播，等 canplay 再来一次 */
    lbVideo.addEventListener('canplay', function once() {
      lbVideo.removeEventListener('canplay', once);
      if (lbVideo.paused) lbPlay();
    });
    $('.lightbox__close').focus();
  }

  function closeLightbox() {
    lb.hidden = true;
    document.body.classList.remove('is-locked');
    hideTap();
    lbVideo.pause();
    lbVideo.removeAttribute('src');
    lbVideo.load();
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    resumeInlineVideos();         /* 回到卷轴，滚到哪支继续播哪支 */
    if (lastFocus) lastFocus.focus();
  }

  function step(d) {
    if (!VIDEOS.length) return;
    lbIndex = (lbIndex + d + VIDEOS.length) % VIDEOS.length;
    openLightbox(lbIndex);
  }

  /* ============================================================
     7. 复制到剪贴板
     ============================================================ */
  function toast(text) {
    let t = $('#toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.classList.add('is-on');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('is-on'); }, 1800);
  }

  /* ============================================================
     8. 卷轴：拖动 / 步进 / 位置指示
     触控板的手感：**一次滑动 = 换一支**，不会一把飞过好几支
     ============================================================ */
  let dragging = false, startY = 0, startScroll = 0, suppressClick = false;
  let reelIndex = 0;                 /* 当前是第几格 */

  function frameCount() { return $$('.frame', reelTrack).length; }

  function frameOffset(i) {
    const frames = $$('.frame', reelTrack);
    if (!frames.length) return 0;
    const idx = Math.max(0, Math.min(frames.length - 1, i));
    return frames[idx].getBoundingClientRect().top
         - reelScroll.getBoundingClientRect().top
         + reelScroll.scrollTop - trackPad();
  }

  function scrollToFrame(i, instant) {
    if (!frameCount()) return;
    reelIndex = Math.max(0, Math.min(frameCount() - 1, i));
    reelScroll.scrollTo({
      top: frameOffset(reelIndex),
      behavior: (instant || REDUCED) ? 'auto' : 'smooth'
    });
  }

  /* 离窗口顶部最近的那一格 */
  function nearestFrameIndex() {
    const frames = $$('.frame', reelTrack);
    if (!frames.length) return 0;
    const top = reelScroll.getBoundingClientRect().top + trackPad();
    let idx = 0, best = Infinity;
    frames.forEach(function (f, i) {
      const d = Math.abs(f.getBoundingClientRect().top - top);
      if (d < best) { best = d; idx = i; }
    });
    return idx;
  }

  function updateBar() {
    const bar = reelProg ? reelProg.querySelector('i') : null;
    if (!bar) return;
    const sh = reelScroll.scrollHeight, ch = reelScroll.clientHeight;
    if (!sh || sh <= ch) { bar.style.height = '100%'; bar.style.top = '0%'; return; }
    bar.style.height = (ch / sh * 100) + '%';
    bar.style.top = (reelScroll.scrollTop / sh * 100) + '%';
  }

  function onMove(e) {
    if (!dragging) return;
    const dy = e.clientY - startY;
    if (Math.abs(dy) > 6) {
      suppressClick = true;                      /* 拖过了，后面那下 click 不算数 */
      reelEl.classList.add('is-dragging');       /* 真的拖起来才锁指针 */
    }
    /* 按住拖 = 抓着胶片条挪，1:1 跟手；松手会吸附到最近的那一格 */
    reelScroll.scrollTop = startScroll - dy;
    if (suppressClick && e.cancelable) e.preventDefault();
  }
  function onUp() {
    dragging = false;
    reelEl.classList.remove('is-dragging');
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    /* 拖完停在最近的那一格，不会停在两格中间 */
    if (suppressClick) scrollToFrame(nearestFrameIndex());
  }

  reelScroll.addEventListener('scroll', function () {
    updateBar();
    scheduleSync();          /* 滚到哪一格，就切到哪一支在播 */
    clearTimeout(reelScroll._settle);
    reelScroll._settle = setTimeout(function () {
      reelIndex = nearestFrameIndex();
    }, 220);
  }, { passive: true });

  /* 触控板 / 滚轮：一次滑动 = 换一支
     —— 滑动期间不再连跳，等手停下来，下一次滑动才换下一支 */
  let wheelAcc = 0, wheelBusy = false, wheelTimer = null;

  function wheelRelease() {
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () {
      wheelBusy = false;      /* 手停了，下一次滑动可以再换一格 */
      wheelAcc = 0;
    }, 240);
  }

  reelScroll.addEventListener('wheel', function (e) {
    if (e.ctrlKey) return;                              /* 缩放不管 */
    const dy = e.deltaMode === 1 ? e.deltaY * 20 : e.deltaY;
    /* 已经到最后一支 / 第一支 → 把滚动交还给页面，不拦 */
    if ((dy > 0 && reelIndex >= frameCount() - 1) || (dy < 0 && reelIndex <= 0)) return;

    e.preventDefault();
    wheelRelease();

    if (wheelBusy) return;               /* 这一挥还在持续，不再连跳 */
    wheelAcc += dy;
    if (Math.abs(wheelAcc) < 40) return; /* 力度不够，先攒着 */

    const dir = wheelAcc > 0 ? 1 : -1;
    wheelAcc = 0;
    wheelBusy = true;
    stepReel(dir);
  }, { passive: false });

  window.addEventListener('resize', scheduleSync, { passive: true });

  /* 兜底：滚动事件在个别浏览器里会等到下一帧才派发，
     再加一道低频校准，保证「滚到哪支播哪支」不会差半拍 */
  setInterval(function () {
    if (!document.hidden && !inlineBlocked) syncReelVideos();
  }, 400);

  /* 标签页切到后台就都别播了，省电也省流量 */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      reelVisible.forEach(videoPause);
    } else if (!inlineBlocked) {
      reelVisible.forEach(function (v) { videoPlay(v); });
    }
  });

  /* 用户一旦和页面互动过，卷轴里的视频就可以带声音播了 */
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (evt) {
    document.addEventListener(evt, unlockReelSound, { capture: true, passive: true });
  });

  reelScroll.addEventListener('pointerdown', function (e) {
    suppressClick = false;                        /* 每次按下都重新允许点击 */
    if (e.pointerType === 'touch') return;         /* 触屏交给原生滚动 */
    dragging = true;
    startY = e.clientY; startScroll = reelScroll.scrollTop;
    /* 注意：这里不要加 is-dragging —— 一旦加了就 pointer-events:none，
       鼠标点击的 target 会跑掉，格子就打不开了。等真的拖动了再加。 */
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  function stepReel(dir) {
    if (!frameCount()) return;
    scrollToFrame(reelIndex + dir);
  }

  /* 卷筒里的点击：播放 / 步进 */
  stage.addEventListener('click', function (e) {
    const b = e.target.closest('.reel-step');
    if (b) { e.preventDefault(); stepReel(parseInt(b.dataset.step, 10)); return; }
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); return; }  /* 拖动后不算点击 */
    const hit = e.target.closest('.frame__hit');
    if (hit && hit.dataset.vid !== undefined) openLightbox(parseInt(hit.dataset.vid, 10));
  });

  /* ============================================================
     9. 导航高亮 + 阅读进度
     ============================================================ */
  const pagebar = $('#pagebar');
  let pagebarI = pagebar ? pagebar.querySelector('i') : null;

  function spy() {
    const links = $$('.sidenav a');
    let active = 'home';
    links.forEach(function (a) {
      const sec = document.querySelector(a.getAttribute('href'));
      if (!sec) return;
      const box = sec.getBoundingClientRect();
      if (box.top <= window.innerHeight * 0.38 && box.bottom > 0) active = a.dataset.nav;
    });
    links.forEach(function (a) {
      a.classList.toggle('is-active', a.dataset.nav === active);
    });

    /* 顶部进度条：滑了多少 */
    if (pagebarI) {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 8 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      pagebarI.style.width = (p * 100).toFixed(2) + '%';
    }
  }

  /* ============================================================
     10. 出场动效
     用滚动位置判断，不依赖 IntersectionObserver —— 后者在某些环境里
     不触发的话，内容会永远停在 opacity:0（等于整页空白）。
     ============================================================ */
  function revealCheck() {
    const h = window.innerHeight;
    $$('.reveal').forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      const r = el.getBoundingClientRect();
      if (r.top < h * 0.92 && r.bottom > 0) el.classList.add('is-in');
    });
  }

  function observeReveal() {
    const targets = $$('.filters, .stage, .contact__inner');
    if (REDUCED) {
      targets.forEach(function (t) { t.classList.add('reveal', 'is-in'); });
      return;
    }
    targets.forEach(function (t) { t.classList.add('reveal'); });
    revealCheck();
    window.addEventListener('scroll', revealCheck, { passive: true });
    window.addEventListener('resize', revealCheck);

    /* 兜底：还有没露出来的就继续检查，直到全部出现
       （用定时器而不是 rAF —— rAF 在后台标签页会被暂停） */
    (function pump() {
      revealCheck();
      if ($$('.reveal:not(.is-in)').length) setTimeout(pump, 200);
    })();
  }

  /* ============================================================
     11. 启动
     ============================================================ */
  function init() {
    ensureClip();
    buildShell();

    renderFilters();
    renderStrip();
    $('#year').textContent = new Date().getFullYear();

    /* 默认打开第一卷有内容的 */
    const first = PARTS.filter(function (p) { return p.items.length; })[0] || PARTS[0];
    showPart(first.id);

    /* 目录切换 */
    filtersEl.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-part]');
      if (!btn) return;
      showPart(btn.dataset.part);
    });

    /* 窗口尺寸变了，齿孔和高度要重排 */
    let rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { fitReel(); }, 160);
    });

    $$('[data-close]').forEach(function (el) {
      el.addEventListener('click', closeLightbox);
    });
    /* 点画面四周的黑边（不在视频内容范围内）也能关；
       如果正被静音着，这一下改成先开声音 */
    lbVideo.addEventListener('click', function (e) {
      if (lbVideo.muted) {
        lbVideo.muted = false;
        lbVideo.volume = 1;
        soundOn = true;
        syncSound();
        return;
      }
      const r = lbVideo.getBoundingClientRect();
      const vw = lbVideo.videoWidth, vh = lbVideo.videoHeight;
      if (!vw || !vh) return;
      const scale = Math.min(r.width / vw, r.height / vh);
      const dw = vw * scale, dh = vh * scale;
      const dx = (r.width - dw) / 2, dy = (r.height - dh) / 2;
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (x < dx || x > dx + dw || y < dy || y > dy + dh) closeLightbox();
    });
    $('#lbPrev').addEventListener('click', function () { step(-1); });
    $('#lbNext').addEventListener('click', function () { step(1); });

    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });

    $$('[data-copy]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        const val = a.dataset.copy;
        const done = function () { toast('已复制：' + val); };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(val).then(done).catch(function () { toast(val); });
        } else {
          const ta = document.createElement('textarea');
          ta.value = val; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (err) { toast(val); }
          document.body.removeChild(ta);
        }
      });
    });

    /* 喇叭开关（页头 + 灯箱里各一个）：控制灯箱里的声音 */
    const soundBtn = $('#soundBtn');
    const lbSound  = $('#lbSound');
    if (soundBtn || lbSound) {
      soundOn = !(soundBtn && soundBtn.classList.contains('is-off'));
      lbVideo.muted = !soundOn;
      lbVideo.volume = 1;
      const toggle = function () {
        lbVideo.muted = !lbVideo.muted;
        lbVideo.volume = 1;
        soundOn = !lbVideo.muted;
        if (lbVideo.paused) lbPlay();
        syncSound();
      };
      if (soundBtn) soundBtn.addEventListener('click', toggle);
      if (lbSound) lbSound.addEventListener('click', toggle);
      /* 浏览器可能悄悄把元素静音了 —— 一有变化就同步按钮并提示用户 */
      lbVideo.addEventListener('volumechange', syncSound);
      syncSound();
    }

    /* 真·全屏：优先整块面板进全屏，iOS 上退回让视频自己全屏 */
    const lbFull = $('#lbFull');
    if (lbFull) {
      const panel = $('.lightbox__panel');
      lbFull.addEventListener('click', function () {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          const exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) exit.call(document);
          return;
        }
        if (panel.requestFullscreen) { panel.requestFullscreen().catch(function () {}); }
        else if (panel.webkitRequestFullscreen) { panel.webkitRequestFullscreen(); }
        else if (lbVideo.webkitEnterFullscreen) { lbVideo.webkitEnterFullscreen(); }
      });
      const onFs = function () {
        lbFull.classList.toggle('is-on', !!(document.fullscreenElement || document.webkitFullscreenElement));
      };
      document.addEventListener('fullscreenchange', onFs);
      document.addEventListener('webkitfullscreenchange', onFs);
    }

    /* 滚动联动 */
    let st;
    window.addEventListener('scroll', function () {
      if (st) return;
      st = setTimeout(function () { st = null; spy(); }, 90);
    }, { passive: true });
    spy();
    /* 兜底：定时对齐一次，保证导航高亮不会漏 */
    setInterval(spy, 400);

    observeReveal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
