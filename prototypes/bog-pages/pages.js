/* ==========================================================================
   BOG pages — page load + page transition
   The load reuses the Hero Area motion from bog-ui (Component Motion Guidelines › Hero Area 83:449):
     background   opacity 0 → 1        600 ms · linear
     slot n       translate Y +20 → 0  500 ms · cubic-bezier(0.29, 0, 0.01, 1)
                  opacity 0 → 1        333 ms · same curve
                  each slot starts (n − 1) × 66.7 ms after the first (every 4 frames at 60 fps)
   Slots = every [data-slot] in the page, top to bottom. Nav bar and tab bar are not slots.

   Switching pages (index.html) uses the Hero Area "Slide" timings for the old page:
     Load mode   old page fades out 150 ms linear, then the new page plays the load above
     Nav bar     status bar never moves; a button in the same place on both pages stays; other buttons
                 scale out 150 ms, then in with overshoot 400 ms; titles cross-fade out 0–150, in 150–400 ms
     Slide mode  pages travel 2 × width + 10 in 750 ms · cubic-bezier(0.36, 0, 0.02, 1);
                 backgrounds stay in place: old fades out 0–150 ms, new fades in 150–400 ms
   Reduce Motion: pages appear at once.
   ========================================================================== */
(function () {
  var LOAD = "cubic-bezier(0.29, 0, 0.01, 1)";
  var SLIDE = "cubic-bezier(0.36, 0, 0.02, 1)";
  var STEP = 1000 / 15;

  function still() {
    return (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || !document.body.animate;
  }
  function slots(page) { return [].slice.call(page.querySelectorAll("[data-slot]")); }
  // Fading out holds the end (until the page is hidden); fading in holds only the start,
  // so a finished or cut-short fade never leaves a visible page at opacity 0.
  function fade(el, from, to, dur, delay, pseudo) {
    if (!el) return null;
    var o = { duration: dur, delay: delay || 0, easing: "linear", fill: to < from ? "forwards" : "backwards" };
    if (pseudo) o.pseudoElement = pseudo;
    return el.animate({ opacity: [from, to] }, o);
  }
  // Nav bar parts, keyed so the same button on two pages is treated as one
  function navParts(page) {
    var map = {};
    [].forEach.call(page.querySelectorAll(".bog-navbar__header :is(.bog-icon-btn, .pg-profile, .bog-navbar__title)"), function (el) {
      var key = el.classList.contains("bog-navbar__title") ? "title:" + el.textContent
        : el.classList.contains("pg-profile") ? "profile" : "btn:" + el.getAttribute("aria-label");
      map[key] = el;
    });
    return map;
  }
  // Morph the nav row. The status bar never moves. A button in the same place on both pages stays.
  // Any other button pops: scales 1 → 0 in 150 ms (ease-in), then the new one scales 0 → 1 with
  // an overshoot in 400 ms (cubic-bezier(0.34, 1.56, 0.64, 1), peaks ~10% over), from 150 ms.
  // Titles cross-fade: out 0–150 ms, in 150–400 ms.
  var POP = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  function popOut(el) {
    return el.animate({ scale: [1, 0], opacity: [1, 0] }, { duration: 150, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
  }
  function popIn(el) {
    return [
      el.animate({ scale: [0, 1] }, { duration: 400, delay: 150, easing: POP, fill: "backwards" }),
      el.animate({ opacity: [0, 1] }, { duration: 100, delay: 150, easing: "linear", fill: "backwards" })
    ];
  }
  function isTitle(k) { return k.indexOf("title:") === 0; }
  function releaseHold() {
    if (!document.getAnimations) return;
    document.getAnimations().forEach(function (x) { if (x.id === "nav-hold") x.cancel(); });
  }
  function navSwitch(from, to) {
    releaseHold();
    var list = [], a = navParts(from), b = navParts(to), stay = {};
    Object.keys(b).forEach(function (k) {
      if (!a[k]) return;
      var r1 = a[k].getBoundingClientRect(), r2 = b[k].getBoundingClientRect();
      if (Math.abs(r1.left - r2.left) < 0.5 && Math.abs(r1.top - r2.top) < 0.5) stay[k] = true;
    });
    // A button that stays is on both pages at once; its fill is see-through, so two copies would
    // look darker. Show only the copy on the upper page (later in the DOM); hold the other one
    // hidden until the old page goes away (released in releaseHold).
    var toOnTop = !!(from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING);
    Object.keys(stay).forEach(function (k) {
      var lower = toOnTop ? a[k] : b[k];
      var h = lower.animate({ opacity: [0, 0] }, { duration: 1, fill: "forwards" });
      h.id = "nav-hold";
    });
    Object.keys(a).forEach(function (k) {
      if (!stay[k]) list.push(isTitle(k) ? fade(a[k], 1, 0, 150) : popOut(a[k]));
    });
    Object.keys(b).forEach(function (k) {
      if (!stay[k]) list = list.concat(isTitle(k) ? [fade(b[k], 0, 1, 250, 150)] : popIn(b[k]));
    });
    // The nav bar background is not faded here: it switches at once (see pageSwitch), so it never
    // lags behind or lets the old page's content show under the nav bar.
    return list;
  }
  var seq = 0;

  // Load one page: background, then the slots one by one. `start` delays the whole recipe.
  function pageIn(page, start) {
    start = start || 0;
    page.removeAttribute("data-loading");
    if (still()) return [];
    var list = [];
    var bg = page.querySelector(".screen__bg");
    if (bg) list.push(fade(bg, 0, 1, 600, start));
    slots(page).forEach(function (el, i) {
      var d = start + i * STEP;
      list.push(el.animate({ translate: ["0 20px", "0 0"] }, { duration: 500, delay: d, easing: LOAD, fill: "backwards" }));
      list.push(el.animate({ opacity: [0, 1] }, { duration: 333, delay: d, easing: LOAD, fill: "backwards" }));
    });
    return list;
  }

  // Switch between two screens stacked in the same box
  function pageSwitch(from, to, opts) {
    opts = opts || {};
    var list = [];
    var body = to.querySelector(".screen__body");
    to.hidden = false;
    if (body) body.scrollTop = 0;      // after un-hiding: a hidden page can't be scrolled
    // Nav bar background: the new page starts at the top, so its background is off at once (no fade);
    // the old page drops its background and instead fades its own content out under the nav bar
    // ([data-leaving] in pages.css), so nothing shows through while it fades or slides away.
    to.removeAttribute("data-scrolled");
    to.style.setProperty("--_nav", 0);
    to.removeAttribute("data-leaving");
    if (from !== to) from.setAttribute("data-leaving", "");
    var id = ++seq;
    // only the latest switch may hide its old page (an earlier one may finish late)
    var hide = function () { if (id === seq && from !== to) { from.hidden = true; clear(from); releaseHold(); } };
    if (still()) { to.removeAttribute("data-loading"); hide(); return []; }

    if (opts.mode === "slide") {
      var w = to.getBoundingClientRect().width;
      var d = (2 * w + 10) * (opts.dir || 1);
      to.removeAttribute("data-loading");
      list.push(
        from.querySelector(".screen__body").animate({ translate: ["0 0", -d + "px 0"] }, { duration: 750, easing: SLIDE, fill: "forwards" }),
        to.querySelector(".screen__body").animate({ translate: [d + "px 0", "0 0"] }, { duration: 750, easing: SLIDE, fill: "backwards" }),
        fade(from.querySelector(".screen__bg"), 1, 0, 150),
        fade(to.querySelector(".screen__bg"), 0, 1, 250, 150)
      );
    } else {
      to.setAttribute("data-loading", "");
      // the old page clears in 150 ms; the new nav bar comes back with the background
      list.push(fade(from.querySelector(".screen__body"), 1, 0, 150), fade(from.querySelector(".screen__bg"), 1, 0, 150));
      list = list.concat(pageIn(to, 150));
    }
    list = list.concat(navSwitch(from, to));
    list = list.filter(Boolean);
    Promise.all(list.map(function (x) { return x.finished.catch(function () {}); })).then(hide);
    return list;
  }

  // Drop the fill-forwards leftovers so a hidden page is clean the next time it shows
  function clear(page) {
    page.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
    page.removeAttribute("data-leaving");
  }

  // Stories and other sideways rows (.pg-actions[data-scroll], Offers .pg-hscroll): a card scales with how much of it is inside the strip.
  // Fully in = 1; entering or leaving at either edge = down to 0.8, anchored on the side facing in.
  // Tied straight to the scroll position (no timer), smoothstep so it eases at both ends.
  var MIN = 0.8;
  function storiesUpdate(strip) {
    var W = strip.clientWidth;
    if (!W) return;
    [].forEach.call(strip.children, function (card) {
      // layout box (offsetLeft ignores the scale we set), in the strip's visible frame
      var left = card.offsetLeft - strip.scrollLeft, w = card.offsetWidth;
      var seen = (Math.min(left + w, W) - Math.max(left, 0)) / w;
      var f = Math.max(0, Math.min(1, seen));
      f = f * f * (3 - 2 * f);
      card.style.scale = f >= 1 || still() ? "" : String(MIN + (1 - MIN) * f);
      card.style.transformOrigin = left + w / 2 < W / 2 ? "right center" : "left center";
    });
  }
  function stories(root) {
    if (isHidden()) applyHidden(true, false);   // pages built after load (the preview) get the hidden balances too
    [].forEach.call((root || document).querySelectorAll(".pg-stories, .pg-actions[data-scroll]"), function (strip) {
      if (strip._bogStories) return storiesUpdate(strip);
      strip._bogStories = true;
      var queued = false;
      strip.addEventListener("scroll", function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () { queued = false; storiesUpdate(strip); });
      }, { passive: true });
      drag(strip);
      storiesUpdate(strip);
    });
    [].forEach.call((root || document).querySelectorAll(".pg-account"), slider);
    // other sideways card rows (Offers): snap to a card; the mouse drag lands on one too
    [].forEach.call((root || document).querySelectorAll(".pg-hscroll"), function (row) {
      if (row._bogDrag) return row._bogNoScale || storiesUpdate(row);
      row._bogDrag = true;
      snapDrag(row);
      pullRow(row);
      if (row.querySelector(":scope > .pg-hero")) { row._bogNoScale = true; return; }   // big top offers: no edge scale
      // same edge scale as Stories: cards shrink to 0.8 as they enter or leave the row
      var queued = false;
      row.addEventListener("scroll", function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () { queued = false; storiesUpdate(row); });
      }, { passive: true });
      storiesUpdate(row);
    });
  }
  // Home › account cards: one card per page (CSS scroll snap), the Slider Indicator follows the scroll.
  // A mouse drag moves the cards with the pointer, then settles on the nearest card,
  // or the next/previous one after a quick flick.
  function slider(row) {
    if (row._bogSlider) return;
    row._bogSlider = true;
    var dots = row.parentNode.querySelector(".bog-dots");
    var page = function () { var c = row.children[0]; return c ? c.offsetWidth + parseFloat(getComputedStyle(row).columnGap || 0) : 1; };
    var cur = function () { return Math.round(row.scrollLeft / page()); };
    if (dots && BOG.dots) BOG.dots(dots, cur() + 1);   // pages built later (the preview) need a first draw
    row.addEventListener("scroll", function () {
      var i = cur();
      if (dots && BOG.dots) BOG.dots(dots, i + 1);
    }, { passive: true });
    var down = false, moved = false, x0 = 0, s0 = 0, i0 = 0, t0 = 0;
    row.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = false; x0 = e.clientX; s0 = row.scrollLeft; i0 = cur(); t0 = e.timeStamp;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      if (!moved && Math.abs(e.clientX - x0) < 4) return;
      if (!moved) { moved = true; row.style.scrollSnapType = "none"; row.style.cursor = "grabbing"; }
      e.preventDefault();
      row.scrollLeft = s0 - (e.clientX - x0);
    });
    window.addEventListener("pointerup", function (e) {
      if (!down) return;
      down = false; row.style.cursor = "";
      if (!moved) return;
      var dx = x0 - e.clientX, fast = Math.abs(dx) > 30 && e.timeStamp - t0 < 300;
      var n = row.children.length - 1;
      var to = Math.max(0, Math.min(n, fast ? i0 + Math.sign(dx) : cur()));
      row.scrollTo({ left: to * page(), behavior: still() ? "auto" : "smooth" });
      // put snapping back once the smooth scroll has landed
      var done = function () { row.style.scrollSnapType = ""; row.removeEventListener("scrollend", done); };
      row.addEventListener("scrollend", done);
      setTimeout(done, 700);
    });
    row.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    row.addEventListener("dragstart", function (e) { e.preventDefault(); });
  }

  // Mouse drag for a scroll-snap row: snapping is off while the cards follow the pointer;
  // on release the fling's landing point (velocity × ~20 frames) picks the nearest card,
  // the row glides there and snapping comes back.
  function snapDrag(row) {
    var down = false, moved = false, x0 = 0, s0 = 0, lastX = 0, lastT = 0, v = 0;
    row.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = false; x0 = lastX = e.clientX; s0 = row.scrollLeft; lastT = e.timeStamp; v = 0;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      if (!moved && Math.abs(e.clientX - x0) < 4) return;
      if (!moved) { moved = true; row.style.scrollSnapType = "none"; row.style.cursor = "grabbing"; }
      e.preventDefault();
      var want = s0 - (e.clientX - x0), mx = row.scrollWidth - row.clientWidth;
      row.scrollLeft = want;
      if (row._bogPull) row._bogPull.set(want - mx);   // dragged on past the end
      var dt = e.timeStamp - lastT;
      if (dt > 0) v = (lastX - e.clientX) / dt * 16;
      lastX = e.clientX; lastT = e.timeStamp;
    });
    window.addEventListener("pointerup", function (e) {
      if (!down) return;
      down = false; row.style.cursor = "";
      if (!moved) return;
      if (row._bogPull && row._bogPull.get() > 0) { row._bogPull.release(); row.style.scrollSnapType = ""; return; }
      if (e.timeStamp - lastT > 80) v = 0;
      var pad = parseFloat(getComputedStyle(row).paddingLeft) || 0;
      var max = row.scrollWidth - row.clientWidth;
      var aim = row.scrollLeft + v * 20, to = 0, best = Infinity, left = row.getBoundingClientRect().left;
      [].forEach.call(row.children, function (c) {
        var x = Math.min(max, Math.max(0, c.getBoundingClientRect().left - left + row.scrollLeft - pad));
        if (Math.abs(x - aim) < best) { best = Math.abs(x - aim); to = x; }
      });
      if (aim >= max - 1) to = max;
      row.scrollTo({ left: to, behavior: still() ? "auto" : "smooth" });
      var done = function () { row.style.scrollSnapType = ""; row.removeEventListener("scrollend", done); };
      row.addEventListener("scrollend", done);
      setTimeout(done, 800);
    });
    row.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    row.addEventListener("dragstart", function (e) { e.preventDefault(); });
  }

  // A mouse can't swipe a web page sideways, so let it drag the strip (touch and trackpad scroll natively).
  // On release it keeps going and slows down (velocity × 0.95 per frame), like a fling.
  function drag(strip) {
    var down = false, moved = false, x0 = 0, s0 = 0, lastX = 0, lastT = 0, v = 0, fling = 0;
    strip.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      cancelAnimationFrame(fling);
      down = true; moved = false; x0 = lastX = e.clientX; s0 = strip.scrollLeft; lastT = e.timeStamp; v = 0;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      if (!moved && Math.abs(e.clientX - x0) < 4) return;
      if (!moved) { moved = true; strip.setPointerCapture && strip.setPointerCapture(e.pointerId); strip.style.cursor = "grabbing"; }
      e.preventDefault();
      strip.scrollLeft = s0 - (e.clientX - x0);
      var dt = e.timeStamp - lastT;
      if (dt > 0) v = (lastX - e.clientX) / dt * 16;            // px per frame
      lastX = e.clientX; lastT = e.timeStamp;
    });
    window.addEventListener("pointerup", function (e) {
      if (!down) return;
      down = false; strip.style.cursor = "";
      if (!moved) return;
      if (e.timeStamp - lastT > 80) v = 0;                        // held still before letting go
      (function step() {
        if (Math.abs(v) < 0.3) return;
        strip.scrollLeft += v; v *= 0.95;
        fling = requestAnimationFrame(step);
      })();
    });
    // a drag is not a tap on a story
    strip.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    strip.addEventListener("dragstart", function (e) { e.preventDefault(); });
  }

  // Investments: Today / Total switch rolls the gains with the bog-ui Amount odometer
  // (BOG.odometer: each digit's 0–9 strip slides with a springy overshoot, blur 2 px → 0).
  // Library default is 220 ms; here it plays at 350 ms (blur stretches the same way, 260 → ~414 ms).
  var ROLL = 350 / 220;
  // Numbers carry data-today / data-total; the segmented control with data-period picks one.
  document.addEventListener("change", function (e) {
    var seg = e.target.closest && e.target.closest(".bog-segmented[data-period]");
    if (!seg) return;
    var on = seg.querySelector('.bog-segment[aria-checked="true"]');
    var key = [].indexOf.call(seg.querySelectorAll(".bog-segment"), on) === 1 ? "total" : "today";
    var box = seg.closest(".bog-widget") || document;
    // top to bottom: the total first, then each list item one STEP (66.7 ms) after the one before
    [].forEach.call(box.querySelectorAll(".pg-num[data-" + key + "]"), function (el, i) {
      clearTimeout(el._rollT);
      el._rollT = setTimeout(function () {
        var was = el.textContent, next = el.getAttribute("data-" + key);
        if (el.hasAttribute("data-money")) el.setAttribute("data-money", next);
        if (isHidden()) return;                  // balances are hidden: show it when they come back
        if (was === next) return;
        el.textContent = next;
        if (window.BOG && BOG.odometer) BOG.odometer(el, was, next, ROLL);
      }, still() ? 0 : i * STEP);
    });
  });

  // Offers › Filter sheet: "გასუფთავება" turns every chip off and empties the Selects
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-filter-clear]");
    if (!btn) return;
    var sheet = btn.closest(".bog-sheet");
    sheet.querySelectorAll('.bog-chip[aria-pressed="true"]').forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
    sheet.querySelectorAll(".bog-select").forEach(function (sel) {
      sel.removeAttribute("data-value");
      var out = sel.querySelector(".bog-select__value"); if (out) out.textContent = "";
      var nat = sel.querySelector(".bog-select__native"); if (nat) nat.value = "";
    });
  });

  // ---- Offers › pull past a row's end arrow to open the whole section -----------------------------
  // At the end of a row, keep scrolling (finger, mouse drag or trackpad) and the row rubber-bands
  // left while its end arrow takes the pressure: a ring fills and the arrow grows up to 125%.
  // Past PULL px it arms (turns orange, pops, a short vibration); let go armed and the section's
  // full page slides in. Let go earlier and the row springs back.
  var PULL = 90;
  function rubber(p) { return 64 * (1 - Math.exp(-p / 110)); }
  function pullRow(row) {
    var more = row.querySelector(".pg-more");
    if (!more || row._bogPull) return;
    var pull = 0, armed = false, back = 0;
    var max = function () { return row.scrollWidth - row.clientWidth; };
    var atEnd = function () { return row.scrollLeft >= max() - 1; };
    function set(p) {
      cancelAnimationFrame(back);
      pull = Math.max(0, p);
      row.style.translate = pull ? -rubber(pull) + "px 0" : "";
      more.style.setProperty("--pull", String(clamp01(pull / PULL)));
      var a = pull >= PULL;
      if (a !== armed) { armed = a; more.toggleAttribute("data-armed", a); if (a && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(8); }
    }
    function release() {
      if (!pull) return;
      var go = armed, p0 = pull, t0 = performance.now();
      if (go) openSection(row.closest(".bog-section"));
      // spring the row back (ease-out 320 ms)
      (function step(now) {
        var k = clamp01((now - t0) / 320), e = 1 - Math.pow(1 - k, 3);
        pull = p0 * (1 - e);
        row.style.translate = pull > 0.5 ? -rubber(pull) + "px 0" : "";
        more.style.setProperty("--pull", String(go ? 1 - e : clamp01(pull / PULL)));
        if (k < 1) back = requestAnimationFrame(step);
        else { pull = 0; armed = false; more.removeAttribute("data-armed"); more.style.removeProperty("--pull"); }
      })(t0);
    }
    row._bogPull = { set: set, release: release, atEnd: atEnd, get: function () { return pull; } };
    // touch: whatever the finger travels after the row hit its end is the pull
    var endX = null;
    row.addEventListener("touchstart", function () { endX = null; }, { passive: true });
    row.addEventListener("touchmove", function (e) {
      var x = e.touches[0].clientX;
      if (!atEnd()) { endX = null; if (pull) set(0); return; }
      if (endX === null) endX = x;
      set(endX - x);
    }, { passive: true });
    row.addEventListener("touchend", function () { endX = null; release(); });
    row.addEventListener("touchcancel", function () { endX = null; release(); });
    // trackpad / horizontal wheel: scrolling on past the end adds up; a 150 ms pause lets go
    var idle = 0;
    row.addEventListener("wheel", function (e) {
      var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
      if (!dx || (!atEnd() && !pull)) return;
      if (pull || dx > 0) { set(pull + dx * 0.6); e.preventDefault(); }
      clearTimeout(idle);
      idle = setTimeout(release, 150);
    }, { passive: false });
  }

  // ---- Offers › filter active (Figma 11868:26132) -------------------------------------------------
  // A pulled row (or its ყველა) filters Offers to that section; the filter sheet's გაფილტვრა does
  // the same with what was picked. The sections fade out (150 ms), the page goes back to the top,
  // and the results rise in card by card with the page-load motion: 20 → 0 px in 500 ms,
  // fade 333 ms, cubic-bezier(0.29, 0, 0.01, 1), 66.7 ms apart. The filter button shows the count.
  // გასუფთავება in the sheet brings the sections back the same way.
  var RISE = "cubic-bezier(0.29, 0, 0.01, 1)";
  function asSmall(card) {
    var k = card.cloneNode(true);
    k.removeAttribute("data-pressed"); k.style.visibility = "";
    k.classList.remove("pg-hero");
    k.setAttribute("data-size", "small");
    var img = k.querySelector(".bog-feature__media img[data-shift]");
    if (img) img.removeAttribute("data-shift");
    var logo = k.querySelector(".bog-feature__info .bog-media-circle");
    if (logo) logo.setAttribute("data-size", "32");
    return k;
  }
  function rise(els) {
    if (still()) return;
    [].forEach.call(els, function (el, i) {
      el.animate({ translate: ["0 20px", "0 0"] }, { duration: 500, delay: i * 66.7, easing: RISE, fill: "backwards" });
      el.animate({ opacity: [0, 1] }, { duration: 333, delay: i * 66.7, easing: RISE, fill: "backwards" });
    });
  }
  function swap(screen, showResults, fillGrid) {
    var main = screen.querySelector(".bog-section-page"), res = screen.querySelector(".pg-results");
    var body = screen.querySelector(".screen__body");
    var out = showResults ? main : res, inn = showResults ? res : main;
    // inside a category or results: QR becomes Back (and back), with the same pop as the nav row morph
    var qr = screen.querySelector('.screen__top [aria-label="QR"]'), bk = screen.querySelector(".pg-nav-back");
    if (qr && bk) {
      var from = showResults ? qr : bk, to = showResults ? bk : qr;
      if (!from.hidden) {
        var flip = function () {
          from.getAnimations().forEach(function (a) { a.cancel(); });
          from.hidden = true; to.hidden = false;
          if (still()) return;
          to.animate({ scale: [0, 1] }, { duration: 400, easing: POP });
          to.animate({ opacity: [0, 1] }, { duration: 100, easing: "linear" });
        };
        if (still()) flip(); else popOut(from).finished.then(flip);
      }
    }
    var go = function () {
      out.hidden = true;
      if (fillGrid) fillGrid();
      inn.hidden = false;
      body.scrollTop = 0;
      rise(showResults ? res.querySelectorAll(".pg-results__grid > *") : main.children);
    };
    if (still() || out.hidden) return go();
    out.animate({ opacity: [1, 0] }, { duration: 150, easing: "linear" }).finished.then(go);
  }
  function setCount(screen, n) {
    var b = screen.querySelector(".pg-filter-count");
    if (!b) return;
    b.textContent = n; b.hidden = !n;
    if (n && !still()) b.animate({ scale: [0, 1.2, 1] }, { duration: 320, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
  }
  function openSection(section) {
    if (!section || !section.querySelector(".pg-hscroll > .bog-feature")) return;
    var screen = section.closest(".screen");
    var cards = section.querySelectorAll(".pg-hscroll > .bog-feature");
    setCount(screen, 1);
    swap(screen, true, function () {
      var grid = screen.querySelector(".pg-results__grid");
      grid.innerHTML = "";
      cards.forEach(function (c) { grid.appendChild(asSmall(c)); });
    });
  }
  function applyFilters(screen, n) {
    if (!n) return clearFilters(screen);
    setCount(screen, n);
    swap(screen, true, function () {
      // prototype results: the page's small offer cards, one of each picture
      var grid = screen.querySelector(".pg-results__grid"), seen = {};
      grid.innerHTML = "";
      screen.querySelectorAll('.bog-section-page .pg-hscroll > .bog-feature[data-size="small"]').forEach(function (c) {
        var src = (c.querySelector(".bog-feature__media img") || {}).src;
        if (grid.children.length >= 10 || seen[src]) return;
        seen[src] = 1; grid.appendChild(asSmall(c));
      });
    });
  }
  function clearFilters(screen) {
    setCount(screen, 0);
    if (!screen.querySelector(".pg-results").hidden) swap(screen, false);
  }
  document.addEventListener("click", function (e) {
    // the section's ყველა button and a tap on the end arrow open the same view
    var all = e.target.closest('.screen[data-page="offers"] .bog-section__header > .bog-btn, .screen[data-page="offers"] .pg-more .bog-icon-btn');
    if (all) { openSection(all.closest(".bog-section")); return; }
    var back = e.target.closest('.screen[data-page="offers"] .pg-nav-back');
    if (back) { clearFilters(back.closest(".screen")); return; }
    var sheetBtn = e.target.closest("#offers-filter [data-sheet-close].bog-btn, #offers-filter [data-filter-clear]");
    if (!sheetBtn) return;
    var screen = document.querySelector('.screen[data-page="offers"]');
    if (sheetBtn.hasAttribute("data-filter-clear")) return clearFilters(screen);
    var sheet = sheetBtn.closest(".bog-sheet");
    var n = sheet.querySelectorAll('.bog-chip[aria-pressed="true"]').length +
            sheet.querySelectorAll(".bog-select[data-value]:not([data-value=''])").length;
    applyFilters(screen, n);
  });

  // ---- Offers › offer page opens out of its card, like the App Store Today cards ----------------
  // The page is laid out full size; each frame it is moved and uniformly scaled onto a rect
  // (x, y, w, h, radius) and clipped to that rect's height, so it grows out of the card.
  // A copy of the card sits on top and fades out in the first third, so the hand-off is seamless.
  // Motion is a spring: open  response 0.5 s, damping 0.8 (a small overshoot);
  //                     close response 0.42 s, damping 0.9 (quick, barely settles past the card).
  // Drag the page down from its top to shrink it (to 85%, corners round to 32) and let go past
  // 120 px, or tap ×, or Escape, and it flies back into the card it came from.
  var OPEN = { response: 0.5, damping: 0.8 }, CLOSE = { response: 0.42, damping: 0.9 };
  var CARD_SEL = '.screen[data-page="offers"] .bog-feature:not([data-size="mini"])';
  var op = null;   // { root, page, scroll, dim, nav, clone, card, screen, rect, anim }

  // Damped spring solved in closed form from the elapsed time, so a dropped frame never slows it down
  function spring(cfg, from, to, v0, onFrame, onDone) {
    var w0 = 2 * Math.PI / cfg.response, z = cfg.damping, wd = w0 * Math.sqrt(1 - z * z);
    var x0 = from - to, B = ((v0 || 0) + z * w0 * x0) / wd;
    var t0 = performance.now(), id = 0, stopped = false;
    (function tick(now) {
      if (stopped) return;
      var t = Math.max(0, (now - t0) / 1000), env = Math.exp(-z * w0 * t);
      if (env * (Math.abs(x0) + Math.abs(B)) < 0.003) { onFrame(to); onDone && onDone(); return; }
      onFrame(to + env * (x0 * Math.cos(wd * t) + B * Math.sin(wd * t)));
      id = requestAnimationFrame(tick);
    })(t0);
    return { stop: function () { stopped = true; cancelAnimationFrame(id); } };
  }
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var clamp01 = function (t) { return Math.max(0, Math.min(1, t)); };
  function rectOf(el, screen) {
    var r = el.getBoundingClientRect(), s = screen.getBoundingClientRect();
    return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16 };
  }
  function full() { var s = op.screen.getBoundingClientRect(); return { x: 0, y: 0, w: s.width, h: s.height, r: 0 }; }
  function lerpRect(a, b, t) { return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t), r: Math.max(0, mix(a.r, b.r, t)) }; }

  // put the page (and the card copy) on rect R; t = how open it is (0 card … 1 page)
  // Choreography (t = how open: 0 card … 1 page), the same curve both ways:
  //   · the text below the photo is only there for t 0.45 → 0.85, so a closing page drops it
  //     straight away and only the photo + white sheet shrink back into the card
  //   · the photo's on-screen height goes from the card's photo height to 211 px
  //   · the card copy fades in over t 0.55 → 0.15, while the sheet is still big enough to read,
  //     so the card is back well before the motion ends
  function place(R, t) {
    var F = full(), sc = R.w / F.w, tt = clamp01(t);
    op.rect = R;
    op.page.style.transform = "translate(" + R.x + "px," + R.y + "px) scale(" + sc + ")";
    op.page.style.clipPath = "inset(0 0 " + Math.max(0, F.h - R.h / sc) + "px 0 round " + (R.r / sc) + "px)";
    op.hero.style.height = (mix(op.mediaH, HERO_H, tt) / sc) + "px";
    op.body.style.opacity = String(clamp01((t - 0.45) / 0.4));
    op.dim.style.opacity = String(tt * 0.35);
    op.nav.style.opacity = String(clamp01((t - 0.6) / 0.3));
    var cw = op.card.offsetWidth;
    // the copy only carries the card's text and badges: scaled evenly (never stretched), its photo
    // left out, because the page's own photo is the one that grows and shrinks
    op.clone.style.transform = "translate(" + R.x + "px," + R.y + "px) scale(" + (R.w / cw) + ")";
    op.clone.style.opacity = String(clamp01((0.45 - t) / 0.35));
    op.hero.style.setProperty("--pg-op-shade", String(tt));
  }
  var HERO_H = 211;

  function fill(card) {
    var q = function (sel) { return card.querySelector(sel); };
    var img = q(".bog-feature__media img"), logo = q(".bog-feature__info .bog-media-circle img");
    var title = (q(".bog-feature__title") || {}).textContent || "", cat = (q(".bog-feature__desc") || {}).textContent || "";
    var label = q(".bog-feature__offer-label");
    var hero = op.root.querySelector(".pg-op__hero-img");
    hero.src = img ? img.currentSrc || img.src : "";
    // crop the page photo exactly like the card's, so at card size the two are identical
    hero.style.objectPosition = "";
    if (img) {
      var m = img.parentNode.getBoundingClientRect(), ir = img.getBoundingClientRect();
      hero.style.objectPosition = img.hasAttribute("data-shift") && ir.height > m.height
        ? "50% " + ((m.top - ir.top) / (ir.height - m.height) * 100) + "%"
        : getComputedStyle(img).objectPosition;
    }
    op.root.querySelector(".pg-op__logo").src = logo ? logo.currentSrc || logo.src : "";
    op.root.querySelector("#pg-op-title").textContent = title;
    op.root.querySelector(".pg-op__more-title").textContent = title + "-ს სხვა შეთავაზებები";
    op.root.querySelector(".pg-op__cat").textContent = cat;
    var badge = op.root.querySelector(".pg-op__badge");
    badge.hidden = !label;
    if (label) {
      var map = { mr: "mr", plus: "plus", cashback: "cashback", sale: "discount" };
      badge.setAttribute("data-type", map[label.getAttribute("data-status")] || "other");
      badge.textContent = label.textContent;
    }
  }

  function openOffer(card) {
    var screen = card.closest(".screen"), root = screen.querySelector(".pg-op");
    if (!root || (op && op.anim)) return;
    op = { root: root, screen: screen, card: card, page: root.querySelector(".pg-op__page"), scroll: root.querySelector(".pg-op__scroll"),
           dim: root.querySelector(".pg-op__dim"), nav: root.querySelector(".pg-op__nav"),
           hero: root.querySelector(".pg-op__hero"), body: root.querySelector(".pg-op__body"),
           mediaH: (card.querySelector(".bog-feature__media") || card).offsetHeight };
    fill(card);
    op.clone = card.cloneNode(true);
    op.clone.removeAttribute("data-pressed");
    op.clone.removeAttribute("href");
    var cm = op.clone.querySelector(".bog-feature__media");
    if (cm) { cm.style.background = "transparent"; var ci = cm.querySelector("img"); if (ci) ci.style.visibility = "hidden"; }
    Object.assign(op.clone.style, { position: "absolute", left: "0", top: "0", margin: "0", width: card.offsetWidth + "px", height: card.offsetHeight + "px",
      transformOrigin: "0 0", pointerEvents: "none", scale: "1", transition: "none" });
    root.appendChild(op.clone);
    var from = rectOf(card, screen); from.r = 16;
    op.from = from;
    root.hidden = false;
    op.scroll.scrollTop = 0;
    screen.setAttribute("data-op-open", "");
    card.style.visibility = "hidden";
    var to = full();
    if (still()) { place(to, 1); return; }
    place(from, 0);
    op.anim = spring(OPEN, 0, 1, 0, function (t) { place(lerpRect(from, to, t), t); }, function () { op.anim = null; });
  }

  function closeOffer() {
    if (!op || op.closing) return;
    if (op.anim) op.anim.stop();
    op.closing = true;
    var from = op.rect || full(), st0 = op.scroll.scrollTop;
    var to = rectOf(op.card, op.screen); to.r = 16;
    var end = function () {
      op.card.style.visibility = "";
      op.clone.remove();
      op.root.hidden = true;
      op.page.style.transform = op.page.style.clipPath = "";
      op.hero.style.height = op.body.style.opacity = "";
      op.screen.removeAttribute("data-op-open");
      op = null;
    };
    if (still()) return end();
    op.anim = spring(CLOSE, 1, 0, 0, function (u) {
      // a scrolled page rolls back to the photo in the first quarter, while its text fades out
      op.scroll.scrollTop = st0 * clamp01((u - 0.75) / 0.25);
      place(lerpRect(to, from, u), u);
    }, end);
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-op-close]")) { e.preventDefault(); closeOffer(); return; }
    var card = e.target.closest(CARD_SEL);
    if (!card) return;
    e.preventDefault();
    card.removeAttribute("data-pressed");
    openOffer(card);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && op) closeOffer(); });
  // press feedback; a sideways drag of the row lets the card go
  document.addEventListener("pointerdown", function (e) {
    var card = e.target.closest && e.target.closest(CARD_SEL);
    if (!card) return;
    card.setAttribute("data-pressed", "");
    var x0 = e.clientX, y0 = e.clientY;
    var up = function () { card.removeAttribute("data-pressed"); off(); };
    var mv = function (ev) { if (Math.abs(ev.clientX - x0) > 6 || Math.abs(ev.clientY - y0) > 6) up(); };
    var off = function () { window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); window.removeEventListener("pointermove", mv); };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); window.addEventListener("pointermove", mv);
  });

  // drag down from the top of the page to dismiss
  var drag0 = null;
  function dragStart(y, target) {
    if (!op || op.anim || op.closing || !target.closest(".pg-op__page") || op.scroll.scrollTop > 0) return;
    drag0 = { y: y, on: false };
  }
  function dragMove(y, ev) {
    if (!drag0 || !op) return;
    var d = y - drag0.y;
    if (!drag0.on) { if (d < 6) { if (d < -6) drag0 = null; return; } drag0.on = true; drag0.y = y; d = 0; }
    if (ev.cancelable) ev.preventDefault();
    d = Math.max(0, d);
    var F = full(), p = clamp01(d / 240), sc = 1 - 0.15 * p;
    var w = F.w * sc, h = F.h * sc;
    place({ x: (F.w - w) / 2, y: (F.h - h) / 2 + d * 0.12, w: w, h: h, r: 32 * clamp01(d / 120) }, 1);
    drag0.d = d;
  }
  function dragEnd() {
    if (!drag0 || !op) { drag0 = null; return; }
    var d = drag0.d || 0, on = drag0.on; drag0 = null;
    if (!on) return;
    if (d > 120) return closeOffer();
    var from = op.rect, to = full();
    op.anim = spring(OPEN, 0, 1, 0, function (t) { place(lerpRect(from, to, t), 1); }, function () { op.anim = null; });
  }
  document.addEventListener("touchstart", function (e) { dragStart(e.touches[0].clientY, e.target); }, { passive: true });
  document.addEventListener("touchmove", function (e) { if (drag0) dragMove(e.touches[0].clientY, e); }, { passive: false });
  document.addEventListener("touchend", dragEnd);
  document.addEventListener("touchcancel", dragEnd);
  document.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse" && e.button === 0) dragStart(e.clientY, e.target); });
  window.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" && drag0) dragMove(e.clientY, e); });
  window.addEventListener("pointerup", function (e) { if (e.pointerType === "mouse") dragEnd(); });

  // ---- Timer tags that show hh:mm:ss (10:28:12) count down from it, one tick a second ----
  // Each tag gets its end time once (data-ends); copies of a card carry it, so they all show the same time.
  function tickTimers() {
    var now = Date.now();
    var pad = function (v) { return (v < 10 ? "0" : "") + v; };
    document.querySelectorAll('.bog-feature__tag[data-type="timer"]').forEach(function (tag) {
      var txt = tag.lastChild;
      if (!txt || txt.nodeType !== 3) return;
      if (!tag.dataset.ends) {
        if (!/^\d+:\d\d:\d\d$/.test(txt.nodeValue.trim())) return;   // "2 Days", "23:17" stay as they are
        var p = txt.nodeValue.trim().split(":").map(Number);
        tag.dataset.ends = now + ((p[0] * 60 + p[1]) * 60 + p[2]) * 1000;
      }
      var left = Math.max(0, Math.ceil((+tag.dataset.ends - now) / 1000));
      var val = pad(Math.floor(left / 3600)) + ":" + pad(Math.floor(left / 60) % 60) + ":" + pad(left % 60);
      if (txt.nodeValue !== val) txt.nodeValue = val;
    });
  }
  tickTimers();
  setInterval(tickTimers, 1000);

  // ---- Hide balance (the eye button): every money amount on the pages turns into bullets ------------
  // Like the bog-ui Amount's hidden state: each character of the number becomes a bullet (•, centred
  // on the line), so "2,418.00 ₾" → "•••••••• ₾". The bullets are spread evenly over the number's own
  // box, so the amount keeps its exact width and the currency never moves. The characters swap
  // one after another, left to right, 35 ms apart (each a 120 ms ease-out cross-fade; see pages.css).
  // Offer terms like "Max. 500 ₾" or "25%" are not balances and stay. The choice is kept for the
  // session, so every page opens the same way.
  var MONEY = /^[+\-]?\$?\d[\d, ]*[.,]\d{2}\s*[₾$€£]?(\s*\([\d.,]+%\))?$/;
  var BULLET_STEP = 35;
  function isHidden() { return document.documentElement.hasAttribute("data-pg-hidden"); }
  function moneyEls(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = w.nextNode())) {
      var p = n.parentElement;
      if (!p || p.closest(".bog-odo")) continue;
      var host = p.closest("[data-money]");
      if (host) { if (list.indexOf(host) < 0) list.push(host); continue; }
      if (!MONEY.test(n.nodeValue.trim())) continue;
      if (p.childNodes.length !== 1) {          // shares its parent with other content: give it its own span
        var sp = document.createElement("span");
        n.parentNode.insertBefore(sp, n); sp.appendChild(n); p = sp;
      }
      p.setAttribute("data-money", n.nodeValue.trim());
      list.push(p);
    }
    return list;
  }
  function moneyParts(real) {
    var m = /^(.*?)(\s*[₾$€£])$/.exec(real);
    return m ? { num: m[1], cur: m[2] } : { num: real, cur: "" };
  }
  // number → its characters stay in place (just fade), and a layer of bullets is laid over the same box,
  // spread evenly across it by CSS (flex, space-around). Nothing is measured, so it works on pages
  // that aren't on screen yet, and the width is always the number's own. The bullets are drawn by CSS
  // (::before), so the element's text stays the real amount.
  function moneyBoxes(el, real) {
    var p = moneyParts(real), box = document.createElement("span"), num = document.createElement("span"), dots = document.createElement("span");
    box.className = "pg-money__box";
    num.className = "pg-money__num";
    dots.className = "pg-money__dots";
    dots.setAttribute("aria-hidden", "true");
    p.num.split("").forEach(function (c, i) {
      var d = document.createElement("span"), dot = document.createElement("span");
      d.className = "pg-money__d"; d.textContent = c; d.style.setProperty("--i", i);
      dot.className = "pg-money__dot"; dot.style.setProperty("--i", i);
      num.appendChild(d); dots.appendChild(dot);
    });
    box.appendChild(num); box.appendChild(dots);
    // one wrapper, so a flex parent (the card's currency items) sees a single piece, as with plain text
    var wrap = document.createElement("span");
    wrap.appendChild(box);
    if (p.cur) wrap.appendChild(document.createTextNode(p.cur));
    el.textContent = "";
    el.appendChild(wrap);
    return num;
  }
  function setMoney(el, hide, animate) {
    var real = el.getAttribute("data-money");
    if (el._odo) { el._odo.remove(); el._odo = null; el.removeAttribute("data-odo"); }
    clearTimeout(el._hideT);                                          // a quick second tap wins
    var num = el.querySelector(".pg-money__num");
    var fresh = !num || num.textContent !== moneyParts(real).num;     // the value changed while hidden
    animate = animate && !still();
    if (hide) {
      if (el.hasAttribute("data-masked") && !fresh) return;
      if (fresh) { moneyBoxes(el, real); if (!animate) { el.setAttribute("data-masked", ""); return; } el.offsetWidth; }
      el.setAttribute("data-masked", "");                             // CSS swaps the characters in turn
      return;
    }
    if (!num && !el.hasAttribute("data-masked")) return;              // already plain
    if (!animate) { el.removeAttribute("data-masked"); el.textContent = real; return; }
    if (fresh) { moneyBoxes(el, real); el.setAttribute("data-masked", ""); el.offsetWidth; }
    el.removeAttribute("data-masked");
    // once every character is back, return to plain text (the account cards' odometer needs it)
    el._hideT = setTimeout(function () { if (!el.hasAttribute("data-masked")) el.textContent = real; },
      moneyParts(real).num.length * BULLET_STEP + 220);
  }
  function applyHidden(hide, animate) {
    if (hide) document.documentElement.setAttribute("data-pg-hidden", ""); else document.documentElement.removeAttribute("data-pg-hidden");
    document.querySelectorAll(".screen").forEach(function (sc) {
      moneyEls(sc).forEach(function (el) { setMoney(el, hide, animate && !sc.hidden); });
    });
    document.querySelectorAll("[data-hide-balance]").forEach(function (b) {
      b.setAttribute("aria-pressed", hide);
      b.setAttribute("aria-label", hide ? "Show balance" : "Hide balance");
      var ic = b.querySelector(".bog-icon");
      if (ic) { ic.setAttribute("data-icon", hide ? "eye" : "eye-hidden"); if (BOG.fixIcons) BOG.fixIcons(b); }
      if (animate && !still()) ic.animate({ scale: [1, 0.6, 1], opacity: [1, 0.4, 1] }, { duration: 260, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
    });
    try { sessionStorage.setItem("pg-hidden", hide ? "1" : ""); } catch (e) {}
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-hide-balance]");
    if (b) applyHidden(!isHidden(), true);
  });
  // pages built later (the preview) pick up the saved choice once they're in place
  function restoreHidden() { var on = false; try { on = !!sessionStorage.getItem("pg-hidden"); } catch (e) {} if (on) applyHidden(true, false); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(restoreHidden, 0); });
  else restoreHidden();

  // ---- Home › pull to refresh ---------------------------------------------------------------
  // At the top of the page, drag down (touch, mouse drag, or a trackpad scroll up) and the content
  // follows with resistance: y = 140 × (1 − e^(−d / 180)). Past 64 px it arms (a light haptic);
  // let go armed and it holds at 56 px while loading (1.4 s here, standing in for a real request),
  // then closes (300 ms, ease-out); the page itself stays as it is. Let go before 64 px and it just closes.
  //
  // The indicator lives in [data-ptr-slot]. To use a Lottie there, replace the spinner and listen to:
  //   ptr:pull    detail.progress 0–1 while dragging  → anim.goToAndStop(progress * anim.totalFrames, true)
  //   ptr:refresh released armed, loading starts     → anim.loop = true; anim.play()
  //   ptr:done    loading finished, closing          → anim.stop()
  // .pg-ptr also carries --ptr-p (progress) and data-state (pull | armed | loading | done).
  var PTR = { max: 140, k: 180, arm: 64, hold: 56, load: 1400, close: 300 };
  var ptr = null;   // { body, box, slot, y, d, armed, busy, tween }
  function ptrOf(body) {
    var box = body && body.querySelector(":scope > [data-ptr]");
    if (!box) return null;
    if (!body._ptr) body._ptr = { body: body, box: box, slot: box.querySelector("[data-ptr-slot]") || box, y: 0, d: 0, armed: false, busy: false };
    return body._ptr;
  }
  function ptrEmit(st, name, detail) { st.slot.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail || {} })); }
  function ptrSetY(st, y, state) {
    st.y = y;
    var p = Math.min(1, y / PTR.arm);
    st.body.style.setProperty("--ptr-y", y + "px");
    st.box.style.setProperty("--ptr-p", p);
    st.body.toggleAttribute("data-ptr-active", y > 0);
    if (state) st.box.setAttribute("data-state", state);
  }
  function ptrTween(st, to, dur, done) {
    cancelAnimationFrame(st.tween);
    var from = st.y, t0 = performance.now();
    if (still()) { ptrSetY(st, to); if (done) done(); return; }
    (function step(now) {
      var t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      ptrSetY(st, from + (to - from) * e);
      if (t < 1) st.tween = requestAnimationFrame(step); else if (done) done();
    })(t0);
    // frames can stall in a background tab: make sure it lands
    clearTimeout(st.landT);
    st.landT = setTimeout(function () { if (st.y !== to) { cancelAnimationFrame(st.tween); ptrSetY(st, to); if (done) done(); } }, dur + 120);
  }
  function ptrPull(st, d) {
    if (st.busy) return;
    cancelAnimationFrame(st.tween); clearTimeout(st.landT);
    st.d = Math.max(0, d);
    var y = PTR.max * (1 - Math.exp(-st.d / PTR.k)), armed = y >= PTR.arm;
    if (armed !== st.armed) {
      st.armed = armed;
      if (armed && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(8);
    }
    ptrSetY(st, y, armed ? "armed" : "pull");
    ptrEmit(st, "ptr:pull", { progress: Math.min(1, y / PTR.arm) });
  }
  function ptrRelease(st) {
    st.d = 0;                                   // the next pull starts from nothing
    if (st.busy || !st.y) return;
    if (!st.armed) { ptrTween(st, 0, PTR.close, function () { st.box.removeAttribute("data-state"); }); return; }
    st.busy = true; st.armed = false;
    st.box.setAttribute("data-state", "loading");
    ptrTween(st, PTR.hold, 200);
    ptrEmit(st, "ptr:refresh");
    setTimeout(function () {
      st.box.setAttribute("data-state", "done");
      ptrEmit(st, "ptr:done");
      ptrTween(st, 0, PTR.close, function () {
        st.busy = false;
        st.box.removeAttribute("data-state");
      });
    }, PTR.load);
  }
  // touch: a downward drag that starts with the page at its top
  var ptrTouch = null;
  document.addEventListener("touchstart", function (e) {
    var st = ptrOf(e.target.closest && e.target.closest(".screen__body"));
    ptrTouch = st && st.body.scrollTop <= 0 && !st.busy ? { st: st, x: e.touches[0].clientX, y: e.touches[0].clientY, on: false } : null;
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!ptrTouch) return;
    var dx = e.touches[0].clientX - ptrTouch.x, dy = e.touches[0].clientY - ptrTouch.y;
    if (!ptrTouch.on) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || ptrTouch.st.body.scrollTop > 0) { ptrTouch = null; return; }
      ptrTouch.on = true;
    }
    e.preventDefault();
    ptrPull(ptrTouch.st, dy);
  }, { passive: false });
  document.addEventListener("touchend", function () { if (ptrTouch && ptrTouch.on) ptrRelease(ptrTouch.st); ptrTouch = null; });
  document.addEventListener("touchcancel", function () { if (ptrTouch && ptrTouch.on) ptrRelease(ptrTouch.st); ptrTouch = null; });
  // mouse: same, with a drag
  var ptrMouse = null;
  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    var st = ptrOf(e.target.closest && e.target.closest(".screen__body"));
    ptrMouse = st && st.body.scrollTop <= 0 && !st.busy ? { st: st, x: e.clientX, y: e.clientY, on: false } : null;
  });
  window.addEventListener("pointermove", function (e) {
    if (!ptrMouse) return;
    var dx = e.clientX - ptrMouse.x, dy = e.clientY - ptrMouse.y;
    if (!ptrMouse.on) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) { ptrMouse = null; return; }
      ptrMouse.on = true;
    }
    e.preventDefault();
    ptrPull(ptrMouse.st, dy);
  });
  window.addEventListener("pointerup", function () { if (ptrMouse && ptrMouse.on) ptrRelease(ptrMouse.st); ptrMouse = null; });
  // a drag that turned into a pull isn't a tap on whatever it started on
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest(".screen__body"); if (b && b._ptr && b._ptr.y > 0) { e.preventDefault(); e.stopPropagation(); } }, true);
  // trackpad / wheel: scrolling up past the top pulls; a short pause lets go
  document.addEventListener("wheel", function (e) {
    var st = ptrOf(e.target.closest && e.target.closest(".screen__body"));
    if (!st || st.busy || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (st.body.scrollTop > 0 || (e.deltaY > 0 && !st.y)) return;
    e.preventDefault();
    ptrPull(st, st.d - e.deltaY * 0.6);
    clearTimeout(st.wheelT);
    st.wheelT = setTimeout(function () { ptrRelease(st); }, 150);
  }, { passive: false });

  // Nav bar background: shown only while content is scrolled under the nav bar
  // (sets data-scrolled on the .screen; the fade itself is .screen__top::before in pages.css)
  document.addEventListener("scroll", function (e) {
    var body = e.target;
    if (!body.classList || !body.classList.contains("screen__body")) return;
    var screen = body.closest(".screen");
    if (!screen) return;
    var k = Math.min(1, Math.max(0, body.scrollTop / 16));   // nav background, tied to the scroll
    screen.style.setProperty("--_nav", k);
    screen.toggleAttribute("data-scrolled", k > 0);
  }, true);

  // Character (Aiko) nav button: plays the Lottie in data-lottie with lottie-web.
  // Until the animation is ready (or if the file or player can't load) the still picture stays.
  var LOTTIE_SRC = "https://cdn.jsdelivr.net/npm/lottie-web@5.12.2/build/player/lottie_light.min.js";
  var lottieReady = null;
  function loadLottie() {
    if (window.lottie) return Promise.resolve(window.lottie);
    if (!lottieReady) lottieReady = new Promise(function (ok, fail) {
      var s = document.createElement("script");
      s.src = LOTTIE_SRC; s.async = true;
      s.onload = function () { ok(window.lottie); };
      s.onerror = fail;
      document.head.appendChild(s);
    });
    return lottieReady;
  }
  function characters(root) {
    [].forEach.call((root || document).querySelectorAll(".pg-mascot__pic[data-lottie]:not([data-lottie-on])"), function (box) {
      box.setAttribute("data-lottie-on", "");
      var url = new URL(box.getAttribute("data-lottie"), document.baseURI).href;   // pages and the previews share one folder
      Promise.all([loadLottie(), fetch(url).then(function (r) { if (!r.ok) throw r; return r.json(); })])
        .then(function (res) {
          var holder = document.createElement("span");
          holder.className = "pg-mascot__anim";
          box.appendChild(holder);
          var anim = res[0].loadAnimation({ container: holder, renderer: "svg", loop: true, autoplay: !still(), animationData: res[1],
            rendererSettings: { preserveAspectRatio: "xMidYMid meet" } });
          anim.addEventListener("DOMLoaded", function () { box.setAttribute("data-playing", ""); });
        })
        .catch(function () { /* keep the still picture */ });
    });
  }
  document.addEventListener("DOMContentLoaded", function () { characters(document); });
  // pages built later (index.html / app.html import them) are picked up on the next frame
  var charQueued = false;
  new MutationObserver(function () {
    if (charQueued) return; charQueued = true;
    requestAnimationFrame(function () { charQueued = false; characters(document); });
  }).observe(document.documentElement, { childList: true, subtree: true });

  window.BOGPages = { pageIn: pageIn, pageSwitch: pageSwitch, clear: clear, stories: stories, STEP: STEP };

  // Standalone page: play the load once the page is on screen
  document.addEventListener("DOMContentLoaded", function () {
    if (document.documentElement.hasAttribute("data-preview")) return;
    stories();
    var page = document.querySelector(".screen");
    if (page) requestAnimationFrame(function () { pageIn(page); });
  });
})();
