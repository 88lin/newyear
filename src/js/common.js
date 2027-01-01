(function () {
  "use strict";

  // Classic templates use local system serif (instant, zero download); glaze templates use local Smiley Display webfont
  var SERIF = '"STZhongsong", "Songti SC", "SimSun", serif';
  var SANS = '"PingFang SC", "Microsoft YaHei", -apple-system, sans-serif';
  var DISPLAY = '"Smiley Display", "PingFang SC", "Microsoft YaHei", sans-serif';

  var CINNABAR = "#b43227";
  var GOLD = "#ad8741";
  var GOLD_LIGHT = "#efd3a1";
  var PAPER = "#f5efe3";
  var PAPER_LIGHT = "#faf6ee";
  var INK = "#161c33";
  var MUTED = "#66708d";
  var BRAND_BLUE = "#1d4ed8";

  var toastTimer = null;
  function toast(msg, ms) {
    var el = document.getElementById("ys-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "ys-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, ms || 2400);
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (e) {}
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copy(text, msg) {
    text = String(text == null ? "" : text);
    if (!text) { toast("没有可复制的内容"); return Promise.resolve(false); }
    var done = function (ok) {
      toast(ok ? (msg || "已复制，去微信粘贴吧") : "复制受限，请长按文字手动复制");
      return ok;
    };
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return done(true); }, function () { return done(legacyCopy(text)); });
    }
    return Promise.resolve(done(legacyCopy(text)));
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function formatWish(raw, name, withSalutation, me) {
    var text = String(raw || "");
    name = (name || "").trim();
    me = (me || "").trim();
    var hadNameVar = text.indexOf("{name}") !== -1;

    if (hadNameVar) {
      if (name) {
        text = text.replace(/\{name\}(?!\s*[，,！!：:；;])/g, name + "，");
        text = text.replace(/\{name\}/g, name);
      } else {
        text = text.replace(/\{name\}/g, "");
      }
    }
    text = text.replace(/\{me\}\s*敬上[。！!]?/g, me ? (me + " 敬上") : "");
    text = text.replace(/\s*\{me\}\s*/g, me ? (" " + me) : "");
    text = text.replace(/[ \t]+/g, " ").replace(/\s+([，。！？；：、])/g, "$1").trim();
    text = text.replace(/^[，,、：:\s]+/, "").replace(/[，,、\s]+$/, "");
    if (text && !/[。！？!?…~]$/.test(text)) text += "。";
    if (name && !hadNameVar && withSalutation !== false) text = name + "，" + text;
    return text;
  }

  function closeModalNode(mask) {
    if (!mask) return;
    mask.classList.remove("show");
    setTimeout(function () { if (mask.parentNode) mask.parentNode.removeChild(mask); }, 180);
    document.body.style.overflow = "";
  }

  // Global Escape closes top modal (bound to document so it works regardless of focus)
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var m = document.getElementById("ys-modal");
    if (!m) return;
    closeModalNode(m);
  });

  function openImageModal(src, title, hint) {
    var old = document.getElementById("ys-modal");
    if (old) old.parentNode.removeChild(old);
    var mask = document.createElement("div");
    mask.className = "modal-mask";
    mask.id = "ys-modal";
    mask.innerHTML =
      '<div class="modal-body" role="dialog" aria-modal="true">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px">' +
      '<strong style="font-size:16px">' + esc(title || "保存图片") + "</strong>" +
      '<button type="button" class="btn btn-white btn-sm" data-close="1">关闭 ✕</button>' +
      "</div>" +
      '<img src="' + src + '" alt="' + esc(title || "图片") + '" />' +
      '<p class="modal-hint">' + esc(hint || "手机微信里长按图片选「保存图片」；电脑端可右键另存为或点下方下载") + "</p>" +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
      '<a class="btn btn-blue" download="' + esc((title || "新年字标").replace(/[\\/:*?"<>|]/g, "")) + '.png" href="' + src + '">下载 PNG 原图</a>' +
      '<button type="button" class="btn btn-white" data-close="1">关闭</button>' +
      "</div></div>";
    document.body.appendChild(mask);
    document.body.style.overflow = "hidden";
    mask.addEventListener("click", function (e) {
      if (e.target === mask || (e.target.getAttribute && e.target.getAttribute("data-close"))) closeModalNode(mask);
    });
    requestAnimationFrame(function () { mask.classList.add("show"); });
  }

  // ---------------- Canvas helpers ----------------
  var _grainCanvas = null;
  function getGrain() {
    if (_grainCanvas) return _grainCanvas;
    var c = document.createElement("canvas");
    c.width = 160; c.height = 160;
    var g = c.getContext("2d");
    var img = g.createImageData(160, 160);
    var seed = 12345;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    for (var i = 0; i < img.data.length; i += 4) {
      var v = rnd() > 0.5 ? 90 : 255;
      img.data[i] = v; img.data[i + 1] = v - 12; img.data[i + 2] = v - 24;
      img.data[i + 3] = Math.floor(rnd() * 13);
    }
    g.putImageData(img, 0, 0);
    _grainCanvas = c;
    return c;
  }

  function cssGrad(ctx, w, h, deg, stops) {
    var rad = deg * Math.PI / 180;
    var dx = Math.sin(rad), dy = -Math.cos(rad);
    var L = Math.abs(w * dx) + Math.abs(h * dy);
    var g = ctx.createLinearGradient(w / 2 - dx * L / 2, h / 2 - dy * L / 2, w / 2 + dx * L / 2, h / 2 + dy * L / 2);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    return g;
  }

  function paintPaper(ctx, size) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, size, size);
    var g = ctx.createRadialGradient(size * 0.5, size * 0.44, size * 0.08, size * 0.5, size * 0.5, size * 0.78);
    g.addColorStop(0, "rgba(255,252,245,0.72)");
    g.addColorStop(1, "rgba(214,196,165,0.32)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = ctx.createPattern(getGrain(), "repeat");
    ctx.fillRect(0, 0, size, size);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawTracked(ctx, text, cx, y, tracking, align) {
    var chars = Array.from(String(text || ""));
    if (!chars.length) return;
    var widths = chars.map(function (ch) { return ctx.measureText(ch).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + tracking * (chars.length - 1);
    var prevAlign = ctx.textAlign;
    ctx.textAlign = "left";
    var cur = align === "left" ? cx : (align === "right" ? cx - total : cx - total / 2);
    for (var i = 0; i < chars.length; i++) { ctx.fillText(chars[i], cur, y); cur += widths[i] + tracking; }
    ctx.textAlign = prevAlign;
  }

  function grainOverSeal(ctx, x, y, w, h) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, w * 0.045);
    ctx.clip();
    var seed = Math.floor(x * 13 + y * 7 + w) || 97;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    var n = Math.floor(w * h / 1500);
    for (var i = 0; i < n; i++) {
      ctx.fillStyle = "rgba(245,239,227," + (0.12 + rnd() * 0.2) + ")";
      ctx.fillRect(x + rnd() * w, y + rnd() * h, w / 320 + 0.6, w / 320 + 0.6);
    }
    ctx.restore();
  }

  function drawSeal(ctx, x, y, size, chars, mode, tradOrder, customFontSize) {
    var r = size * 0.045;
    ctx.save();
    if (mode === "red") {
      ctx.fillStyle = PAPER_LIGHT;
      roundRectPath(ctx, x, y, size, size, r); ctx.fill();
      ctx.lineWidth = size * 0.032; ctx.strokeStyle = CINNABAR; ctx.stroke();
      roundRectPath(ctx, x + size * 0.055, y + size * 0.055, size * 0.89, size * 0.89, r * 0.6);
      ctx.lineWidth = size * 0.007; ctx.stroke();
    } else {
      ctx.fillStyle = CINNABAR;
      roundRectPath(ctx, x, y, size, size, r); ctx.fill();
      ctx.strokeStyle = "rgba(245,239,227,0.78)"; ctx.lineWidth = size * 0.012;
      roundRectPath(ctx, x + size * 0.048, y + size * 0.048, size * 0.904, size * 0.904, r * 0.7); ctx.stroke();
    }
    var list = Array.from(String(chars || "").trim());
    var fs = customFontSize || Math.floor(size * (list.length <= 1 ? 0.62 : 0.31));
    ctx.font = "900 " + fs + "px " + SERIF;
    ctx.textBaseline = "middle"; ctx.textAlign = "center";
    var inner = size * 0.78, ox = x + size * 0.11, oy = y + size * 0.11;
    var posModern = [[ox + inner * 0.25, oy + inner * 0.25], [ox + inner * 0.75, oy + inner * 0.25], [ox + inner * 0.25, oy + inner * 0.75], [ox + inner * 0.75, oy + inner * 0.75]];
    var posTrad = [[ox + inner * 0.75, oy + inner * 0.25], [ox + inner * 0.75, oy + inner * 0.75], [ox + inner * 0.25, oy + inner * 0.25], [ox + inner * 0.25, oy + inner * 0.75]];
    ctx.fillStyle = mode === "red" ? CINNABAR : PAPER_LIGHT;
    if (list.length === 1) ctx.fillText(list[0], x + size / 2, y + size * 0.52);
    else if (list.length === 2) {
      ctx.font = "900 " + Math.floor(size * 0.42) + "px " + SERIF;
      ctx.fillText(list[0], ox + inner * (tradOrder ? 0.72 : 0.28), y + size / 2);
      ctx.fillText(list[1], ox + inner * (tradOrder ? 0.28 : 0.72), y + size / 2);
    } else if (list.length === 3) {
      ctx.font = "900 " + Math.floor(size * 0.31) + "px " + SERIF;
      ctx.fillText(list[0], ox + inner * 0.5, oy + inner * 0.24);
      ctx.fillText(list[1], ox + inner * 0.26, oy + inner * 0.76);
      ctx.fillText(list[2], ox + inner * 0.74, oy + inner * 0.76);
    } else {
      var pts = tradOrder ? posTrad : posModern;
      for (var i = 0; i < Math.min(4, list.length); i++) ctx.fillText(list[i], pts[i][0], pts[i][1] + fs * 0.04);
    }
    grainOverSeal(ctx, x, y, size, size);
    ctx.restore();
  }

  function ensureFonts(sample) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var s = sample || "新年快乐";
    return Promise.race([
      Promise.all([
        document.fonts.load('400 80px "Smiley Display"', s)
      ]),
      new Promise(function (res) { setTimeout(res, 2500); })
    ]);
  }

  function drawFrame(ctx, size, color, inset1, inset2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(inset1, inset1, size - inset1 * 2, size - inset1 * 2);
    ctx.lineWidth = 1;
    ctx.strokeRect(inset2, inset2, size - inset2 * 2, size - inset2 * 2);
  }

  function diamond(ctx, cx, cy, r, color) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
  }

  var TEMPLATES = [
    { id: "round", name: "红金团花", desc: "红底金环，拜年头像最喜庆" },
    { id: "glaze-blue", name: "淡蓝釉面", desc: "瘦高现代字体，清爽不撞款" },
    { id: "glaze-rose", name: "珊瑚柔粉", desc: "柔粉配明黄，温柔又有年味" },
    { id: "seal", name: "朱印四字", desc: "一方朱砂印，白文/朱文可切" },
    { id: "initial", name: "姓氏入印", desc: "左印姓氏，右书吉语" },
    { id: "classic", name: "墨韵横书", desc: "大字横排，书卷气" }
  ];

  function drawGlazeSquare(ctx, opts) {
    var isBlue = opts.template !== "glaze-rose";
    var fill = isBlue ? "#EAF2FF" : "#FFEAF2";
    var line = isBlue ? "#CFE1FF" : "#FBCFE0";
    var ink = isBlue ? "#1D4ED8" : "#BE2B62";
    var word = opts.word || "平安喜乐";
    var sub = opts.sub || "丁未 · 羊年纳福";

    ctx.fillStyle = cssGrad(ctx, 1024, 1024, 155, [[0.18, "#ffffff"], [1, fill]]);
    ctx.fillRect(0, 0, 1024, 1024);

    // inner hairline frame + soft accent glows (matching personal site pastel glaze card)
    ctx.strokeStyle = line; ctx.lineWidth = 3;
    roundRectPath(ctx, 44, 44, 936, 936, 64); ctx.stroke();

    var glow = ctx.createRadialGradient(840, 210, 10, 840, 210, 380);
    glow.addColorStop(0, isBlue ? "rgba(96,165,250,0.22)" : "rgba(240,122,166,0.22)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1024, 1024);

    // ghost big watermark (like .dcard__ghost)
    ctx.fillStyle = line;
    ctx.globalAlpha = 0.58;
    ctx.font = "400 280px " + DISPLAY;
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "right";
    ctx.fillText("27", 940, 940);
    ctx.globalAlpha = 1;

    // top state pill (.wcard__state style)
    ctx.font = "600 30px " + SANS;
    var pillTxt = "2027 丁未羊年";
    var tw = ctx.measureText(pillTxt).width;
    var pw = tw + 82, ph = 64, px = (1024 - pw) / 2, py = 108;
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    roundRectPath(ctx, px, py, pw, ph, 32); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = line; ctx.stroke();
    ctx.fillStyle = isBlue ? "#60A5FA" : "#F07AA6";
    ctx.beginPath(); ctx.arc(px + 32, py + ph / 2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(pillTxt, px + 52, py + ph / 2 + 1);

    // main characters in Smiley Display (slim modern display font)
    var list = Array.from(word.replace(/\s+/g, ""));
    ctx.fillStyle = ink;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (list.length === 4) {
      ctx.font = "400 224px " + DISPLAY;
      var pos = [[330, 366], [694, 366], [330, 658], [694, 658]];
      for (var i = 0; i < 4; i++) ctx.fillText(list[i], pos[i][0], pos[i][1] + 12);
    } else if (list.length <= 2) {
      ctx.font = "400 250px " + DISPLAY;
      ctx.fillText(list.join(""), 512, 512);
    } else {
      ctx.font = "400 186px " + DISPLAY;
      var half = Math.ceil(list.length / 2);
      ctx.fillText(list.slice(0, half).join(""), 512, 420);
      ctx.fillText(list.slice(half).join(""), 512, 640);
    }

    // yellow highlighter bar accent above bottom label
    ctx.font = "600 32px " + SANS;
    var bottomTxt = opts.subCustom || "平安喜乐 · 万事顺遂";
    var bw = ctx.measureText(bottomTxt).width;
    ctx.fillStyle = "#F6CA45";
    roundRectPath(ctx, 512 - bw / 2 - 12, 820 - 10, bw + 24, 22, 6);
    ctx.globalAlpha = 0.72; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = "#444E6B";
    drawTracked(ctx, bottomTxt, 512, 830, 4);

    ctx.fillStyle = ink;
    ctx.font = "400 34px " + DISPLAY;
    drawTracked(ctx, sub, 512, 898, 3);
  }

  function drawMark(ctx, size, opts) {
    var word = String(opts.word || "三羊开泰").replace(/\s+/g, "");
    if (!word) word = "三羊开泰";
    var surname = String(opts.surname || word.charAt(0) || "福").trim().charAt(0) || "福";
    var tpl = opts.template || "round";
    var trad = !!opts.tradOrder;
    var mode = opts.sealMode || "white";
    var sub = String(opts.sub || "").trim();
    var scale = size / 1024;

    ctx.save();
    ctx.scale(scale, scale);

    if (tpl === "glaze-blue" || tpl === "glaze-rose") {
      drawGlazeSquare(ctx, { template: tpl, word: word, sub: sub || "丁未 · 羊年纳福", subCustom: sub ? "" : (surname + "氏专属 · 平安喜乐") });
      ctx.restore();
      return;
    }

    if (tpl === "round") {
      var bg = ctx.createRadialGradient(512, 480, 60, 512, 512, 760);
      bg.addColorStop(0, "#c53c2e"); bg.addColorStop(0.65, "#b02d22"); bg.addColorStop(1, "#8c1f17");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 1024);
      ctx.fillStyle = ctx.createPattern(getGrain(), "repeat"); ctx.fillRect(0, 0, 1024, 1024);

      ctx.strokeStyle = "rgba(239,211,161,0.88)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(512, 512, 440, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(512, 512, 426, 0, Math.PI * 2); ctx.stroke();

      for (var i = 0; i < 24; i++) {
        var a = (i / 24) * Math.PI * 2;
        diamond(ctx, 512 + Math.cos(a) * 412, 512 + Math.sin(a) * 412, i % 3 === 0 ? 4.5 : 2.5, "rgba(239,211,161,0.8)");
      }
      ctx.strokeStyle = "rgba(239,211,161,0.45)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(512, 512, 336, 0, Math.PI * 2); ctx.stroke();

      ctx.fillStyle = GOLD_LIGHT; ctx.font = "600 27px " + SANS; ctx.textBaseline = "middle";
      drawTracked(ctx, sub || "丁未 · 羊年纳福", 512, 138, 6);

      var list = Array.from(word);
      ctx.fillStyle = "#fbf0da";
      if (list.length === 4) {
        ctx.font = "900 196px " + SERIF;
        var pos = trad ? [[652, 362], [652, 662], [372, 362], [372, 662]] : [[372, 362], [652, 362], [372, 662], [652, 662]];
        for (var j = 0; j < 4; j++) { ctx.textAlign = "center"; ctx.fillText(list[j], pos[j][0], pos[j][1] + 10); }
      } else {
        ctx.textAlign = "center";
        if (list.length <= 2) { ctx.font = "900 230px " + SERIF; ctx.fillText(list.join(""), 512, 512); }
        else {
          ctx.font = "900 " + (list.length === 3 ? 180 : 132) + "px " + SERIF;
          var perLine = Math.ceil(list.length / 2);
          ctx.fillText(list.slice(0, perLine).join(""), 512, 420);
          ctx.fillText(list.slice(perLine).join(""), 512, 632);
        }
      }
      ctx.fillStyle = GOLD_LIGHT; ctx.font = "600 27px " + SANS;
      drawTracked(ctx, surname + "氏 · 二〇二七", 512, 886, 6);
    } else if (tpl === "seal") {
      paintPaper(ctx, 1024);
      drawFrame(ctx, 1024, "rgba(173,135,65,0.36)", 56, 68);
      drawSeal(ctx, 192, 144, 640, word, mode, trad);
      ctx.fillStyle = "#211c18"; ctx.font = "700 36px " + SERIF; ctx.textBaseline = "middle";
      drawTracked(ctx, sub || surname + "氏 · 丁未新春", 512, 866, 8);
      ctx.fillStyle = MUTED; ctx.font = "400 20px " + SANS;
      drawTracked(ctx, trad ? "传统印章读序 · 右上起" : "2027 YEAR OF THE GOAT", 512, 912, 2.5);
    } else if (tpl === "initial") {
      paintPaper(ctx, 1024);
      drawFrame(ctx, 1024, "rgba(173,135,65,0.36)", 56, 68);
      drawSeal(ctx, 146, 328, 368, surname, mode, false);
      var col = word.charAt(0) === surname ? Array.from(word.slice(1)) : Array.from(word);
      if (!col.length) col = ["吉"];
      ctx.fillStyle = "#211c18"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (col.length <= 3) {
        var f1 = col.length === 1 ? 220 : (col.length === 2 ? 196 : 168);
        ctx.font = "900 " + f1 + "px " + SERIF;
        var step = f1 * 1.26, startY = 512 - ((col.length - 1) * step) / 2;
        for (var k = 0; k < col.length; k++) ctx.fillText(col[k], 672, startY + k * step);
      } else {
        ctx.font = "900 166px " + SERIF;
        ctx.fillText(col[0], 732, 424); ctx.fillText(col[1], 732, 612);
        ctx.fillText(col[2], 556, 424); ctx.fillText(col[3], 556, 612);
      }
      ctx.fillStyle = GOLD; ctx.font = "700 30px " + SERIF;
      drawTracked(ctx, "丁未", 672, 186, 6);
      ctx.fillStyle = "#211c18"; ctx.font = "700 34px " + SERIF;
      drawTracked(ctx, sub || surname + "氏专属 · 万事顺遂", 512, 892, 6);
    } else {
      paintPaper(ctx, 1024);
      drawFrame(ctx, 1024, CINNABAR, 58, 70);
      ctx.fillStyle = GOLD; ctx.font = "700 28px " + SERIF; ctx.textBaseline = "middle";
      drawTracked(ctx, sub || "丁未新春 · 诸事顺遂", 512, 218, 8);
      var charsL = Array.from(word);
      var fs2 = charsL.length <= 3 ? 224 : (charsL.length === 4 ? 186 : 140);
      ctx.fillStyle = "#211c18"; ctx.font = "900 " + fs2 + "px " + SERIF;
      drawTracked(ctx, word, 512, 496, charsL.length >= 5 ? 8 : 20);
      ctx.fillStyle = CINNABAR;
      ctx.fillRect(312, 668, 168, 4); ctx.fillRect(544, 668, 168, 4);
      diamond(ctx, 512, 670, 9, CINNABAR);
      ctx.fillStyle = MUTED; ctx.font = "400 34px " + SERIF;
      drawTracked(ctx, surname + "氏雅藏 · 二〇二七", 512, 806, 6);
      drawSeal(ctx, 806, 802, 76, "吉", "white", false, 44);
    }
    ctx.restore();
  }

  // 9:16 lockscreen wallpaper composer (1080 x 1920)
  function drawWallpaper(ctx, W, H, opts) {
    var tpl = opts.template || "round";
    var sq = document.createElement("canvas");
    sq.width = 1024; sq.height = 1024;
    drawMark(sq.getContext("2d"), 1024, opts);

    // background matching family
    if (tpl === "round") {
      var bg = ctx.createRadialGradient(W * 0.5, H * 0.36, 80, W * 0.5, H * 0.5, H * 0.7);
      bg.addColorStop(0, "#c53c2e"); bg.addColorStop(0.6, "#ae2b20"); bg.addColorStop(1, "#831b14");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ctx.createPattern(getGrain(), "repeat"); ctx.fillRect(0, 0, W, H);
    } else if (tpl === "glaze-blue") {
      ctx.fillStyle = cssGrad(ctx, W, H, 155, [[0, "#ffffff"], [1, "#EAF2FF"]]);
      ctx.fillRect(0, 0, W, H);
    } else if (tpl === "glaze-rose") {
      ctx.fillStyle = cssGrad(ctx, W, H, 155, [[0, "#ffffff"], [1, "#FFEAF2"]]);
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ctx.createPattern(getGrain(), "repeat"); ctx.fillRect(0, 0, W, H);
    }

    // top caption
    var topColor = (tpl === "round") ? GOLD_LIGHT : ((tpl === "glaze-blue") ? "#1D4ED8" : (tpl === "glaze-rose" ? "#BE2B62" : "#8c6a2b"));
    ctx.fillStyle = topColor;
    ctx.font = "400 42px " + DISPLAY;
    ctx.textBaseline = "middle";
    drawTracked(ctx, "2027 · 丁未羊年", W / 2, 210, 8);

    // central square art card
    var side = W - 144;
    var cx = (W - side) / 2;
    var cy = 380;
    ctx.save();
    ctx.shadowColor = tpl === "round" ? "rgba(60,10,5,0.32)" : "rgba(37,99,235,0.14)";
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 24;
    roundRectPath(ctx, cx, cy, side, side, 56);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, cx, cy, side, side, 56);
    ctx.clip();
    ctx.drawImage(sq, cx, cy, side, side);
    ctx.restore();

    // bottom word & sub
    var inkCol = (tpl === "round") ? "#fbf0da" : INK;
    ctx.fillStyle = inkCol;
    ctx.font = "400 64px " + DISPLAY;
    drawTracked(ctx, String(opts.word || "平安喜乐"), W / 2, 1530, 10);

    ctx.fillStyle = (tpl === "round") ? GOLD_LIGHT : "#66708d";
    ctx.font = "400 32px " + SANS;
    drawTracked(ctx, opts.sub || "新春大吉 · 诸事顺遂", W / 2, 1622, 5);
  }

  var NO_LINE_START = "，。、；：？！）」』】》”’…—～·％%";
  function wrapText(ctx, text, maxWidth) {
    var paragraphs = String(text || "").split(/\n+/).filter(function (p) { return p.trim().length; });
    var lines = [];
    paragraphs.forEach(function (para) {
      var chars = Array.from(para.trim());
      var cur = "";
      for (var i = 0; i < chars.length; i++) {
        var ch = chars[i], test = cur + ch;
        if (cur && ctx.measureText(test).width > maxWidth) {
          if (NO_LINE_START.indexOf(ch) !== -1) { lines.push(test); cur = ""; }
          else { lines.push(cur); cur = ch; }
        } else cur = test;
      }
      if (cur) {
        if (lines.length && cur.length <= 1) lines[lines.length - 1] += cur;
        else lines.push(cur);
      }
    });
    return lines;
  }

  function drawCard(ctx, W, H, opts) {
    var theme = opts.theme || "paper";
    var text = String(opts.text || "三羊开泰，万事顺遂").trim();
    var me = String(opts.me || "").trim();
    var isRed = theme === "red";
    var sx = W / 1080, sy = H / 1440;
    ctx.save();
    if (isRed) {
      var bg = ctx.createRadialGradient(W * 0.5, H * 0.38, 40, W * 0.5, H * 0.5, H * 0.78);
      bg.addColorStop(0, "#c33a2c"); bg.addColorStop(1, "#8c1f17");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ctx.createPattern(getGrain(), "repeat"); ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
      var g = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, H * 0.72);
      g.addColorStop(0, "rgba(255,253,248,0.88)"); g.addColorStop(1, "rgba(214,196,165,0.36)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ctx.createPattern(getGrain(), "repeat"); ctx.fillRect(0, 0, W, H);
    }
    ctx.strokeStyle = isRed ? "rgba(239,211,161,0.8)" : "rgba(180,50,39,0.5)";
    ctx.lineWidth = Math.max(1.2, 2.4 * sx);
    ctx.strokeRect(44 * sx, 44 * sy, W - 88 * sx, H - 88 * sy);
    ctx.lineWidth = Math.max(1, 1.2 * sx);
    ctx.strokeRect(60 * sx, 60 * sy, W - 120 * sx, H - 120 * sy);

    drawSeal(ctx, W / 2 - 48 * sx, 124 * sy, 96 * sx, opts.sealChar || (me ? me.charAt(0) : "福"), isRed ? "red" : "white", false, 60 * sx);
    ctx.fillStyle = isRed ? GOLD_LIGHT : CINNABAR;
    ctx.font = "600 " + (28 * sx) + "px " + SANS; ctx.textBaseline = "middle";
    drawTracked(ctx, "丁未羊年 · 新春敬贺", W / 2, 272 * sy, 8 * sx);
    ctx.strokeStyle = isRed ? "rgba(239,211,161,0.55)" : "rgba(173,135,65,0.5)";
    ctx.beginPath(); ctx.moveTo(W / 2 - 110 * sx, 322 * sy); ctx.lineTo(W / 2 + 110 * sx, 322 * sy); ctx.stroke();
    diamond(ctx, W / 2, 322 * sy, 6 * sx, isRed ? GOLD_LIGHT : CINNABAR);

    var maxW = W - 260 * sx, areaTop = 368 * sy, areaBottom = me ? 1140 * sy : 1210 * sy;
    var availH = areaBottom - areaTop, fontSize = 62 * sx, lines = [], lh = 0;
    for (; fontSize >= 34 * sx; fontSize -= 1.5 * sx) {
      ctx.font = "700 " + fontSize + "px " + SERIF;
      lines = wrapText(ctx, text, maxW); lh = fontSize * 1.72;
      if (lines.length * lh - (lh - fontSize) <= availH) break;
    }
    ctx.font = "700 " + fontSize + "px " + SERIF;
    lines = wrapText(ctx, text, maxW); lh = fontSize * 1.72;
    var widest = 0;
    lines.forEach(function (l) { widest = Math.max(widest, ctx.measureText(l).width); });
    var startX = (W - widest) / 2, blockH = lines.length * lh - (lh - fontSize);
    var startY = areaTop + Math.max(0, (availH - blockH) / 2) + fontSize * 0.82;
    ctx.fillStyle = isRed ? "#fbf0da" : "#211c18"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], startX, startY + i * lh);

    if (me) {
      var sig = me + " 敬贺", fsig = 38 * sx;
      ctx.font = "700 " + fsig + "px " + SERIF; ctx.fillStyle = isRed ? GOLD_LIGHT : "#211c18";
      var sigW = ctx.measureText(sig).width + 4 * sx * (sig.length - 1);
      drawTracked(ctx, sig, W - 148 * sx - sigW - 60 * sx, 1222 * sy, 4 * sx, "left");
      drawSeal(ctx, W - 152 * sx, 1180 * sy, 62 * sx, me.charAt(0), isRed ? "red" : "white", false, 38 * sx);
    }
    ctx.fillStyle = isRed ? "rgba(239,211,161,0.85)" : MUTED;
    ctx.font = "400 " + (23 * sx) + "px " + SANS; ctx.textAlign = "center";
    ctx.fillText("二〇二七 · 丁未羊年", W / 2, 1332 * sy);
    ctx.font = "400 " + (19 * sx) + "px " + SANS;
    ctx.fillStyle = isRed ? "rgba(239,211,161,0.55)" : "rgba(125,114,104,0.7)";
    ctx.fillText("新年体面局 · 纯模板排版无 AI 水印", W / 2, 1368 * sy);
    ctx.restore();
  }

  function renderMark(opts) {
    var sample = (opts.word || "三羊开泰") + (opts.surname || "") + (opts.sub || "") + "丁未氏专属二〇平安喜乐万事顺遂";
    return ensureFonts(sample).then(function () {
      if (opts.ratio === "9:16") {
        var c = document.createElement("canvas");
        c.width = opts.width || 1080; c.height = opts.height || 1920;
        drawWallpaper(c.getContext("2d"), c.width, c.height, opts);
        return c.toDataURL("image/png");
      }
      var size = opts.size || 1024;
      var c2 = document.createElement("canvas");
      c2.width = size; c2.height = size;
      drawMark(c2.getContext("2d"), size, opts);
      return c2.toDataURL("image/png");
    });
  }

  function renderCard(opts) {
    var sample = (opts.text || "") + (opts.me || "") + "丁未羊年新春敬贺";
    return ensureFonts(sample).then(function () {
      var W = opts.width || 1080, H = opts.height || 1440;
      var c = document.createElement("canvas");
      c.width = W; c.height = H;
      drawCard(c.getContext("2d"), W, H, opts);
      return c.toDataURL("image/png");
    });
  }

  window.YS = {
    copy: copy, toast: toast, esc: esc, formatWish: formatWish, openImageModal: openImageModal,
    renderMark: renderMark, renderCard: renderCard, TEMPLATES: TEMPLATES,
    closeModal: closeModalNode
  };
})();

