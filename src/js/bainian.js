(function () {
  "use strict";

  function init() {
    var scopeRoot = document.querySelector("[data-wish-scope]");
    if (!scopeRoot) return;

    var search = document.getElementById("wish-search");
    var tagChips = document.querySelectorAll(".chip[data-tag]");
    var secBlocks = Array.prototype.slice.call(scopeRoot.querySelectorAll("[data-scene-section]"));
    var activeTag = "all";

    function matches(card, q) {
      var tag = card.getAttribute("data-tag") || "";
      var hay = ((card.getAttribute("data-short") || "") + " " + (card.getAttribute("data-long") || "") + " " + tag + " " + (card.getAttribute("data-scene-name") || "")).toLowerCase();
      return (activeTag === "all" || tag === activeTag) && (!q || hay.indexOf(q) !== -1);
    }

    function applyFilter() {
      var q = search ? search.value.trim().toLowerCase() : "";
      var shown = 0;

      if (secBlocks.length > 1) {
        // hub page: per-section fold (data-fold), bypassed by search or tag filter
        secBlocks.forEach(function (sec) {
          var list = sec.querySelector(".wish-list");
          var cards = Array.prototype.slice.call(sec.querySelectorAll(".wish-card[data-short]"));
          var mTotal = 0, mVis = 0;
          var foldN = list && list.getAttribute("data-fold") ? parseInt(list.getAttribute("data-fold"), 10) : 0;
          var exp = list ? list.hasAttribute("data-expanded") : false;
          var foldOn = foldN && !q && activeTag === "all" && !exp;
          cards.forEach(function (c) {
            var m = matches(c, q);
            if (m) mTotal++;
            var show = m && (!foldOn || mVis < foldN);
            if (show) mVis++;
            c.classList.toggle("hidden", !show);
          });
          sec.classList.toggle("hidden", mTotal === 0);
          shown += mVis;
          var btn = sec.querySelector("[data-expand-sec]");
          if (btn) {
            btn.classList.toggle("hidden", !foldN || mTotal <= foldN || !!q || activeTag !== "all");
            btn.textContent = exp ? "收起 ▴" : ("展开本类全部 " + mTotal + " 条 ▾");
          }
        });
      } else {
        // single scene detail page: one list with optional data-fold
        var list = scopeRoot.querySelector(".wish-list[data-fold]") || scopeRoot.querySelector(".wish-list");
        var foldN1 = list && list.getAttribute("data-fold") ? parseInt(list.getAttribute("data-fold"), 10) : 0;
        var exp1 = list ? list.hasAttribute("data-expanded") : true;
        var foldOn1 = foldN1 && !q && activeTag === "all" && !exp1;
        var mCount = 0, vCount = 0;
        Array.prototype.forEach.call(scopeRoot.querySelectorAll(".wish-card[data-short]"), function (card) {
          var m = matches(card, q);
          if (m) mCount++;
          var show = m && (!foldOn1 || vCount < foldN1);
          if (show) vCount++;
          card.classList.toggle("hidden", !show);
        });
        shown = vCount;
        var wfb = document.getElementById("wish-fold-btn");
        if (wfb) {
          wfb.classList.toggle("hidden", !(foldN1 && mCount > foldN1 && !q && activeTag === "all"));
          wfb.textContent = exp1 ? "收起文案 ▴" : ("展开全部 " + mCount + " 条文案 ▾");
        }
      }

      var cnt = document.getElementById("wish-count");
      if (cnt) cnt.textContent = String(shown);
      var empty = document.getElementById("wish-empty");
      if (empty) empty.classList.toggle("hidden", shown > 0);
    }

    if (search) search.addEventListener("input", applyFilter);
    Array.prototype.forEach.call(tagChips, function (chip) {
      chip.addEventListener("click", function () {
        activeTag = chip.getAttribute("data-tag");
        Array.prototype.forEach.call(tagChips, function (c) { c.classList.toggle("active", c === chip); });
        applyFilter();
      });
    });

    scopeRoot.addEventListener("click", function (e) {
      var sb = e.target.closest("[data-expand-sec]");
      if (sb) {
        var sec = sb.closest("[data-scene-section]");
        var list = sec && sec.querySelector(".wish-list");
        if (!list) return;
        if (list.hasAttribute("data-expanded")) list.removeAttribute("data-expanded");
        else list.setAttribute("data-expanded", "1");
        applyFilter();
      }
    });

    var wfb = document.getElementById("wish-fold-btn");
    if (wfb) {
      wfb.addEventListener("click", function () {
        var list = scopeRoot.querySelector(".wish-list[data-fold]");
        if (!list) return;
        if (list.hasAttribute("data-expanded")) list.removeAttribute("data-expanded");
        else list.setAttribute("data-expanded", "1");
        applyFilter();
      });
    }

    applyFilter();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
