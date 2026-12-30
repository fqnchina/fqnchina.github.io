(function () {
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setPos(card, value) {
    var pos = Math.max(0, Math.min(100, value));
    var stage = card.querySelector(".ba-stage");
    var range = card.querySelector(".ba-range");
    stage.style.setProperty("--pos", pos + "%");
    if (range && Number(range.value) !== pos) range.value = String(pos);
    card.dataset.pos = String(pos);
    if (stage.getAttribute("role") === "slider") stage.setAttribute("aria-valuenow", String(Math.round(pos)));
  }

  function posFromEvent(stage, event) {
    var rect = stage.getBoundingClientRect();
    if (!rect.width) return 50;
    return ((event.clientX - rect.left) / rect.width) * 100;
  }

  function sweep(card) {
    if (card.dataset.swept === "1") return;
    card.dataset.swept = "1";
    if (reduceMotion) {
      setPos(card, 50);
      return;
    }
    var start = null;
    var duration = 1600;
    function frame(now) {
      if (start === null) start = now;
      var t = Math.min(1, (now - start) / duration);
      var pos;
      if (t < 0.35) pos = 50 + (30 - 50) * (t / 0.35);
      else if (t < 0.7) pos = 30 + (70 - 30) * ((t - 0.35) / 0.35);
      else pos = 70 + (50 - 70) * ((t - 0.7) / 0.3);
      setPos(card, pos);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function bind(card) {
    var stage = card.querySelector(".ba-stage");
    var range = card.querySelector(".ba-range");
    var dragging = false;
    var pointerId = null;
    var startX = 0;
    var startY = 0;
    var decided = false;
    var horizontal = false;

    setPos(card, 50);
    stage.tabIndex = 0;
    stage.setAttribute("role", "slider");
    stage.setAttribute("aria-valuemin", "0");
    stage.setAttribute("aria-valuemax", "100");
    stage.setAttribute("aria-valuenow", "50");
    stage.setAttribute("aria-label", range.getAttribute("aria-label") || "Compare images");

    range.addEventListener("input", function () {
      card.dataset.swept = "1";
      setPos(card, Number(range.value));
    });

    stage.addEventListener("keydown", function (event) {
      var current = Number(card.dataset.pos || 50);
      var next = current;
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = current - 4;
      else if (event.key === "ArrowRight" || event.key === "ArrowUp") next = current + 4;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = 100;
      else return;
      event.preventDefault();
      card.dataset.swept = "1";
      setPos(card, next);
      stage.setAttribute("aria-valuenow", String(Math.round(Number(card.dataset.pos))));
    });

    stage.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragging = true;
      decided = event.pointerType === "mouse";
      horizontal = decided;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      card.dataset.swept = "1";
      if (decided) {
        stage.setPointerCapture(pointerId);
        setPos(card, posFromEvent(stage, event));
      }
    });

    stage.addEventListener("pointermove", function (event) {
      if (!dragging || event.pointerId !== pointerId) return;
      var dx = event.clientX - startX;
      var dy = event.clientY - startY;
      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        decided = true;
        horizontal = Math.abs(dx) > Math.abs(dy);
        if (!horizontal) {
          dragging = false;
          return;
        }
        stage.setPointerCapture(pointerId);
      }
      if (!horizontal) return;
      event.preventDefault();
      setPos(card, posFromEvent(stage, event));
    });

    function endDrag(event) {
      if (event.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
    }
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
  }

  function init() {
    var cards = Array.prototype.slice.call(document.querySelectorAll("[data-ba]"));
    cards.forEach(bind);
    if (!("IntersectionObserver" in window)) {
      cards.forEach(sweep);
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          sweep(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.45 });
    cards.forEach(function (card) { observer.observe(card); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
