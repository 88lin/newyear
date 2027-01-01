(function () {
  "use strict";

  function init() {
    var listWrap = document.querySelector("[data-wish-scope]");
    if (!listWrap) return;
    var search = document.getElementById("wish-search");
    var chips = document.querySelectorAll(".chip[data-tag]");
    var activeTag = "all";

    function apply() {
      var q = search ? search.value.trim().toLowerCase() : "";
      var cards = listWrap.querySelectorAll(".wish-card[data-short]");
      var shown = 0;
      Array.prototype.forEach.call(cards, function (card) {
        var tag = card.getAttribute("data-tag") || "";
        var hay = ((card.getAttribute("data-short") || "") + " " + (card.getAttribute("data-long") || "") + " " + tag + " " + (card.getAttribute("data-scene-name") || "")).toLowerCase();
        var okTag = activeTag === "all" || tag === activeTag;
        var okQ = !q || hay.indexOf(q) !== -1;
        var vis = okTag && okQ;
        card.classList.toggle("hidden", !vis);
        if (vis) shown++;
      });

      // hide empty scene sections if grouped
      var sections = listWrap.querySelectorAll("[data-scene-section]");
      Array.prototype.forEach.call(sections, function (sec) {
        var any = sec.querySelectorAll(".wish-card:not(.hidden)").length > 0;
        sec.classList.toggle("hidden", !any);
      });

      var cnt = document.getElementById("wish-count");
      if (cnt) cnt.textContent = String(shown);
      var empty = document.getElementById("wish-empty");
      if (empty) empty.classList.toggle("hidden", shown > 0);
    }

    if (search) search.addEventListener("input", apply);
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        activeTag = chip.getAttribute("data-tag");
        Array.prototype.forEach.call(chips, function (c) { c.classList.toggle("active", c === chip); });
        apply();
      });
    });

    // copy all visible in view (for bulk reference, max 20)
    var copyAll = document.getElementById("btn-copy-visible");
    if (copyAll) {
      copyAll.addEventListener("click", function () {
        var vis = listWrap.querySelectorAll(".wish-card:not(.hidden) .wish-text");
        var arr = [];
        Array.prototype.forEach.call(vis, function (p, i) {
          if (i < 30 && p.textContent.trim()) arr.push((i + 1) + ". " + p.textContent.trim());
        });
        if (arr.length) window.YS.copy(arr.join("\n"), "已复制当前筛选出的 " + arr.length + " 条文案");
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