// ---------------- Modals & global delegation ----------------
(function () {
  "use strict";
  var YS = window.YS;

  function currentMode(bar) {
    var btn = bar && bar.querySelector("[data-mode].active");
    return btn ? btn.getAttribute("data-mode") : "short";
  }

  function refreshScope(scopeEl) {
    if (!scopeEl) return;
    var bar = scopeEl.querySelector(".custom-bar, .ex-tools");
    var mode = currentMode(bar);
    var nameInput = bar && bar.querySelector('input[data-role="salutation"]');
    var signInput = bar && bar.querySelector('input[data-role="sign"]');
    var name = nameInput ? nameInput.value : "";
    var me = signInput ? signInput.value : "";
    var withSal = !(bar && bar.getAttribute("data-salutation") === "off");
    var cards = scopeEl.querySelectorAll(".wish-card[data-short]");
    Array.prototype.forEach.call(cards, function (card) {
      var raw = mode === "long" ? (card.getAttribute("data-long") || card.getAttribute("data-short")) : card.getAttribute("data-short");
      var p = card.querySelector(".wish-text");
      if (p) p.textContent = YS.formatWish(raw, name, withSal, me);
    });
  }

  function openCardModal(text, meDefault) {
    var old = document.getElementById("ys-modal");
    if (old) old.parentNode.removeChild(old);
    var mask = document.createElement("div");
    mask.className = "modal-mask"; mask.id = "ys-modal";
    mask.innerHTML =
      '<div class="modal-body cm-modal" role="dialog" aria-modal="true">' +
      '<div class="cm-head"><strong>做成新春福卡</strong><button type="button" class="btn btn-white btn-sm" data-close="1">关闭 ✕</button></div>' +
      '<div class="cm-grid">' +
      '<div class="cm-left"><img id="card-modal-img" alt="新春祝福福卡预览" src="" /></div>' +
      '<div class="cm-right">' +
      '<div class="field-label" style="margin-top:0">选底色</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">' +
      '<button type="button" class="btn btn-white btn-sm" data-ctheme="paper">宣纸米白款</button>' +
      '<button type="button" class="btn btn-white btn-sm" data-ctheme="red">朱砂正红款</button>' +
      "</div>" +
      '<div class="field-label">落款署名（自动盖名字小印章）</div>' +
      '<input id="card-modal-me" class="text-input" style="width:100%;font-size:15px;padding:9px 14px" placeholder="留空用「福」，如：林晓" value="' + YS.esc(meDefault || "") + '" maxlength="10" />' +
      '<button type="button" class="btn btn-white btn-sm" id="card-modal-me-btn" style="margin-top:8px">更新落款与名章</button>' +
      '<p class="modal-hint" style="text-align:left;margin-top:14px">纯模板排版，汉字清晰不变形，无 AI 水印。<br>微信内保存：点「查看大图」后长按图片存相册；或直接下载 PNG。</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">' +
      '<a id="card-modal-dl" class="btn btn-blue btn-lg" download="新春福卡.png" href="#">下载 PNG 高清原图</a>' +
      '<button type="button" class="btn btn-white" id="card-modal-view">查看大图（微信长按保存）</button>' +
      "</div></div></div></div>";
    document.body.appendChild(mask);
    document.body.style.overflow = "hidden";

    var theme = "paper", meVal = meDefault || "", token = 0, lastUrl = "";
    function draw() {
      var my = ++token;
      YS.renderCard({ text: text, me: meVal, theme: theme }).then(function (url) {
        if (my !== token) return;
        lastUrl = url;
        document.getElementById("card-modal-img").src = url;
        document.getElementById("card-modal-dl").setAttribute("href", url);
        Array.prototype.forEach.call(mask.querySelectorAll("[data-ctheme]"), function (b) {
          b.classList.toggle("btn-primary", b.getAttribute("data-ctheme") === theme);
        });
      });
    }
    draw();
    mask.addEventListener("click", function (e) {
      var t = e.target;
      if (t === mask || (t.getAttribute && t.getAttribute("data-close"))) { YS.closeModal(mask); return; }
      if (t.getAttribute && t.getAttribute("data-ctheme")) { theme = t.getAttribute("data-ctheme"); draw(); }
      if (t.id === "card-modal-me-btn") { meVal = document.getElementById("card-modal-me").value.trim(); draw(); }
      if (t.id === "card-modal-view" && lastUrl) YS.openImageModal(lastUrl, "新春福卡");
    });
    mask.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.id === "card-modal-me") { meVal = e.target.value.trim(); draw(); }
    });
    requestAnimationFrame(function () { mask.classList.add("show"); });
  }

  var DEFAULT_WORDS = ["三羊开泰", "平安喜乐", "万事顺遂", "岁岁平安", "喜乐长安", "前程似锦"];
  function getWordsForSurname(s) {
    var W = window.WISHES_DATA, out = [];
    if (W && W.surnames && W.surnames[s]) out = out.concat(W.surnames[s]);
    if (!out.length) out = DEFAULT_WORDS.concat(W && W.goatPhrases && W.goatPhrases.pun ? W.goatPhrases.pun.slice(0, 3) : []);
    return out.slice(0, 6);
  }

  function openMarkModal(surname) {
    surname = String(surname || "福").trim().charAt(0) || "福";
    var old = document.getElementById("ys-modal");
    if (old) old.parentNode.removeChild(old);
    var words = getWordsForSurname(surname);
    var word = words[0], tpl = "glaze-blue", mode = "white";

    var wordHtml = words.map(function (w, i) {
      return '<button type="button" class="word-opt' + (i === 0 && w === word ? " active" : "") + '" data-w="' + YS.esc(w) + '">' + YS.esc(w) + "</button>";
    }).join("");
    var tplHtml = YS.TEMPLATES.map(function (t) {
      return '<button type="button" class="tpl-btn' + (t.id === tpl ? " active" : "") + '" data-tpl="' + t.id + '"><span class="tpl-name">' + t.name + '</span><span class="tpl-desc">' + t.desc + "</span></button>";
    }).join("");

    var mask = document.createElement("div");
    mask.className = "modal-mask"; mask.id = "ys-modal";
    mask.innerHTML =
      '<div class="modal-body cm-modal" role="dialog" aria-modal="true">' +
      '<div class="cm-head"><strong>' + YS.esc(surname) + '姓专属字标</strong><button type="button" class="btn btn-white btn-sm" data-close="1">关闭 ✕</button></div>' +
      '<div class="cm-grid">' +
      '<div class="cm-left"><img id="mark-modal-img" alt="' + YS.esc(surname + "姓羊年姓氏头像") + '" src="" /></div>' +
      '<div class="cm-right">' +
      '<div class="field-label" style="margin-top:0">选吉祥语</div><div class="word-options">' + wordHtml + "</div>" +
      '<div class="field-label">选版式</div><div class="tpl-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">' + tplHtml + "</div>" +
      '<div style="display:none;gap:8px;flex-wrap:wrap;margin-top:12px" id="mark-mode-row">' +
      '<button type="button" class="btn btn-white btn-sm" data-smode="white">白文印（红底白字）</button>' +
      '<button type="button" class="btn btn-white btn-sm" data-smode="red">朱文印（白底红字）</button>' +
      "</div>" +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button type="button" class="btn btn-white btn-sm active" data-ratio="1:1">1:1 头像</button>' +
      '<button type="button" class="btn btn-white btn-sm" data-ratio="9:16">9:16 壁纸</button>' +
      "</div>" +
      '<div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">' +
      '<a id="mark-modal-dl" class="btn btn-blue" download="' + YS.esc(surname) + '-姓氏字标.png" href="#">下载 PNG 高清原图</a>' +
      '<button type="button" class="btn btn-white" id="mark-modal-view">查看大图长按保存</button>' +
      "</div></div></div></div>";
    document.body.appendChild(mask);
    document.body.style.overflow = "hidden";

    var seq = 0, lastUrl = "", ratio = "1:1";
    function draw() {
      var my = ++seq;
      mask.querySelector("#mark-mode-row").style.display = (tpl === "seal" || tpl === "initial") ? "flex" : "none";
      Array.prototype.forEach.call(mask.querySelectorAll("[data-ratio]"), function (b) {
        var on = b.getAttribute("data-ratio") === ratio;
        b.classList.toggle("btn-primary", on);
      });
      YS.renderMark({ surname: surname, word: word, template: tpl, sealMode: mode, ratio: ratio }).then(function (url) {
        if (my !== seq) return;
        lastUrl = url;
        var img = document.getElementById("mark-modal-img");
        img.src = url;
        img.style.aspectRatio = ratio === "9:16" ? "9 / 16" : "1 / 1";
        if (ratio === "9:16") { img.style.maxWidth = "230px"; img.style.margin = "0 auto 12px"; }
        else { img.style.maxWidth = "100%"; }
        var dl = document.getElementById("mark-modal-dl");
        dl.setAttribute("href", url);
        dl.setAttribute("download", surname + "-" + word + ".png");
      });
    }
    draw();

    mask.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("button, img, .modal-mask") : e.target;
      if (!t) return;
      if (t === mask || t.getAttribute("data-close")) { YS.closeModal(mask); return; }
      if (t.getAttribute("data-w")) {
        word = t.getAttribute("data-w");
        Array.prototype.forEach.call(mask.querySelectorAll("[data-w]"), function (b) { b.classList.toggle("active", b === t); });
        draw();
      } else if (t.getAttribute("data-tpl")) {
        tpl = t.getAttribute("data-tpl");
        Array.prototype.forEach.call(mask.querySelectorAll("[data-tpl]"), function (b) { b.classList.toggle("active", b === t); });
        draw();
      } else if (t.getAttribute("data-smode")) {
        mode = t.getAttribute("data-smode");
        Array.prototype.forEach.call(mask.querySelectorAll("[data-smode]"), function (b) { b.classList.toggle("btn-primary", b === t); });
        draw();
      } else if (t.getAttribute("data-ratio")) {
        ratio = t.getAttribute("data-ratio");
        draw();
      } else if (t.id === "mark-modal-img" || t.id === "mark-modal-view") {
        if (lastUrl) YS.openImageModal(lastUrl, surname + "姓" + word + "羊年字标");
      }
    });
    requestAnimationFrame(function () { mask.classList.add("show"); });
  }

  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-act], [data-mode]") : null;
    if (!t) return;

    if (t.getAttribute("data-mode")) {
      var bar = t.closest(".custom-bar, .ex-tools");
      Array.prototype.forEach.call(bar.querySelectorAll("[data-mode]"), function (b) { b.classList.toggle("active", b === t); });
      var scope = bar.getAttribute("data-scope") ? document.querySelector(bar.getAttribute("data-scope")) : document;
      refreshScope(scope || document);
      return;
    }

    var act = t.getAttribute("data-act");
    if (act === "copy") {
      var card = t.closest(".wish-card, .dcard");
      var p = card && card.querySelector(".wish-text, .dcard__body");
      var txt = p ? p.textContent : t.getAttribute("data-text");
      YS.copy(txt || t.getAttribute("data-text") || "");
      var orig = t.getAttribute("data-label") || t.textContent;
      if (!t.getAttribute("data-label")) t.setAttribute("data-label", orig);
      t.textContent = "已复制 ✓";
      clearTimeout(t._timer);
      t._timer = setTimeout(function () { t.textContent = t.getAttribute("data-label"); }, 1600);
    } else if (act === "copy-raw") {
      YS.copy(t.getAttribute("data-text") || "");
    } else if (act === "card") {
      var c2 = t.closest(".wish-card, .dcard");
      var txt2 = c2 ? ((c2.querySelector(".wish-text, .dcard__body") || {}).textContent || "") : (t.getAttribute("data-text") || "");
      var bar2 = document.querySelector(".custom-bar");
      var meInput = bar2 && bar2.querySelector('input[data-role="sign"]');
      openCardModal(txt2, meInput ? meInput.value : "");
    } else if (act === "quick-mark") {
      var s = t.getAttribute("data-surname") || t.textContent.trim().charAt(0);
      openMarkModal(s);
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target && e.target.getAttribute && (e.target.getAttribute("data-role") === "salutation" || e.target.getAttribute("data-role") === "sign")) {
      var bar = e.target.closest(".custom-bar, .ex-tools");
      var scope = bar && bar.getAttribute("data-scope") ? document.querySelector(bar.getAttribute("data-scope")) : document;
      refreshScope(scope || document);
    }
  });

  // Scroll progress bar
  function updateProgress() {
    var bar = document.getElementById("read-bar");
    if (!bar) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h > 0 ? Math.min(100, Math.max(0, window.scrollY / h * 100)) : 0) + "%";
  }
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  YS.openCardModal = openCardModal;
  YS.openMarkModal = openMarkModal;
  YS.refreshScope = refreshScope;
})();
