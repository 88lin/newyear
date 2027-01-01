(function () {
  "use strict";

  function init() {
    var scopeRoot = document.querySelector("[data-wish-scope]");
    if (!scopeRoot) return;

    var search = document.getElementById("wish-search");
    var tagChips = document.querySelectorAll(".chip[data-tag]");
    var sceneTabs = document.querySelectorAll(".scene-tab[data-jump-scene]");
    var hasTabs = sceneTabs.length > 0;
    var blocks = Array.prototype.slice.call(scopeRoot.querySelectorAll(hasTabs ? "[data-scene-block]" : "[data-scene-section]"));
    var activeTag = "all";
    var activeScene = "all";

    function cardMatches(card, q) {
      var tag = card.getAttribute("data-tag") || "";
      var hay = ((card.getAttribute("data-short") || "") + " " + (card.getAttribute("data-long") || "") + " " + tag + " " + (card.getAttribute("data-scene-name") || "")).toLowerCase();
      return (activeTag === "all" || tag === activeTag) && (!q || hay.indexOf(q) !== -1);
    }

    function applyFilter() {
      var q = search ? search.value.trim().toLowerCase() : "";
      var shown = 0;

      if (hasTabs) {
        blocks.forEach(function (blk) {
          var inScene = activeScene === "all" || blk.getAttribute("data-scene-block") === activeScene;
          var cards = blk.querySelectorAll(".wish-card[data-short]");
          var visInBlk = 0;
          Array.prototype.forEach.call(cards, function (card) {
            var vis = cardMatches(card, q);
            card.classList.toggle("hidden", !vis);
            if (vis) visInBlk++;
          });
          var showBlk = inScene && visInBlk > 0;
          blk.classList.toggle("hidden", !showBlk);
          var cntEl = blk.querySelector("[data-blk-visible]");
          if (cntEl) cntEl.textContent = String(inScene ? visInBlk : 0);
          if (inScene) shown += visInBlk;
        });
      } else {
        var cards = scopeRoot.querySelectorAll(".wish-card[data-short]");
        Array.prototype.forEach.call(cards, function (card) {
          var vis = cardMatches(card, q);
          card.classList.toggle("hidden", !vis);
          if (vis) shown++;
        });
        if (blocks.length > 1) {
          blocks.forEach(function (blk) {
            var any = blk.querySelectorAll(".wish-card:not(.hidden)").length > 0;
            blk.classList.toggle("hidden", !any);
          });
        }
      }

      var cnt = document.getElementById("wish-count");
      if (cnt) cnt.textContent = String(shown);
      var empty = document.getElementById("wish-empty");
      if (empty) empty.classList.toggle("hidden", shown > 0);
    }

    if (search) search.addEventListener("input", function () {
      if (hasTabs && search.value.trim()) {
        activeScene = "all";
        Array.prototype.forEach.call(sceneTabs, function (t) {
          t.classList.toggle("active", t.getAttribute("data-jump-scene") === "all");
        });
      }
      applyFilter();
    });

    Array.prototype.forEach.call(tagChips, function (chip) {
      chip.addEventListener("click", function () {
        activeTag = chip.getAttribute("data-tag");
        Array.prototype.forEach.call(tagChips, function (c) { c.classList.toggle("active", c === chip); });
        applyFilter();
      });
    });

    Array.prototype.forEach.call(sceneTabs, function (tab) {
      tab.addEventListener("click", function () {
        activeScene = tab.getAttribute("data-jump-scene") || "all";
        Array.prototype.forEach.call(sceneTabs, function (t) { t.classList.toggle("active", t === tab); });
        applyFilter();
      });
    });

    var copyAll = document.getElementById("btn-copy-visible");
    if (copyAll) {
      copyAll.addEventListener("click", function () {
        var vis = scopeRoot.querySelectorAll(".wish-card:not(.hidden) .wish-text");
        var arr = [];
        Array.prototype.forEach.call(vis, function (p, i) { if (i < 30 && p.textContent.trim()) arr.push((i + 1) + ". " + p.textContent.trim()); });
        if (arr.length) window.YS.copy(arr.join("\n"), "已复制当前筛选出的 " + arr.length + " 条文案");
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
