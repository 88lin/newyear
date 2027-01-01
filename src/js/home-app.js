(function () {
  "use strict";

  // Damped spring physics solver matching Framer Motion spring behavior
  // (parameters taken from ui.88lin.eu.org bottom dock: stiffness 340, damping 28, mass 0.85)
  function SpringValue(x0, stiffness, damping, mass) {
    this.x = x0;
    this.v = 0;
    this.target = x0;
    this.k = stiffness;
    this.c = damping;
    this.m = mass;
  }
  SpringValue.prototype.set = function (target, immediate) {
    this.target = target;
    if (immediate) { this.x = target; this.v = 0; }
  };
  SpringValue.prototype.step = function (dt) {
    var steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    var h = dt / steps;
    for (var i = 0; i < steps; i++) {
      var a = (-this.k * (this.x - this.target) - this.c * this.v) / this.m;
      this.v += a * h;
      this.x += this.v * h;
    }
  };
  SpringValue.prototype.settled = function () {
    return Math.abs(this.x - this.target) < 0.05 && Math.abs(this.v) < 0.05;
  };

  function initDock() {
    var seg = document.getElementById("master-seg");
    if (!seg) return;
    var track = seg.querySelector(".seg-track");
    var activePill = seg.querySelector(".seg-active-pill");
    var hoverPill = seg.querySelector(".seg-hover-pill");
    if (!track || !activePill) return;

    hoverPill.style.transition = "opacity .14s ease";
    var buttons = Array.prototype.slice.call(track.querySelectorAll("button[data-view]"));

    var ax = new SpringValue(0, 340, 28, 0.85);
    var aw = new SpringValue(0, 340, 28, 0.85);
    var hx = new SpringValue(0, 420, 34, 0.7);
    var hw = new SpringValue(0, 420, 34, 0.7);

    var rafId = null, lastTs = 0;

    function applyActive() {
      activePill.style.transform = "translateX(" + ax.x.toFixed(2) + "px)";
      activePill.style.width = Math.max(0, aw.x).toFixed(2) + "px";
    }
    function applyHover() {
      hoverPill.style.transform = "translateX(" + hx.x.toFixed(2) + "px)";
      hoverPill.style.width = Math.max(0, hw.x).toFixed(2) + "px";
    }
    function tick(ts) {
      var dt = lastTs ? Math.min(0.064, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      var activeDone = ax.settled() && aw.settled();
      if (!activeDone) {
        ax.step(dt); aw.step(dt); applyActive();
      } else {
        ax.x = ax.target; ax.v = 0; aw.x = aw.target; aw.v = 0; applyActive();
      }
      if (!hx.settled() || !hw.settled()) {
        hx.step(dt); hw.step(dt); applyHover();
      }
      if (activeDone && hx.settled() && hw.settled()) {
        rafId = null; lastTs = 0;
      } else {
        rafId = requestAnimationFrame(tick);
      }
    }
    function wake() {
      if (rafId === null) { lastTs = 0; rafId = requestAnimationFrame(tick); }
    }

    function currentBtn() {
      return track.querySelector("button.active") || buttons[0];
    }
    function syncActive(immediate) {
      var b = currentBtn();
      if (!b) return;
      ax.set(b.offsetLeft, immediate);
      aw.set(b.offsetWidth, immediate);
      if (immediate) applyActive();
      else wake();
    }
    function hideHover() { hoverPill.style.opacity = "0"; }
    function showHover(b) {
      if (!b || b.classList.contains("active")) { hideHover(); return; }
      var isInit = hoverPill.style.opacity !== "1";
      hx.set(b.offsetLeft, isInit);
      hw.set(b.offsetWidth, isInit);
      if (isInit) applyHover();
      hoverPill.style.opacity = "1";
      wake();
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (x) { x.classList.toggle("active", x === btn); });
        var viewId = btn.getAttribute("data-view");
        document.querySelectorAll(".view[data-view-id]").forEach(function (v) {
          v.classList.toggle("active", v.getAttribute("data-view-id") === viewId);
        });
        hideHover();
        syncActive(false);
        // keep clicked pill visible horizontally without vertical page jump
        if (seg.scrollWidth > seg.clientWidth) {
          var targetLeft = btn.offsetLeft - seg.clientWidth / 2 + btn.offsetWidth / 2;
          seg.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
        }
      });
      btn.addEventListener("mouseenter", function () { showHover(btn); });
      btn.addEventListener("focus", function () { showHover(btn); });
    });
    track.addEventListener("mouseleave", hideHover);

    if (window.ResizeObserver) {
      new ResizeObserver(function () { syncActive(true); }).observe(track);
    } else {
      window.addEventListener("resize", function () { syncActive(true); });
    }
    requestAnimationFrame(function () { syncActive(true); });
    window.addEventListener("load", function () { syncActive(true); });
  }

  // ---------------- Homepage wishes / customizer helpers / QA / batch ----------------
  function initHomeData() {
    var W = window.WISHES_DATA || {};
    var scenes = W.scenes || [];
    if (!scenes.length) return;

    function escH(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    }
    function fmtText(it, mode, name) {
      var raw = mode === "long" ? (it.long || it.short) : it.short;
      raw = String(raw || "").replace(/\{name\}/g, name || "").replace(/\{me\}\s*敬上[。！!]?/g, "").replace(/\{me\}/g, "");
      raw = raw.replace(/[，,]{2,}/g, "，").replace(/^[，,\s]+|[，,\s]+$/g, "").trim();
      if (name && raw.indexOf(name) !== 0) raw = name + "，" + raw;
      if (raw && !/[。！？!]$/.test(raw)) raw += "。";
      return raw;
    }

    var curSc = 0, batch = 0, modeW = "short";
    var TINT_POOL = ["rose", "blue", "teal", "lav"];

    function renderBatch() {
      var wrap = document.getElementById("quote-grid");
      if (!wrap) return;
      var sc = scenes[curSc] || scenes[0];
      var nameEl = document.getElementById("w-name");
      var qEl = document.getElementById("w-q");
      var name = nameEl ? nameEl.value.trim() : "";
      var q = qEl ? qEl.value.trim().toLowerCase() : "";

      var titleEl = document.getElementById("w-title");
      var prinEl = document.getElementById("w-principle");
      var countEl = document.getElementById("w-count");
      if (titleEl) titleEl.textContent = q ? ("搜索 · " + qEl.value.trim()) : sc.name;
      if (prinEl) prinEl.textContent = q ? "" : (sc.principle && sc.principle[0] || sc.audience || "");

      var pool = [];
      if (q) {
        scenes.forEach(function (s) {
          s.items.forEach(function (it) {
            if (((it.short || "") + (it.long || "") + (it.tag || "") + s.shortName).toLowerCase().indexOf(q) !== -1) pool.push(it);
          });
        });
      } else pool = sc.items.slice();

      var perBatch = window.innerWidth <= 900 ? 2 : 4;
      if (batch * perBatch >= pool.length && pool.length > 0) batch = 0;

      var slice = [];
      for (var i = 0; i < Math.min(perBatch, pool.length); i++) {
        var it = pool[(batch * perBatch + i) % pool.length];
        if (it) slice.push(it);
      }

      wrap.innerHTML = "";
      slice.forEach(function (it, i) {
        var t = TINT_POOL[i % TINT_POOL.length];
        var txt = fmtText(it, modeW, name);
        var art = document.createElement("article");
        art.className = "qcard wish-card";
        art.setAttribute("data-t", t);
        art.innerHTML =
          '<div class="qc-top"><span class="qc-tag">' + escH(it.tag || "精选") + '</span><span class="qc-no">' + String(batch * perBatch + i + 1).padStart(2, "0") + "</span></div>" +
          '<p class="qc-text wish-text">' + escH(txt) + "</p>" +
          '<div class="qc-foot"><span class="qc-tip">' + escH(it.tip || "复制后去微信粘贴") + '</span>' +
          '<div class="qc-btns"><button type="button" class="btn btn-white btn-sm" data-act="card">做福卡</button>' +
          '<button type="button" class="btn btn-blue btn-sm" data-act="copy">复制</button></div></div>';
        wrap.appendChild(art);
      });

      var nextBtn = document.getElementById("btn-batch");
      var pages = Math.max(1, Math.ceil(pool.length / perBatch));
      if (nextBtn) nextBtn.textContent = pool.length > perBatch ? ("换一组 ↻ (" + (batch + 1) + "/" + pages + ")") : "换一组 ↻";
      if (countEl) countEl.textContent = q ? ("找到 " + pool.length + " 条") : ("共 " + pool.length + " 条 · 每次 " + perBatch + " 条");
    }

    var idxEl = document.getElementById("scene-index-list");
    if (idxEl) {
      idxEl.addEventListener("click", function (e) {
        var b = e.target.closest(".idx-btn");
        if (!b) return;
        curSc = parseInt(b.getAttribute("data-idx-sc"), 10) || 0;
        batch = 0;
        var qEl = document.getElementById("w-q");
        if (qEl) qEl.value = "";
        Array.prototype.forEach.call(idxEl.querySelectorAll(".idx-btn"), function (x) { x.classList.toggle("active", x === b); });
        renderBatch();
      });
    }
    var batchBtn = document.getElementById("btn-batch");
    if (batchBtn) batchBtn.addEventListener("click", function () { batch++; renderBatch(); });
    var wq = document.getElementById("w-q");
    if (wq) wq.addEventListener("input", function () { batch = 0; renderBatch(); });
    var wn = document.getElementById("w-name");
    if (wn) wn.addEventListener("input", renderBatch);
    var wm = document.getElementById("w-mode");
    if (wm) wm.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      modeW = b.getAttribute("data-m");
      batch = 0;
      Array.prototype.forEach.call(wm.querySelectorAll("button"), function (x) { x.classList.toggle("active", x === b); });
      renderBatch();
    });
    renderBatch();

    // QA reader
    var faqs = W.faqs || [];
    var qaListEl = document.getElementById("qa-list");
    if (qaListEl && faqs.length) {
      var curQ = 0;
      function renderQA() {
        var f = faqs[curQ] || faqs[0];
        var titleEl = document.getElementById("qa-title");
        var aEl = document.getElementById("qa-a");
        if (titleEl) titleEl.textContent = f.q;
        if (aEl) aEl.textContent = f.a;
        var sc = scenes.find(function (s) { return s.id === f.sceneId; }) || scenes[0];
        var pool = sc ? sc.items : [];
        var picks = f.items && f.items.length ? f.items.slice(0, 3) : pool.slice(0, 3);
        var box = document.getElementById("qa-picks");
        if (!box) return;
        box.innerHTML = "";
        picks.forEach(function (it, i) {
          var d = document.createElement("div");
          d.className = "qa-pick";
          d.setAttribute("data-t", ["blue", "rose", "teal"][i % 3]);
          d.innerHTML = '<p>' + escH(it.short) + '</p><button type="button" class="btn btn-blue btn-sm" data-copy-t="' + escH(it.short) + '">复制</button>';
          box.appendChild(d);
        });
      }
      qaListEl.addEventListener("click", function (e) {
        var b = e.target.closest(".qa-q");
        if (!b) return;
        curQ = parseInt(b.getAttribute("data-qi"), 10) || 0;
        Array.prototype.forEach.call(qaListEl.querySelectorAll(".qa-q"), function (x) { x.classList.toggle("active", x === b); });
        renderQA();
      });
      qaListEl.innerHTML = faqs.map(function (f, i) {
        return '<button type="button" class="qa-q' + (i === 0 ? " active" : "") + '" data-qi="' + i + '">' + escH(f.q) + "</button>";
      }).join("");
      var picksEl = document.getElementById("qa-picks");
      if (picksEl) picksEl.addEventListener("click", function (e) {
        var b = e.target.closest("[data-copy-t]");
        if (b) window.YS.copy(b.getAttribute("data-copy-t"), "已复制这条话术");
      });
      renderQA();
    }
  }


  function initHomeHb() {
    var grid = document.getElementById("hb-grid-home");
    var cdEl = document.getElementById("next-grab-cd");
    var whenEl = document.getElementById("next-grab-when");
    var C = window.COVERS_DATA || { items: [] };
    var items = C.items || [];
    if (!grid) return;

    function escH(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
    var KIND_TXT = { A: "官方直领", B: "小程序领取", C: "公众号", D: "任务领取" };

    function tickCd() {
      if (!cdEl) return;
      var now = Date.now(), best = null;
      items.forEach(function (it) {
        if (!it.dailyStart || !it.endDate || it.upcoming) return;
        var end = Date.parse(it.endDate);
        if (isNaN(end) || end < now) return;
        var p = String(it.dailyStart).split(":");
        var d = new Date();
        d.setHours(parseInt(p[0], 10) || 10, parseInt(p[1], 10) || 0, 0, 0);
        if (d.getTime() <= now) d.setDate(d.getDate() + 1);
        if (d.getTime() > end) return;
        if (!best || d.getTime() < best.t) best = { t: d.getTime(), brand: it.brand, hm: it.dailyStart };
      });
      if (best) {
        var s = Math.max(0, Math.floor((best.t - now) / 1000));
        var h = String(Math.floor(s / 3600)).padStart(2, "0"), m = String(Math.floor(s % 3600 / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
        cdEl.textContent = h + ":" + m + ":" + ss;
        if (whenEl) whenEl.textContent = "下一场开抢：" + best.brand + " · 每天 " + best.hm + " 补货场";
      } else {
        cdEl.textContent = "先到先得";
        if (whenEl) whenEl.textContent = "官方直领入口持续开放中（按本机时间）";
      }
    }

    var curF = "now", hbBatch = 0;
    function renderHbHome() {
      var now = Date.now();
      var list = items.filter(function (it) {
        var e = it.endDate ? Date.parse(it.endDate) : Infinity;
        if (curF === "now") return e >= now;
        if (curF === "A") return it.kind === "A" && e >= now;
        if (curF === "B") return it.kind === "B" && e >= now;
        return true;
      });
      if (curF !== "all") {
        var seen = {};
        list = list.filter(function (it) { if (seen[it.brand]) return false; seen[it.brand] = true; return true; });
      }
      var per = 4;
      var pages = Math.max(1, Math.ceil(list.length / per));
      if (hbBatch >= pages) hbBatch = 0;
      var slice = [];
      for (var i = 0; i < Math.min(per, list.length); i++) slice.push(list[(hbBatch * per + i) % list.length]);

      grid.innerHTML = "";
      var tints = ["teal", "blue", "rose", "lav"];
      slice.forEach(function (it, i) {
        if (!it) return;
        var copyVal = it.showUrl || it.miniShortCode || it.miniName || it.offKeyword || it.mpUrl || "";
        var lbl = it.showUrl ? "复制官方直链" : (it.miniShortCode ? "复制小程序短链" : (it.offKeyword ? "复制关键词" : "复制领取入口"));
        var c = document.createElement("article");
        c.className = "hb-card";
        c.setAttribute("data-t", tints[i % 4]);
        c.innerHTML =
          '<div class="hb-head"><div class="hb-brand-row"><div class="hb-seal">' + escH(String(it.brand || "福").charAt(0)) + '</div><div>' +
          '<div class="hb-title">' + escH(it.title || it.brand) + '</div><div class="hb-sub">' + escH(KIND_TXT[it.kind] || "活动") + '</div></div></div></div>' +
          '<div class="hb-meta">' + escH(it.startText || "以官方公示为准") + '</div>' +
          '<div class="wish-actions" style="margin-top:auto;padding-top:4px;border:0"><button type="button" class="btn btn-blue btn-sm hb-copy-home" data-u="' + escH(copyVal) + '">' + lbl + '</button>' +
          (it.mpUrl && it.mpUrl !== copyVal ? '<button type="button" class="btn btn-white btn-sm hb-copy-home" data-u="' + escH(it.mpUrl) + '">复制推文链接</button>' : "") + "</div>";
        grid.appendChild(c);
      });

      var batchBtn = document.getElementById("hb-batch-home");
      if (batchBtn) batchBtn.style.display = pages > 1 ? "inline-flex" : "none";
      if (batchBtn) batchBtn.textContent = "换一批 (" + (hbBatch + 1) + "/" + pages + ")";
    }

    grid.addEventListener("click", function (e) {
      var b = e.target.closest(".hb-copy-home");
      if (b) window.YS.copy(b.getAttribute("data-u"), "已复制！请粘贴到手机微信内操作");
    });
    var fbar = document.querySelector("[data-hb-filter-bar]");
    if (fbar) fbar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-f]");
      if (!b) return;
      curF = b.getAttribute("data-f");
      hbBatch = 0;
      Array.prototype.forEach.call(fbar.querySelectorAll("button"), function (x) { x.classList.toggle("active", x === b); });
      renderHbHome();
    });
    var bBtn = document.getElementById("hb-batch-home");
    if (bBtn) bBtn.addEventListener("click", function () { hbBatch++; renderHbHome(); });

    renderHbHome();
    tickCd();
    setInterval(tickCd, 1000);
  }

  function init() {
    initDock();
    initHomeData();
    initHomeHb();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
