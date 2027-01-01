(function () {
  "use strict";

  function initDeck(deck) {
    var cards = Array.prototype.slice.call(deck.querySelectorAll(".dcard"));
    var n = cards.length;
    if (!n) return;
    var cur = 0;
    var dotsWrap = deck.querySelector(".deck__dots");
    var hintEl = deck.querySelector("[data-deck-hint]");

    if (dotsWrap) {
      dotsWrap.innerHTML = cards.map(function (_, i) {
        return '<button type="button" data-dot="' + i + '"' + (i === 0 ? ' data-on="1"' : "") + ' aria-label="第 ' + (i + 1) + ' 张卡"></button>';
      }).join("");
    }

    function render() {
      cards.forEach(function (c, i) {
        c.setAttribute("data-slot", String((i - cur + n) % n));
      });
      if (dotsWrap) {
        Array.prototype.forEach.call(dotsWrap.querySelectorAll("button"), function (b, i) {
          if (i === cur) b.setAttribute("data-on", "1");
          else b.removeAttribute("data-on");
        });
      }
    }

    deck.addEventListener("click", function (e) {
      var arrow = e.target.closest("[data-deck-step]");
      if (arrow) {
        var d = parseInt(arrow.getAttribute("data-deck-step"), 10) || 1;
        cur = (cur + d + n) % n;
        render();
        return;
      }
      var dot = e.target.closest("[data-dot]");
      if (dot) {
        cur = parseInt(dot.getAttribute("data-dot"), 10) || 0;
        render();
      }
    });

    // swipe on touch
    var stack = deck.querySelector(".deck__stack");
    if (stack) {
      var sx = 0;
      stack.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
      stack.addEventListener("touchend", function (e) {
        var dx = e.changedTouches[0].clientX - sx;
        if (Math.abs(dx) > 48) {
          cur = (cur + (dx < 0 ? 1 : -1) + n) % n;
          render();
        }
      }, { passive: true });
    }
    render();
  }

  function init() {
    var decks = document.querySelectorAll(".deck");
    Array.prototype.forEach.call(decks, initDeck);

    var railLinks = Array.prototype.slice.call(document.querySelectorAll(".left-rail a"));
    if (railLinks.length) {
      function spy() {
        var curId = railLinks[0].getAttribute("href").slice(1);
        railLinks.forEach(function (a) {
          var sec = document.getElementById(a.getAttribute("href").slice(1));
          if (sec && sec.getBoundingClientRect().top <= 180) curId = sec.id;
        });
        railLinks.forEach(function (a) {
          a.classList.toggle("active", a.getAttribute("href") === "#" + curId);
        });
      }
      window.addEventListener("scroll", spy, { passive: true });
      spy();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
