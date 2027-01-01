(function () {
  "use strict";

  function init() {
    var root = document.getElementById("customizer");
    if (!root || !window.PLUS_DATA || !window.assembleCustom) return;
    var cust = window.PLUS_DATA.customizer;
    if (!cust) return;

    var state = { rel: "boss", sit: "reply4", tone: "steady" };
    var salt = 0;
    var nameInput = document.getElementById("cust-name");
    var factInput = document.getElementById("cust-fact");
    var out = document.getElementById("cust-results");
    var tints = ["blue", "lav", "teal"];
    var labels = ["A", "B", "C"];

    // sync initial state from active chips if present
    var aRel = root.querySelector("[data-rel].active");
    if (aRel) state.rel = aRel.getAttribute("data-rel");
    var aSit = root.querySelector("[data-sit].active");
    if (aSit) state.sit = aSit.getAttribute("data-sit");
    var aTone = root.querySelector("[data-tone].active");
    if (aTone) state.tone = aTone.getAttribute("data-tone");

    function render() {
      if (!out) return;
      var name = nameInput ? nameInput.value.trim() : "";
      var fact = factInput ? factInput.value.trim() : "";
      var html = "";
      for (var v = 0; v < 3; v++) {
        var text = window.assembleCustom(cust, { rel: state.rel, sit: state.sit, tone: state.tone, name: name, fact: fact, variant: v }, salt);
        var rawEsc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
        var tip = (name ? "称呼已代入「" + name.replace(/</g, "&lt;") + "」" : "可在上方填称呼") + " · " + (fact ? "已嵌入你写的具体小事" : "填一件今年的小事会更走心") + " · 约 " + text.length + " 字";
        html +=
          '<article class="wish-card" data-t="' + tints[v] + '" data-short="' + rawEsc + '" data-long="' + rawEsc + '" data-tag="定制">' +
          '<div class="wish-top"><span class="wish-tag">定制版本 ' + labels[v] + '</span><span class="wish-idx">0' + (v + 1) + '</span></div>' +
          '<p class="wish-text">' + text.replace(/</g, "&lt;") + "</p>" +
          '<div class="wish-tip">' + tip + "</div>" +
          '<div class="wish-actions">' +
          '<button type="button" class="btn btn-blue btn-sm" data-act="copy">复制</button>' +
          '<button type="button" class="btn btn-white btn-sm" data-act="card">生成福卡</button>' +
          '<span class="wish-words">' + text.length + " 字</span>" +
          "</div></article>";
      }
      out.innerHTML = html;
    }

    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rel], [data-sit], [data-tone], #cust-shuffle");
      if (!b || !root.contains(b)) return;
      if (b.id === "cust-shuffle") {
        salt++;
        render();
        return;
      }
      if (b.hasAttribute("data-rel")) {
        state.rel = b.getAttribute("data-rel");
        Array.prototype.forEach.call(root.querySelectorAll("[data-rel]"), function (x) { x.classList.toggle("active", x === b); });
      } else if (b.hasAttribute("data-sit")) {
        state.sit = b.getAttribute("data-sit");
        Array.prototype.forEach.call(root.querySelectorAll("[data-sit]"), function (x) { x.classList.toggle("active", x === b); });
      } else if (b.hasAttribute("data-tone")) {
        state.tone = b.getAttribute("data-tone");
        Array.prototype.forEach.call(root.querySelectorAll("[data-tone]"), function (x) { x.classList.toggle("active", x === b); });
      }
      salt = 0;
      render();
    });

    var timer = null;
    function onInput() {
      clearTimeout(timer);
      timer = setTimeout(function () { salt = 0; render(); }, 80);
    }
    if (nameInput) nameInput.addEventListener("input", onInput);
    if (factInput) factInput.addEventListener("input", onInput);

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
