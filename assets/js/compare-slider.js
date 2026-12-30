(function () {
  var reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var cards = [];
  var visible = typeof WeakSet === "function" ? new WeakSet() : null;
  var visibleCount = 0;
  var rafId = 0;
  var startTime = 0;

  var MIN = 10;
  var MAX = 90;
  var PAUSE = 450;
  var SWEEP = 2050;
  var CYCLE = PAUSE + SWEEP + PAUSE + SWEEP;

  function reduced() {
    return !!(reduceQuery && reduceQuery.matches);
  }

  function setPos(card, value) {
    var pos = Math.max(0, Math.min(100, value));
    var stage = card.querySelector(".ba-stage");
    if (stage) stage.style.setProperty("--pos", pos + "%");
    card.dataset.pos = String(pos);
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function posAt(elapsed) {
    var t = elapsed % CYCLE;
    if (t < PAUSE) return MIN;
    t -= PAUSE;
    if (t < SWEEP) return MIN + (MAX - MIN) * easeInOut(t / SWEEP);
    t -= SWEEP;
    if (t < PAUSE) return MAX;
    t -= PAUSE;
    return MAX - (MAX - MIN) * easeInOut(t / SWEEP);
  }

  function isVisible(card) {
    return visible ? visible.has(card) : card.dataset.visible === "1";
  }

  function setVisible(card, on) {
    var was = isVisible(card);
    if (visible) {
      if (on) visible.add(card);
      else visible.delete(card);
    }
    card.dataset.visible = on ? "1" : "0";
    if (on && !was) visibleCount += 1;
    if (!on && was) visibleCount -= 1;
  }

  function frame(now) {
    rafId = 0;
    if (reduced() || visibleCount <= 0) return;
    if (!startTime) startTime = now;
    var pos = posAt(now - startTime);
    for (var i = 0; i < cards.length; i++) {
      if (isVisible(cards[i])) setPos(cards[i], pos);
    }
    rafId = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (reduced() || rafId || visibleCount <= 0) return;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function applyMotionPreference() {
    if (reduced()) {
      stopLoop();
      cards.forEach(function (card) { setPos(card, 50); });
      return;
    }
    startLoop();
  }

  function bind(card) {
    var stage = card.querySelector(".ba-stage");
    if (!stage) return;
    stage.removeAttribute("tabindex");
    stage.removeAttribute("role");
    stage.setAttribute("role", "img");
    var label = card.getAttribute("data-compare-label") || "Before and after comparison";
    stage.setAttribute("aria-label", label);
    setPos(card, reduced() ? 50 : MIN);
    cards.push(card);
  }

  function init() {
    cards = [];
    visibleCount = 0;
    Array.prototype.forEach.call(document.querySelectorAll("[data-ba]"), bind);
    if (!cards.length) return;

    if (reduced() || !("IntersectionObserver" in window)) {
      if (reduced()) {
        cards.forEach(function (card) { setPos(card, 50); });
      } else {
        cards.forEach(function (card) { setVisible(card, true); });
        startLoop();
      }
    } else {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          setVisible(entry.target, entry.isIntersecting);
        });
        if (visibleCount > 0) startLoop();
        else stopLoop();
      }, { threshold: 0.2 });
      cards.forEach(function (card) { observer.observe(card); });
    }

    if (reduceQuery) {
      if (reduceQuery.addEventListener) reduceQuery.addEventListener("change", applyMotionPreference);
      else if (reduceQuery.addListener) reduceQuery.addListener(applyMotionPreference);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
