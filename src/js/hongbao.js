(function () {
  "use strict";

  function parseEnd(el) {
    var s = el.getAttribute("data-end");
    if (!s) return Infinity;
    var t = Date.parse(s);
    return isNaN(t) ? Infinity : t;
  }

  function parseStart(el) {
    var s = el.getAttribute("data-start");
    if (!s) return 0;
    var t = Date.parse(s);
    return isNaN(t) ? 0 : t;
  }

  function todayAt(hhmm, offsetDays) {
    var parts = (hhmm || "10:00").split(":");
    var h = parseInt(parts[0], 10) || 0;
    var m = parseInt(parts[1], 10) || 0;
    var d = new Date();
    d.setSeconds(0, 0);
    d.setDate(d.getDate() + (offsetDays || 0));
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  function nextSlot(el, now) {
    var end = parseEnd(el);
    var start = parseStart(el);
    var daily = el.getAttribute("data-daily") || "";

    if (daily && /^\d{1,2}:\d{2}$/.test(daily)) {
      for (var off = 0; off <= 2; off++) {
        var t = todayAt(daily, off);
        if (t > end) return null;
        if (t >= start && t >= now - 60000) return t;
      }
      return null;
    }
    if (start > now && start <= end) return start;
    if (now <= end) {
      var d0 = new Date();
      d0.setHours(0, 0, 0, 0);
      return Math.max(now, d0.getTime());
    }
    return null;
  }

  function fmtDur(ms) {
    if (ms < 0) ms = 0;
    var s = Math.floor(ms / 1000);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    function pad(n) { return n < 10 ? "0" + n : "" + n; }
    if (h >= 24) {
      var d = Math.floor(h / 24);
      return d + " 天 " + pad(h % 24) + " 时 " + pad(m) + " 分";
    }
    return pad(h) + ":" + pad(m) + ":" + pad(sec);
  }

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }

  function beep() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      [0, 0.22, 0.44].forEach(function (delay, i) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = i === 2 ? 880 : 659.25;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
        g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + delay + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.45);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.5);
      });
    } catch (e) {}
  }

  var REMIND_KEY = "ys-hb-remind-v1";
  function getReminders() {
    try { return JSON.parse(localStorage.getItem(REMIND_KEY) || "{}"); } catch (e) { return {}; }
  }
  function setReminders(obj) {
    try { localStorage.setItem(REMIND_KEY, JSON.stringify(obj)); } catch (e) {}
  }

  function init() {
    var hasCards = document.getElementById("hb-grid");
    var hasHeroCountdown = document.getElementById("next-grab-cd");
    if (!hasCards && !hasHeroCountdown) return;

    var grid = document.getElementById("hb-grid");
    var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll(".hb-card")) : [];
    var reminders = getReminders();
    var firedKeys = {};
    var activeFilter = "now";
    var searchEl = document.getElementById("hb-search");

    // restore reminder button states
    cards.forEach(function (c) {
      var id = c.getAttribute("data-id");
      var btn = c.querySelector("[data-remind]");
      if (btn && reminders[id]) {
        btn.classList.add("btn-primary");
        btn.textContent = "已设到点提醒 ✓";
      }
    });

    function nextGlobalSlot(now) {
      var best = null;
      var pool = cards;
      if (!pool.length && window.COVERS_DATA && window.COVERS_DATA.items) {
        // fallback build lightweight pseudo elements from data for homepage
        pool = window.COVERS_DATA.items.map(function (it) {
          var fake = document.createElement("div");
          if (it.endDate) fake.setAttribute("data-end", it.endDate);
          if (it.startDate) fake.setAttribute("data-start", it.startDate);
          if (it.dailyStart) fake.setAttribute("data-daily", it.dailyStart);
          fake._brand = it.brand;
          fake._title = it.title;
          fake._daily = it.dailyStart || "";
          return fake;
        });
      }
      pool.forEach(function (c) {
        var ns = nextSlot(c, now);
        if (ns && ns > now && (!best || ns < best.time)) {
          var label = c._brand || (c.querySelector(".hb-title") ? c.querySelector(".hb-title").textContent : "") || "";
          var hm = c.getAttribute("data-daily") || c._daily || "";
          var d = new Date(ns);
          var dayTxt = (d.getDate() === new Date().getDate()) ? "今天" : "明天";
          best = { time: ns, label: label, when: (hm ? dayTxt + " " + hm : "即将开抢") };
        }
      });
      return best;
    }

    function updateCountdowns() {
      var now = Date.now();
      var best = nextGlobalSlot(now);

      var elName = document.getElementById("next-grab-name");
      var elCd = document.getElementById("next-grab-cd");
      var elWhen = document.getElementById("next-grab-when");
      if (best) {
        if (elName) elName.textContent = best.label;
        if (elCd) elCd.textContent = fmtDur(best.time - now);
        if (elWhen) elWhen.textContent = best.when + " 开抢" + (best.label ? " · " + best.label : "");
      } else {
        if (elCd) elCd.textContent = "持续更新中";
        if (elWhen) elWhen.textContent = "春节档更多品牌场次整理中，先收藏本页";
      }

      // count immediate-claim (non-daily, non-upcoming, in-window with official link/code)
      var immCount = 0;
      var statSource = cards.length ? cards : (window.COVERS_DATA && window.COVERS_DATA.items ? window.COVERS_DATA.items : []);
      var onHbPage = location.pathname.indexOf("hongbao") !== -1;
      statSource.forEach(function (c) {
        var isDom = c && typeof c.getAttribute === "function" && c.tagName === "ARTICLE";
        var eIso = isDom ? c.getAttribute("data-end") : c.endDate;
        var sIso = isDom ? c.getAttribute("data-start") : "";
        var eT = eIso ? Date.parse(eIso) : Infinity;
        var sT = sIso ? Date.parse(sIso) : 0;
        if (isNaN(eT)) eT = Infinity;
        if (isNaN(sT)) sT = 0;
        if (eT >= now && sT <= now) immCount++;
      });
      Array.prototype.forEach.call(document.querySelectorAll("#next-grab-now"), function (el) {
        if (immCount <= 0) { el.textContent = ""; return; }
        el.textContent = onHbPage ? ("当前进行中 " + immCount + " 场 · 下方已自动把快开抢的排在前面") : ("进行中 " + immCount + " 场（含官方直链/公众号入口）· 点进来看 ↗");
      });

      var homeActive = document.getElementById("home-hb-active");

      cards.forEach(function (c) {
        var end = parseEnd(c);
        var start = parseStart(c);
        var daily = c.getAttribute("data-daily") || "";
        var slot = nextSlot(c, now);
        var cdEl = c.querySelector("[data-cd]");
        var badge = c.querySelector("[data-cd-label]");
        var expired = end < now;

        if (expired) {
          if (cdEl) cdEl.textContent = "本场已结束";
          c.classList.add("expired");
        } else {
          c.classList.remove("expired");
          if (start > now) {
            if (cdEl) cdEl.textContent = fmtDur(start - now);
            if (badge) badge.textContent = "距活动开始";
          } else if (daily && slot && slot > now) {
            var d = new Date(slot);
            if (cdEl) cdEl.textContent = fmtDur(slot - now);
            if (badge) badge.textContent = (d.getDate() === new Date().getDate() ? "今日 " : "明日 ") + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + " 场倒计时";
          } else {
            if (cdEl) cdEl.textContent = "进行中 · 先到先得";
            if (badge) badge.textContent = "当前状态";
          }
        }

        // reminder trigger
        var id = c.getAttribute("data-id");
        if (reminders[id] && slot && slot - now <= 2000 && slot - now >= -3000) {
          var fkey = id + "_" + slot;
          if (!firedKeys[fkey]) {
            firedKeys[fkey] = true;
            beep();
            var hbTitle = c.querySelector(".hb-title");
            window.YS.toast("开抢提醒：" + (hbTitle ? hbTitle.textContent : "红包封面") + " 到点啦，快回活动页！", 6000);
            c.style.boxShadow = "0 0 0 3px rgba(37,99,235,.5), 0 16px 40px -14px rgba(37,99,235,.35)";
            if (window.Notification && Notification.permission === "granted") {
              try { new Notification("红包封面开抢提醒", { body: (hbTitle ? hbTitle.textContent : "") + " 到点开抢，快回活动页！" }); } catch (e) {}
            }
          }
        }
      });

      if (homeActive) homeActive.textContent = String(immCount);
      var statActive = document.getElementById("hb-stat-active");
      if (statActive) statActive.textContent = String(activeCount);

      if (grid) {
        // sort visible candidates by nearest slot
        var q = searchEl ? searchEl.value.trim().toLowerCase() : "";
        var sorted = cards.slice().sort(function (a, b) {
          var ea = parseEnd(a) < now ? 1 : 0;
          var eb = parseEnd(b) < now ? 1 : 0;
          if (ea !== eb) return ea - eb;
          var sa = nextSlot(a, now) || Infinity;
          var sb = nextSlot(b, now) || Infinity;
          return sa - sb;
        });

        var shown = 0;
        sorted.forEach(function (c) {
          grid.appendChild(c);
          var kind = c.getAttribute("data-kind");
          var exp = parseEnd(c) < now;
          var st = parseStart(c) > now;
          var vis = true;
          if (activeFilter === "now") vis = !exp && !st;
          else if (activeFilter === "upcoming") vis = (st || c.getAttribute("data-upcoming") === "1") && !exp;
          else if (activeFilter === "A" || activeFilter === "B" || activeFilter === "C") vis = kind === activeFilter && !exp;
          else if (activeFilter === "all") vis = true;

          if (q) {
            var hay = (c.textContent || "").toLowerCase();
            if (hay.indexOf(q) === -1) vis = false;
          }
          c.classList.toggle("hidden", !vis);
          if (vis) shown++;
        });

        var foldBtn = document.getElementById("hb-fold-btn");
        var foldN = grid.getAttribute("data-fold") ? parseInt(grid.getAttribute("data-fold"), 10) : 0;
        if (foldN && !q && activeFilter !== "all") {
          var seenShown = 0;
          sorted.forEach(function (c) {
            if (c.classList.contains("hidden")) return;
            seenShown++;
            if (seenShown > foldN && !grid.hasAttribute("data-expanded")) {
              c.classList.add("hidden");
            }
          });
          if (foldBtn) {
            foldBtn.classList.toggle("hidden", shown <= foldN);
            foldBtn.textContent = grid.hasAttribute("data-expanded") ? "收起列表 ▴" : ("展开全部 " + shown + " 场 ▾");
          }
        } else if (foldBtn) {
          foldBtn.classList.add("hidden");
        }

        var cntEl = document.getElementById("hb-shown-count");
        if (cntEl) cntEl.textContent = String(shown);
        var emptyEl = document.getElementById("hb-empty");
        if (emptyEl) emptyEl.classList.toggle("hidden", shown > 0);
      }
    }

    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-hb-filter],[data-hb-copy],[data-remind],[data-hb-fold-toggle]") : null;
      if (!t) return;
      if (t.hasAttribute("data-hb-fold-toggle")) {
        if (grid.hasAttribute("data-expanded")) grid.removeAttribute("data-expanded");
        else grid.setAttribute("data-expanded", "1");
        updateCountdowns();
        return;
      }
      if (t.hasAttribute("data-hb-filter")) {
        activeFilter = t.getAttribute("data-hb-filter");
        Array.prototype.forEach.call(document.querySelectorAll("[data-hb-filter]"), function (b) {
          b.classList.toggle("active", b === t);
        });
        updateCountdowns();
      } else if (t.hasAttribute("data-hb-copy")) {
        window.YS.copy(t.getAttribute("data-hb-copy"), t.getAttribute("data-hb-msg") || "已复制");
      } else if (t.hasAttribute("data-remind")) {
        var card = t.closest(".hb-card");
        var id = card.getAttribute("data-id");
        if (reminders[id]) {
          delete reminders[id];
          t.classList.remove("btn-primary");
          t.textContent = "开抢响铃提醒";
        } else {
          reminders[id] = 1;
          t.classList.add("btn-primary");
          t.textContent = "已设到点提醒 ✓";
          if (window.Notification && Notification.permission === "default") {
            try { Notification.requestPermission(); } catch (e) {}
          }
          window.YS.toast("已设提醒：请保持本页面开着，到点会响铃提示");
        }
        setReminders(reminders);
      }
    });

    if (searchEl) searchEl.addEventListener("input", updateCountdowns);
    updateCountdowns();
    setInterval(updateCountdowns, 1000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
