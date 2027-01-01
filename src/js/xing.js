(function () {
  "use strict";

  function init() {
    var root = document.getElementById("xing-studio");
    if (!root || !window.YS) return;
    var YS = window.YS;
    var W = window.WISHES_DATA || {};
    var params = new URLSearchParams(location.search);

    var surname = (params.get("xing") || root.getAttribute("data-default-surname") || "杨").trim().charAt(0);
    var word = params.get("word") || root.getAttribute("data-default-word") || "";
    var tpl = params.get("tpl") || "round";
    var sealMode = "white";
    var ratio = "1:1";

    var sInput = document.getElementById("sx-surname");
    var wordsBox = document.getElementById("sx-words");
    var customInput = document.getElementById("sx-custom-word");
    var preview = document.getElementById("sx-preview");
    var downloadBtn = document.getElementById("sx-download");
    var subInput = document.getElementById("sx-sub");
    var tradCheck = document.getElementById("sx-trad");
    var modeRow = document.getElementById("sx-sealmode-row");

    if (!word) {
      var ws = wordsFor(surname);
      word = ws.length ? ws[0] : "三羊开泰";
    }

    function wordsFor(s) {
      var arr = [];
      if (W.surnames && Array.isArray(W.surnames[s])) arr = arr.concat(W.surnames[s]);
      return arr.slice(0, 3);
    }

    var GOAT_CLASSIC = (W.goatPhrases && W.goatPhrases.classic ? W.goatPhrases.classic : ["三羊开泰", "平安喜乐", "万事顺遂", "岁岁平安"]).slice(0, 6);
    var GOAT_PUN = (W.goatPhrases && W.goatPhrases.pun ? W.goatPhrases.pun : ["喜气羊羊", "羊羊得意", "羊帆起航"]).slice(0, 4);

    function renderWords() {
      var sw = wordsFor(surname);
      var html = "";
      if (sw.length) {
        html += sw.map(function (w) {
          return '<button type="button" class="word-opt' + (w === word ? " active" : "") + '" data-w="' + YS.esc(w) + '">' + YS.esc(w) + "</button>";
        }).join("");
      } else {
        html += '<span style="font-size:12.5px;color:var(--muted);align-self:center">这个姓氏暂无收录谐音梗，可用右侧羊年通用吉语或自定义词</span>';
      }
      html += '<div style="width:100%;font-size:12px;color:var(--muted);margin-top:6px">羊年通用吉语（不嵌姓也好看）</div>';
      html += GOAT_CLASSIC.concat(GOAT_PUN).map(function (w) {
        return '<button type="button" class="word-opt' + (w === word ? " active" : "") + '" data-w="' + YS.esc(w) + '">' + YS.esc(w) + "</button>";
      }).join("");
      wordsBox.innerHTML = html;
    }

    function syncTemplateButtons() {
      Array.prototype.forEach.call(root.querySelectorAll("[data-tpl]"), function (b) {
        b.classList.toggle("active", b.getAttribute("data-tpl") === tpl);
      });
      Array.prototype.forEach.call(root.querySelectorAll("[data-smode]"), function (b) {
        b.classList.toggle("btn-primary", b.getAttribute("data-smode") === sealMode);
      });
      modeRow.style.display = (tpl === "seal" || tpl === "initial") ? "flex" : "none";
      Array.prototype.forEach.call(document.querySelectorAll("#sx-ratio [data-ratio]"), function (b) {
        b.classList.toggle("active", b.getAttribute("data-ratio") === ratio);
      });
    }

    var seq = 0;
    var timer = null;
    function scheduleDraw(immediate) {
      clearTimeout(timer);
      timer = setTimeout(draw, immediate ? 0 : 90);
    }

    var thumbSeq = 0, thumbTimer = null;
    function scheduleThumbs() {
      clearTimeout(thumbTimer);
      thumbTimer = setTimeout(function () {
        var my = ++thumbSeq;
        YS.TEMPLATES.forEach(function (t) {
          YS.renderMark({ surname: surname, word: word, template: t.id, sealMode: "white", size: 180 }).then(function (url) {
            if (my !== thumbSeq) return;
            Array.prototype.forEach.call(root.querySelectorAll('.tpl-btn[data-tpl="' + t.id + '"] .tpl-thumb'), function (img) { img.src = url; });
          });
        });
      }, 160);
    }

    function draw() {
      var my = ++seq;
      var opts = {
        surname: surname,
        word: word,
        template: tpl,
        sealMode: sealMode,
        tradOrder: tradCheck && tradCheck.checked,
        sub: subInput ? subInput.value.trim() : "",
        ratio: ratio
      };
      YS.renderMark(opts).then(function (url) {
        if (my !== seq) return;
        preview.src = url;
        preview.style.aspectRatio = ratio === "9:16" ? "9 / 16" : "1 / 1";
        preview.style.maxWidth = ratio === "9:16" ? "256px" : "380px";
        downloadBtn.setAttribute("href", url);
        downloadBtn.setAttribute("download", surname + "-" + word + (ratio === "9:16" ? "-手机壁纸.png" : "-微信头像.png"));
      });
      scheduleThumbs();
      var url = new URL(location.href);
      url.searchParams.set("xing", surname);
      url.searchParams.set("word", word);
      url.searchParams.set("tpl", tpl);
      try { history.replaceState(null, "", url.toString()); } catch (e) {}
    }

    sInput.value = surname;
    sInput.addEventListener("input", function () {
      var v = sInput.value.trim().charAt(0);
      if (!v) return;
      surname = v;
      var ws = wordsFor(surname);
      if (ws.length && word.indexOf(surname) === -1) word = ws[0];
      renderWords();
      scheduleDraw();
    });

    document.addEventListener("click", function (e) {
      var j = e.target.closest ? e.target.closest("[data-word-jump]") : null;
      if (j) {
        e.preventDefault();
        word = j.getAttribute("data-word-jump");
        customInput.value = "";
        renderWords();
        scheduleDraw(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    wordsBox.addEventListener("click", function (e) {
      var b = e.target.closest("[data-w]");
      if (!b) return;
      word = b.getAttribute("data-w");
      customInput.value = "";
      renderWords();
      scheduleDraw(true);
    });

    customInput.addEventListener("input", function () {
      var v = customInput.value.replace(/\s+/g, "").slice(0, 8);
      if (v.length >= 2) {
        word = v;
        Array.prototype.forEach.call(wordsBox.querySelectorAll("[data-w]"), function (b) {
          b.classList.toggle("active", b.getAttribute("data-w") === word);
        });
        scheduleDraw();
      }
    });

    root.addEventListener("click", function (e) {
      var tb = e.target.closest("[data-tpl]");
      if (tb) { tpl = tb.getAttribute("data-tpl"); syncTemplateButtons(); scheduleDraw(true); return; }
      var mb = e.target.closest("[data-smode]");
      if (mb) { sealMode = mb.getAttribute("data-smode"); syncTemplateButtons(); scheduleDraw(true); return; }
      var rb = e.target.closest("[data-ratio]");
      if (rb) { ratio = rb.getAttribute("data-ratio"); syncTemplateButtons(); scheduleDraw(true); return; }
    });

    if (tradCheck) tradCheck.addEventListener("change", function () { scheduleDraw(true); });
    if (subInput) subInput.addEventListener("input", function () { scheduleDraw(); });

    document.getElementById("sx-view").addEventListener("click", function () {
      YS.openImageModal(preview.src, surname + "姓" + word + "字标", "微信内长按图片即可保存为头像或发好友");
    });
    preview.addEventListener("click", function () {
      YS.openImageModal(preview.src, surname + "姓" + word + "字标", "微信内长按图片即可保存为头像或发好友");
    });

    document.getElementById("sx-copy-caption").addEventListener("click", function () {
      var cap = "2027 丁未羊年，给自己的姓氏做了一张字标：「" + word + "」。红底金环配姓氏，拜年头像不用撞款了。";
      YS.copy(cap, "分享文案已复制，配图一起发更有心意");
    });

    document.getElementById("sx-share-link").addEventListener("click", function () {
      YS.copy(location.href, "带参数的专属链接已复制，朋友点开就是这个字");
    });

    document.getElementById("sx-grid4").addEventListener("click", function () {
      var btn = document.getElementById("sx-grid4");
      btn.disabled = true;
      var oldLabel = btn.textContent;
      btn.textContent = "正在拼六款合集…";
      var templates = YS.TEMPLATES;
      Promise.all(templates.map(function (t) {
        return new Promise(function (res) {
          YS.renderMark({ surname: surname, word: word, template: t.id, sealMode: (t.id === "seal" || t.id === "initial") ? "white" : sealMode }).then(function (url) {
            var img = new Image();
            img.onload = function () { res(img); };
            img.onerror = function () { res(null); };
            img.src = url;
          });
        });
      })).then(function (imgs) {
        var cols = 3, rows = Math.ceil(templates.length / cols);
        var s = 760, gap = 40, pad = 48;
        var out = document.createElement("canvas");
        out.width = pad * 2 + cols * s + (cols - 1) * gap;
        out.height = pad * 2 + rows * s + (rows - 1) * gap + 110;
        var g = out.getContext("2d");
        g.fillStyle = "#FAFBFF";
        g.fillRect(0, 0, out.width, out.height);
        imgs.forEach(function (im, i) {
          if (!im) return;
          var xx = pad + (i % cols) * (s + gap);
          var yy = pad + Math.floor(i / cols) * (s + gap);
          g.drawImage(im, xx, yy, s, s);
        });
        g.fillStyle = "#1D4ED8";
        g.font = "600 36px sans-serif";
        g.textAlign = "center";
        g.fillText(surname + " · " + word + "（共 " + templates.length + " 款版式）", out.width / 2, out.height - 40);
        btn.disabled = false;
        btn.textContent = oldLabel;
        YS.openImageModal(out.toDataURL("image/png"), surname + "-" + word + "-六款合集", "六款版式拼在一张图上，长按可直接保存或发朋友圈让朋友帮你挑");
      });
    });

    var sf = document.getElementById("surname-filter");
    if (sf) {
      sf.addEventListener("input", function () {
        var q = sf.value.trim();
        Array.prototype.forEach.call(document.querySelectorAll("#surname-cloud-links .surname-cell"), function (a) {
          a.style.display = !q || a.textContent.indexOf(q) !== -1 ? "" : "none";
        });
      });
    }

    renderWords();
    syncTemplateButtons();
    scheduleDraw(true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
