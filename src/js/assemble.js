(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.assembleCustom = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function cleanFrag(s) {
    return String(s == null ? "" : s).trim().replace(/^[，,。！？、；：\s]+/, "").replace(/[，,。！？、；：\s]+$/, "").trim();
  }

  function pick(arr, idx) {
    if (!arr || !arr.length) return "";
    var n = ((idx % arr.length) + arr.length) % arr.length;
    return arr[n];
  }

  function formatSalu(name) {
    name = String(name || "").trim().replace(/[，,。！？\s]+$/, "");
    return name ? name + "，" : "";
  }

  function assembleCustom(cust, opts, salt) {
    salt = salt || 0;
    var name = String(opts.name || "").trim();
    var fact = String(opts.fact || "").trim().replace(/^[，,。\s]+|[，,。\s]+$/g, "");
    var rel = opts.rel || "boss";
    var sit = opts.sit || "reply4";
    var tone = opts.tone || "steady";
    var v = opts.variant || 0;

    var openers = (cust.openers && cust.openers[rel + "." + sit]) || (cust.openers && cust.openers[rel + ".init"]) || [];
    var bridges = (cust.bridges && cust.bridges[rel + "." + tone]) || [];
    var closers = (cust.closers && cust.closers[rel + "." + tone]) || [];
    var facts = (cust.factTemplates && cust.factTemplates[rel]) || [];

    // stride choices per variant so the 3 cards differ meaningfully
    var oIdx = v * 2 + salt * 3;
    var bIdx = v + salt * 2 + 1;
    var cIdx = v + salt;
    var fIdx = v + salt;

    var oRaw = String(pick(openers, oIdx));
    var opener;
    if (oRaw.indexOf("{salu}") !== -1) {
      opener = oRaw.replace(/\{salu\}/g, formatSalu(name));
    } else {
      opener = (name ? formatSalu(name) : "") + oRaw;
    }

    var parts = [opener];
    if (fact && facts.length) {
      var fRaw = String(pick(facts, fIdx)).replace(/\{fact\}/g, fact);
      if (fRaw.indexOf("{salu}") !== -1) fRaw = fRaw.replace(/\{salu\}/g, "");
      parts.push(fRaw);
    }
    parts.push(String(pick(bridges, bIdx)));
    parts.push(String(pick(closers, cIdx)));

    var sentences = parts.map(cleanFrag).filter(function (s) { return s.length > 0; });
    return sentences.join("。") + "。";
  }

  return assembleCustom;
});
