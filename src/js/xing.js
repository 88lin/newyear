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
    }

    var seq = 0;
    var timer = null;
    function scheduleDraw(immediate) {
      clearTimeout(timer);
      timer = setTimeout(draw, immediate ? 0 : 90);
    }

    function draw() {
      var my = ++seq;
      var opts = {
        surname: surname,
        word: word,
        template: tpl,
        sealMode: sealMode,
        tradOrder: tradCheck && tradCheck.checked,
        sub: subInput ? subInput.value.trim() : ""
      };
      YS.renderMark(opts).then(function (url) {
        if (my !== seq) return;
        preview.src = url;
        downloadBtn.setAttribute("href", url);
        downloadBtn.setAttribute("download", surname + "-" + word + "-2027.png");
      });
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
      btn.textContent = "正在拼 4 款合集…";
      Promise.all(YS.TEMPLATES.map(function (t) {
        return new Promise(function (res) {
          var c = document.createElement("canvas");
          c.width = 1024; c.height = 1024;
          var ctx = c.getContext("2d");
          // draw via temporary renderMark for consistency then compose
          YS.renderMark({ surname: surname, word: word, template: t.id, sealMode: t.id === "seal" ? "white" : sealMode }).then(function (url) {
            var img = new Image();
            img.onload = function () { ctx.drawImage(img, 0, 0); res(c); };
            img.onerror = function () { res(c); };
            img.src = url;
          });
        });
      })).then(function (canvases) {
        var out = document.createElement("canvas");
        out.width = 2048; out.height = 2048;
        var g = out.getContext("2d");
        g.fillStyle = "#f5efe3";
        g.fillRect(0, 0, 2048, 2048);
        var pad = 32;
        var s = 976;
        canvases.forEach(function (cv, i) {
          var x = pad + (i % 2) * (s + pad * 2 - pad) + (i % 2 ? 0 : 0);
          var xx = (i % 2 === 0) ? pad : (2048 - s - pad);
          var yy = (i < 2) ? pad : (2048 - s - pad);
          g.drawImage(cv, xx, yy, s, s);
        });
        btn.disabled = false;
        btn.textContent = "下载四款拼图（一次看全）";
        YS.openImageModal(out.toDataURL("image/png"), surname + "-" + word + "-四款合集", "四款版式拼在一张图上，方便发给朋友帮你挑");
      });
    });

    renderWords();
    syncTemplateButtons();
    scheduleDraw(true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
