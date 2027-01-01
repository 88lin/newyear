import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");
const BASE_URL = (process.env.SITE_URL || "https://88lin.github.io/newyear").replace(/\/+$/, "");
const UPDATED = process.env.SITE_DATE || new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
const BRAND = "新年体面局";
const AUTHOR_NAME = "茉灵智库（88lin）";
const AUTHOR_URL = "https://dev.88lin.eu.org/";

function loadWindowData(relFile, key) {
  const full = path.join(ROOT, relFile);
  if (!fs.existsSync(full)) {
    console.warn(`[warn] data file missing: ${relFile}`);
    return key === "COVERS_DATA" ? { updatedAt: UPDATED, items: [] } : {};
  }
  const code = fs.readFileSync(full, "utf8");
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: full });
  return sandbox.window[key] || {};
}

const W = loadWindowData("src/data/wishes-data.js", "WISHES_DATA");
const C = loadWindowData("src/data/covers-data.js", "COVERS_DATA");

const SURNAMES_SLUGS = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "surnames-slugs.json"), "utf8"));

const esc = (s) =>
  String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/<\//g, "<\\/")}</script>`;

function cleanSlug(s, fallback) {
  const v = String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return v || fallback;
}

function normItem(it) {
  if (typeof it === "string") return { short: it, long: it, tag: "通用", tip: "" };
  const short = String(it.short || it.long || "").trim();
  const long = String(it.long || it.short || "").trim();
  return { short, long, tag: String(it.tag || "通用").trim(), tip: String(it.tip || it.note || "").trim() };
}

const scenes = (W.scenes || []).map((sc, i) => ({
  id: String(sc.id || `scene-${i}`),
  slug: cleanSlug(sc.slug || sc.id, `scene-${i + 1}`),
  name: String(sc.name || sc.shortName || "拜年话术").trim(),
  shortName: String(sc.shortName || sc.name || "拜年话术").trim(),
  audience: String(sc.audience || "").trim(),
  principle: Array.isArray(sc.principle)
    ? sc.principle.map((p) => String(p).trim()).filter(Boolean)
    : String(sc.principle || "")
        .split(/[。；;\n]+/)
        .map((p) => p.trim())
        .filter((p) => p.length > 6),
  items: (sc.items || []).map(normItem).filter((x) => x.short)
}));

const sceneById = Object.fromEntries(scenes.map((sc) => [sc.id, sc]));

// FAQ slugs: ensure unique ASCII
const faqs = [];
const usedFaqSlugs = new Set();
(W.faqs || []).forEach((f, i) => {
  const q = String(f.q || "").trim();
  if (!q) return;
  let slug = cleanSlug(f.slug, `qa-${i + 1}`);
  while (usedFaqSlugs.has(slug)) slug = `${slug}-${i + 1}`;
  usedFaqSlugs.add(slug);
  const picks = (Array.isArray(f.items) && f.items.length ? f.items : []).map(normItem).filter((x) => x.short);
  faqs.push({
    slug,
    sceneId: String(f.sceneId || ""),
    q,
    a: String(f.a || "").trim(),
    items: picks.length ? picks.slice(0, 3) : [],
  });
});

// Surnames
const rawSurnames = W.surnames || {};
const surnameChars = Object.keys(rawSurnames).filter((s) => s && /^[\u4e00-\u9fff]$/.test(s));
// order: frequency order if present in SURNAMES_SLUGS order
const orderIndex = Object.keys(SURNAMES_SLUGS);
surnameChars.sort((a, b) => {
  const ia = orderIndex.indexOf(a);
  const ib = orderIndex.indexOf(b);
  return (ia === -1 ? 9999 : ia) - (ib === -1 ? 9999 : ib);
});

const surnames = [];
const usedSurnameSlugs = new Set();
for (const ch of surnameChars) {
  const base = SURNAMES_SLUGS[ch] || `s${ch.charCodeAt(0).toString(36)}`;
  let slug = base;
  let n = 2;
  while (usedSurnameSlugs.has(slug)) slug = `${base}-${n++}`;
  usedSurnameSlugs.add(slug);
  const words = Array.from(new Set((rawSurnames[ch] || []).map((w) => String(w).trim()).filter(Boolean))).slice(0, 4);
  const markFile = path.join(ROOT, "assets", "previews", "marks", `${slug}.jpg`);
  const previewRel = fs.existsSync(markFile) ? `assets/previews/marks/${slug}.jpg` : "assets/previews/samples/yang-round.jpg";
  surnames.push({ ch, slug, words, previewRel });
}
const surnameSlugMap = Object.fromEntries(surnames.map((x) => [x.ch, x.slug]));
const goatClassic = (W.goatPhrases && W.goatPhrases.classic ? W.goatPhrases.classic : []).slice(0, 16);
const goatPun = (W.goatPhrases && W.goatPhrases.pun ? W.goatPhrases.pun : []).slice(0, 16);

// ---------- shared HTML fragments ----------

function relFor(depth) {
  return depth === 0 ? "" : "../".repeat(depth);
}

function topbar(active, depth) {
  const rel = relFor(depth);
  const items = [
    { href: `${rel}index.html`, label: "首页", key: "home" },
    { href: `${rel}bainian/`, label: "拜年回话", key: "bainian" },
    { href: `${rel}xing/`, label: "姓氏字标", key: "xing" },
    { href: `${rel}hongbao/`, label: "红包封面日历", key: "hongbao" },
    { href: `${rel}faq/`, label: "高频问答", key: "faq" },
  ];
  return `<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="${rel}index.html"><span class="seal-mini">吉</span><span>${BRAND}</span></a>
    <nav class="nav" aria-label="主导航">
      ${items.map((it) => `<a href="${it.href}"${it.key === active ? ' class="active" aria-current="page"' : ""}>${it.label}</a>`).join("\n      ")}
    </nav>
  </div>
</header>`;
}

function footer(depth) {
  const rel = relFor(depth);
  const keyScenes = scenes.slice(0, 4);
  return `<footer class="footer">
  <div class="wrap">
    <div class="footer-links" style="margin-bottom:12px">
      <a href="${rel}bainian/">拜年话术库</a>
      <a href="${rel}xing/">姓氏字标生成</a>
      <a href="${rel}hongbao/">红包封面蹲点日历</a>
      <a href="${rel}faq/">高频问答目录</a>
      ${keyScenes.map((s) => `<a href="${rel}bainian/${s.slug}/">${esc(s.shortName)}</a>`).join("\n      ")}
    </div>
    <div class="footer-inner">
      <div>
        ${BRAND} · 分寸刚好的拜年话与姓氏字标 · 更新于 ${UPDATED}<br>
        文案人工审校去套话 · 字体为 Noto Serif/Sans SC（SIL Open Font License 1.1，可商用）· 纯模板排版生成图片，非 AI 绘画、无 AI 水印。红包封面活动规则与库存以各品牌官方页面实时公示为准。
      </div>
      <div>出品：${AUTHOR_NAME} · <a href="${AUTHOR_URL}" target="_blank" rel="noopener">dev.88lin.eu.org</a></div>
    </div>
  </div>
</footer>`;
}

function scriptsBlock(depth, names, withWishes = false, withCovers = false) {
  const rel = relFor(depth);
  const out = [];
  out.push(`<script src="${rel}assets/js/common.js"></script>`);
  if (withWishes) out.push(`<script src="${rel}assets/data/wishes-data.js"></script>`);
  if (withCovers) out.push(`<script src="${rel}assets/data/covers-data.js"></script>`);
  names.forEach((n) => out.push(`<script src="${rel}assets/js/${n}.js"></script>`));
  return out.join("\n");
}

function customBar(scopeSelector, salutation = true, sign = false) {
  return `<div class="custom-bar card" data-scope="${esc(scopeSelector)}">
  <div class="seg" role="group" aria-label="切换文案长度">
    <button type="button" data-mode="short" class="active">短句版</button>
    <button type="button" data-mode="long">长句版</button>
  </div>
  ${salutation ? `<label>称呼<input type="text" class="text-input" data-role="salutation" placeholder="如：王总 / 李姐" maxlength="12" autocomplete="off"></label>` : ""}
  ${sign ? `<label>落款<input type="text" class="text-input" data-role="sign" placeholder="落款（可空）" maxlength="10" autocomplete="off"></label>` : ""}
  <span style="font-size:12.5px;color:var(--muted)">填入称呼后自动加到每条开头；复制时连称呼一起复制</span>
</div>`;
}

function wishCardHtml(it, idx, scId, scName) {
  return `<article class="card wish-card" data-short="${esc(it.short)}" data-long="${esc(it.long)}" data-tag="${esc(it.tag)}" data-scene="${esc(scId)}" data-scene-name="${esc(scName)}">
  <div class="wish-top"><span class="wish-tag">${esc(it.tag)}</span><span class="wish-idx">#${String(idx + 1).padStart(2, "0")}</span></div>
  <p class="wish-text">${esc(it.short)}</p>
  ${it.tip ? `<div class="wish-tip">${esc(it.tip)}</div>` : ""}
  <div class="wish-actions">
    <button type="button" class="btn btn-primary btn-sm" data-act="copy">一键复制</button>
    <button type="button" class="btn btn-sm" data-act="card">做成福卡</button>
  </div>
</article>`;
}

function faqCardsHtml(list, depth, showAnswer = true) {
  const rel = relFor(depth);
  return list
    .map(
      (f) => `<a class="card faq-item" href="${rel}faq/${f.slug}/">
    <div class="q"><span>${esc(f.q)}</span><span>查看 →</span></div>
    ${showAnswer ? `<div class="a">${esc(f.a)}</div>` : ""}
  </a>`
    )
    .join("\n");
}

function relatedSceneLinks(currentSlug, depth) {
  const rel = relFor(depth);
  const others = scenes.filter((s) => s.slug !== currentSlug).slice(0, 8);
  return `<div class="rel-grid">${others
    .map((s) => `<a class="card scene-card" style="padding:12px 14px" href="${rel}bainian/${s.slug}/"><span class="sc-name" style="font-size:15px">${esc(s.shortName)}</span><span class="sc-desc">${esc(s.audience).slice(0, 32)}</span></a>`)
    .join("")}</div>`;
}

function writePage(relUrlPath, html, depth) {
  const full = path.join(DIST, relUrlPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html, "utf8");
}

function makeHead({ title, desc, depth, canonicalPath, ogImage, extraJsonLd = [], keywords = "" }) {
  const rel = relFor(depth);
  const url = BASE_URL + "/" + (canonicalPath || "");
  const og = ogImage || `${BASE_URL}/assets/previews/og-cover.jpg`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ""}
<meta name="applicable-device" content="pc,mobile">
<meta name="format-detection" content="telephone=no">
<meta name="theme-color" content="#f6f1e7">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect x='3' y='3' width='58' height='58' rx='12' fill='%23b43227'/%3E%3Crect x='8' y='8' width='48' height='48' rx='8' fill='none' stroke='%23fbf5ea' stroke-width='2'/%3E%3Ctext x='32' y='43' font-size='34' font-family='serif' font-weight='bold' text-anchor='middle' fill='%23fbf5ea'%3E%E5%90%89%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="${rel}assets/fonts/fonts.css">
<link rel="stylesheet" href="${rel}assets/css/site.css">
${extraJsonLd.join("\n")}
</head>
<body>`;
}

function makeCrumbs(list, depth, canonicalPath) {
  const rel = relFor(depth);
  const cleanItems = list.map((c, i) => {
    let abs;
    if (i === list.length - 1 && !c.href) abs = `${BASE_URL}/${canonicalPath}`;
    else if (c.href) {
      if (c.href.startsWith("http")) abs = c.href;
      else {
        const u = new URL(c.href, `${BASE_URL}/${canonicalPath}`);
        abs = u.href;
      }
    } else abs = `${BASE_URL}/${canonicalPath}`;
    return { "@type": "ListItem", position: i + 2, name: c.name, item: abs };
  });
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ "@type": "ListItem", position: 1, name: BRAND, item: `${BASE_URL}/` }, ...cleanItems],
  };
  const html = `<nav class="crumbs wrap" aria-label="面包屑"><a href="${rel}index.html">首页</a>${list
    .map((c) => `<span>/</span>${c.href ? `<a href="${c.href}">${esc(c.name)}</a>` : `<span>${esc(c.name)}</span>`}`)
    .join("")}</nav>`;
  return { html, ld: jsonLd(ld) };
}

// ---------- Hongbao helpers ----------

const KIND_LABEL = { A: "官方直领", B: "小程序领取", C: "公众号回复", D: "任务/抽奖" };
const SEAL_COLORS = ["#b43227", "#2f4b6e", "#2e5d4b", "#8a6528", "#3b3530", "#6e2f3b"];

function parseStartIso(it) {
  if (it.startDate) return String(it.startDate);
  const t = String(it.startText || "").trim();
  if (/^(即日起|即日|未做|长期|现在)/.test(t)) return "";
  let m = t.match(/(20\d{2})[-/年.](\d{1,2})[-/月.](\d{1,2})/);
  if (m) {
    const mm = String(m[2]).padStart(2, "0");
    const dd = String(m[3]).padStart(2, "0");
    const tmatch = t.match(/(\d{1,2}):(\d{2})/);
    const hm = tmatch ? `${tmatch[1].padStart(2, "0")}:${tmatch[2]}` : ((it.dailyStart && /^\d{1,2}:\d{2}$/.test(it.dailyStart)) ? it.dailyStart : "00:00");
    return `${m[1]}-${mm}-${dd}T${hm}:00`;
  }
  m = t.match(/(\d{1,2})月(\d{1,2})[日号]/);
  if (m) {
    const mm = String(m[1]).padStart(2, "0");
    const dd = String(m[2]).padStart(2, "0");
    const hm = (it.dailyStart && /^\d{1,2}:\d{2}$/.test(it.dailyStart)) ? it.dailyStart : "00:00";
    return `2027-${mm}-${dd}T${hm}:00`;
  }
  return "";
}

function endIso(it) {
  const e = String(it.endDate || "");
  if (!e) return "";
  if (e.includes("T")) return e;
  const m = e.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}T23:59:59`;
  return e;
}

function renderHbCard(it, idx, depth) {
  const brand = String(it.brand || "品牌");
  const kind = String(it.kind || "B").toUpperCase();
  const col = SEAL_COLORS[idx % SEAL_COLORS.length];
  const sIso = parseStartIso(it);
  const eIso = endIso(it);
  const daily = it.dailyStart && /^\d{1,2}:\d{2}$/.test(it.dailyStart) ? it.dailyStart : "";
  const mpUrl = it.mpUrl && /^https:\/\/mp\.weixin\.qq\.com\//.test(it.mpUrl) ? it.mpUrl : "";
  const showUrl = it.showUrl && /^https:\/\/support\.weixin\.qq\.com\//.test(it.showUrl) ? it.showUrl : "";
  const miniName = String(it.miniName || "").trim();
  const miniShort = String(it.miniShortCode || "").trim();
  const offAccount = String(it.offAccount || "").trim();
  const offKeyword = String(it.offKeyword || "").trim();
  const steps = Array.isArray(it.steps) ? it.steps.filter(Boolean) : [];

  const actions = [];
  if (showUrl) {
    actions.push(`<a class="btn btn-primary" href="${esc(showUrl)}" target="_blank" rel="noopener">官方链接直领 ↗</a>`);
    actions.push(`<button type="button" class="btn" data-hb-copy="${esc(showUrl)}" data-hb-msg="链接已复制！粘贴到微信聊天里发送后点开才能领">复制直领链接</button>`);
  }
  if (miniShort && miniShort.startsWith("#小程序://")) {
    actions.push(`<button type="button" class="btn btn-primary" data-hb-copy="${esc(miniShort)}" data-hb-msg="小程序短链已复制！粘贴到微信任意聊天框发送，再点蓝色链接打开">复制小程序短链</button>`);
  }
  if (miniName) {
    actions.push(`<button type="button" class="${miniShort || showUrl ? "btn" : "btn btn-primary"}" data-hb-copy="${esc(miniName)}" data-hb-msg="小程序全名已复制！打开微信顶部搜索框粘贴搜索">复制小程序名</button>`);
  }
  if (kind === "C" || offKeyword) {
    if (offKeyword) {
      actions.push(`<button type="button" class="btn btn-primary" data-hb-copy="${esc(offKeyword)}" data-hb-msg="关键词已复制！去「${esc(offAccount || brand)}」公众号对话框粘贴发送">复制关键词：${esc(offKeyword)}</button>`);
    }
  }
  if (mpUrl) {
    actions.push(`<a class="btn" href="${esc(mpUrl)}" target="_blank" rel="noopener">${showUrl ? "官方推文 ↗" : "打开官方推文 ↗"}</a>`);
    actions.push(`<button type="button" class="btn btn-sm" data-hb-copy="${esc(mpUrl)}" data-hb-msg="推文链接已复制！粘贴到微信聊天框发送后点开，在推文内领取封面">复制推文链接（微信里领）</button>`);
  }
  actions.push(`<button type="button" class="btn btn-sm" data-remind="1">开抢响铃提醒</button>`);

  const secretHtml = it.secretA
    ? `<div class="secret-box"><div>密令答案：<code>${esc(it.secretA)}</code>${it.secretQ ? `<div style="font-size:12px;color:var(--muted)">${esc(it.secretQ)}</div>` : ""}</div><button type="button" class="btn btn-sm btn-primary" data-hb-copy="${esc(it.secretA)}" data-hb-msg="密令已复制">复制密令</button></div>`
    : (it.secretQ && kind !== "A" ? `<div class="secret-box"><div style="color:var(--ink-2)">${esc(it.secretQ)}<div style="font-size:12px;color:var(--muted)">密令每天更换，本站只写核实过的答案，不乱填过期口令</div></div></div>` : "");

  const qrImg = it.miniQrImg && /^https:\/\//.test(it.miniQrImg)
    ? `<div style="margin:4px 0"><img class="hb-qr" src="${esc(it.miniQrImg)}" alt="${esc(brand)}官方小程序码" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.style.display='none'"><div style="font-size:12px;color:var(--muted)">微信扫一扫小程序码（如提示非官方请勿输入个人信息）</div></div>`
    : "";

  const coverImg = it.coverImg && /^https:\/\//.test(it.coverImg) && !it.skipCoverImg
    ? `<div style="margin:4px 0"><img src="${esc(it.coverImg)}" alt="${esc(titleSafe(it.title))}" style="max-width:200px;border-radius:10px;display:block" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.style.display='none'"></div>`
    : "";

  return `<article class="card hb-card" data-id="${esc(it.id || "hb-" + idx)}" data-kind="${esc(kind)}" data-daily="${esc(daily)}" data-start="${esc(sIso)}" data-end="${esc(eIso)}" data-upcoming="${it.upcoming ? "1" : "0"}">
  <div class="hb-head">
    <div class="hb-brand-row">
      <div class="hb-seal" style="background:${col}">${esc(brand.charAt(0))}</div>
      <div>
        <div class="hb-title">${esc(it.title || brand)}</div>
        <div class="hb-sub">${esc(it.series || "品牌红包封面")} · ${it.needVip ? "需注册会员 · " : ""}${esc(KIND_LABEL[kind] || "活动领取")}</div>
      </div>
    </div>
    <span class="kind-tag kind-${esc(kind)}">${esc(KIND_LABEL[kind] || "活动")}</span>
  </div>
  <div class="hb-time-box">
    <div><div style="font-size:12.5px;color:var(--ink-2)">${esc(it.startText || "以官方页面公示为准")}</div><span data-cd-label style="font-size:11.5px;color:var(--muted)">实时状态</span></div>
    <div class="hb-cd" data-cd>--:--:--</div>
  </div>
  <div class="hb-meta">
    ${it.quota ? `<span><b>数量：</b>${esc(it.quota)}</span>` : ""}
    ${it.limitRule ? `<span><b>限制：</b>${esc(it.limitRule)}</span>` : ""}
  </div>
  ${secretHtml}
  ${coverImg}
  ${qrImg}
  ${kind === "A" && !showUrl && mpUrl ? `<div class="hb-tips" style="color:var(--cinnabar)">这篇官方推文里有封面领取组件/二维码，需在<strong>手机微信里打开推文</strong>才能点领（电脑浏览器打开可能看不到领取按钮）。</div>` : ""}
  ${steps.length ? `<ol class="hb-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
  ${it.tips ? `<div class="hb-tips">提示：${esc(it.tips)}</div>` : ""}
  <div class="hb-actions">${actions.join("\n    ")}</div>
</article>`;
}

function titleSafe(s) {
  return String(s || "红包封面");
}

// ---------- Build all pages ----------

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// 1. Scene pages
const sceneUrls = [];
scenes.forEach((sc) => {
  const slug = sc.slug;
  const urlPath = `bainian/${slug}/index.html`;
  const canonicalPath = `bainian/${slug}/`;
  sceneUrls.push(canonicalPath);
  const rel = relFor(2);
  const title = `${sc.name}怎么发得体面？${sc.shortName}文案与回复模板（2027羊年）`;
  const desc = `${sc.audience || sc.name}：精选 ${sc.items.length} 条不谄媚、不尴尬的${sc.shortName}话术，支持填入称呼一键复制和做成无水印福卡。${sc.principle[0] || ""}`.slice(0, 155);

  const c = makeCrumbs([{ name: "拜年回话", href: `${rel}bainian/` }, { name: sc.name }], 2, canonicalPath);

  const relatedFaqs = faqs.filter((f) => f.sceneId === sc.id).slice(0, 4);
  const fallbackFaqs = relatedFaqs.length >= 3 ? relatedFaqs : relatedFaqs.concat(faqs.filter((f) => !relatedFaqs.includes(f)).slice(0, 4 - relatedFaqs.length));

  // tags for filter
  const tags = Array.from(new Set(sc.items.map((it) => it.tag).filter(Boolean)));
  const chipsHtml = `<button type="button" class="chip active" data-tag="all">全部 <span class="cnt">${sc.items.length}</span></button>` +
    tags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join("\n");

  const faqSection = fallbackFaqs.length
    ? `<section class="section" id="scene-faq">
      <div class="sec-head"><div><h2>相关高频问答</h2><div class="sub">直接给结论的回答，搜索和 AI 问答高频引用</div></div></div>
      <div class="faq-list">${faqCardsHtml(fallbackFaqs, 2)}</div>
    </section>`
    : "";

  const html = makeHead({
    title,
    desc,
    depth: 2,
    canonicalPath,
    keywords: `${sc.name},${sc.shortName},2027拜年祝福语,羊年拜年话术`,
    extraJsonLd: [c.ld],
  }) +
  topbar("bainian", 2) +
  c.html +
  `<main class="wrap" data-wish-scope>
    <div class="page-head">
      <div class="eyebrow">2027 丁未羊年 · 分寸话术</div>
      <h1>${esc(sc.name)}</h1>
      <p class="lede">${esc(sc.audience || sc.name)} · 共 ${sc.items.length} 条精选文案，拒绝成语轰炸和谄媚腔</p>
      <div class="meta-line"><span>更新：${UPDATED}</span><span>适用：微信私聊 / 家族群 / 朋友圈</span><span><a href="${rel}hongbao/">顺手蹲免费红包封面 →</a></span></div>
    </div>

    ${sc.principle.length ? `<div class="principle-box"><h2>这样说，分寸刚好</h2><ul>${sc.principle.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}

    <div class="toolbar">
      <input id="wish-search" class="search-input" type="search" placeholder="在本场景内搜关键词，如：凌晨 / 四字 / 前同事 / 开工…" aria-label="搜索文案">
      <button type="button" class="btn" id="btn-copy-visible" title="复制当前筛选出的文案">复制当前筛选</button>
    </div>
    <div class="chip-row">${chipsHtml}</div>
    ${customBar('[data-wish-scope]', true, true)}
    <p style="font-size:13px;color:var(--muted);margin:4px 0 12px">当前显示 <strong id="wish-count">${sc.items.length}</strong> 条 · 点「做成福卡」可把话变成带落款名章的图片</p>

    <div class="wish-list" data-scene-section="${esc(slug)}">
      ${sc.items.map((it, i) => wishCardHtml(it, i, sc.id, sc.name)).join("\n      ")}
    </div>
    <div class="empty-tip hidden" id="wish-empty">没有匹配到这条筛选条件的文案，试试清空搜索词或选「全部」。</div>

    ${faqSection}

    <section class="section">
      <div class="sec-head"><div><h2>其他场景直接抄</h2></div><a class="more-link" href="${rel}bainian/">全部 12 个场景 →</a></div>
      ${relatedSceneLinks(slug, 2)}
    </section>
  </main>` +
  footer(2) +
  scriptsBlock(2, ["bainian"], false, false) +
  `\n</body>\n</html>\n`;

  writePage(urlPath, html, 2);
});

// 2. Bainian hub page
{
  const urlPath = "bainian/index.html";
  const canonicalPath = "bainian/";
  const rel = relFor(1);
  const totalCount = scenes.reduce((a, s) => a + s.items.length, 0);
  const title = `2027拜年祝福语大全｜${totalCount}条体面话术：领导/HR/长辈/客户回复模板`;
  const desc = `2027 丁未羊年拜年话术总库：收到领导拜年怎么回、给 HR 与内推人拜年怎么说、给长辈客户拜年不谄媚模板，共 ${totalCount} 条文案按场景与时机分类，支持称呼定制与一键生成福卡。`;

  const c = makeCrumbs([{ name: "拜年回话" }], 1, canonicalPath);

  const allTags = Array.from(new Set(scenes.flatMap((s) => s.items.map((it) => it.tag)).filter(Boolean)));
  // Keep top tags (most frequent) for clean hub filter UI
  const tagFreq = {};
  scenes.forEach((s) => s.items.forEach((it) => { tagFreq[it.tag] = (tagFreq[it.tag] || 0) + 1; }));
  const topTags = Object.entries(tagFreq).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([t]) => t);

  const navPills = scenes.map((s) => `<a class="pill-link${["boss-reply", "hr-network", "boss"].includes(s.id) ? " hot" : ""}" href="#scene-${esc(s.id)}">${esc(s.shortName)}</a>`).join("\n");

  const sectionsHtml = scenes.map((sc) => {
    return `<section class="section" data-scene-section="${esc(sc.id)}" id="scene-${esc(sc.id)}">
      <div class="sec-head">
        <div>
          <h2>${esc(sc.name)}</h2>
          <div class="sub">${esc(sc.audience)} · <a href="${rel}bainian/${sc.slug}/" style="color:var(--cinnabar)">进入本场景专页（含用法原则与问答）→</a></div>
        </div>
        <a class="more-link" href="${rel}bainian/${sc.slug}/">${sc.items.length} 条专页 →</a>
      </div>
      ${sc.principle.length ? `<div class="principle-box"><ul>${sc.principle.slice(0, 3).map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}
      <div class="wish-list">
        ${sc.items.map((it, i) => wishCardHtml(it, i, sc.id, sc.name)).join("\n")}
      </div>
    </section>`;
  }).join("\n");

  const html = makeHead({
    title,
    desc,
    depth: 1,
    canonicalPath,
    keywords: "拜年祝福语,收到领导拜年怎么回,给领导拜年,给HR拜年,2027羊年祝福语,高情商回复",
    extraJsonLd: [c.ld],
  }) +
  topbar("bainian", 1) +
  c.html +
  `<main class="wrap" data-wish-scope>
    <div class="page-head">
      <div class="eyebrow">拜年话术总库 · ${totalCount} 条精选</div>
      <h1>2027 拜年祝福语与回话指南</h1>
      <p class="lede">按对象和「谁先发的」分好了 12 个场景。先选场景或搜关键词，填入对方称呼，点复制直接发微信；也能把话做成一张带落款名章的新春福卡。</p>
      <div class="meta-line"><span>更新：${UPDATED}</span><span>除夕 2027-02-05 · 正月初一 2027-02-06</span></div>
    </div>

    <div class="chip-row">${navPills}</div>

    <div class="toolbar">
      <input id="wish-search" class="search-input" type="search" placeholder="全库搜索：如「领导只发四字」「凌晨」「HR」「丈母娘」「开工」…" aria-label="全库搜索拜年文案">
      <button type="button" class="btn" id="btn-copy-visible">复制当前筛选</button>
    </div>
    <div class="chip-row">
      <button type="button" class="chip active" data-tag="all">全部标签</button>
      ${topTags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join("\n      ")}
    </div>
    ${customBar("[data-wish-scope]", true, true)}
    <p style="font-size:13px;color:var(--muted);margin:4px 0 8px">当前筛选出 <strong id="wish-count">${totalCount}</strong> / ${totalCount} 条</p>
    <div class="empty-tip hidden" id="wish-empty">没有匹配的文案，换个更短的关键词试试（例如只搜「四字」或「开工」）。</div>

    ${sectionsHtml}

    <section class="section">
      <div class="sec-head"><div><h2>热门搜索问答</h2><div class="sub">有问题直接看答案，答案页里已配好可复制的文案</div></div><a class="more-link" href="${rel}faq/">全部 ${faqs.length} 个问答 →</a></div>
      <div class="faq-list">${faqCardsHtml(faqs.slice(0, 12), 1)}</div>
    </section>
  </main>` +
  footer(1) +
  scriptsBlock(1, ["bainian"], false, false) +
  `\n</body>\n</html>\n`;

  writePage(urlPath, html, 1);
}

// 3. Surname pages + hub
const surnameUrls = [];

function surnameStudioHtml(s, depth, allSurnames) {
  const rel = relFor(depth);
  const ws = s.words.length ? s.words : ["平安喜乐", "万事顺遂", "三羊开泰"];
  const defaultWord = ws[0];
  const tplBtns = [
    { id: "round", name: "红金团花", desc: "红底金环，拜年头像最出挑" },
    { id: "seal", name: "朱印四字", desc: "一方朱砂印，白文/朱文可切" },
    { id: "initial", name: "姓氏入印", desc: "左印姓氏，右书吉语" },
    { id: "classic", name: "墨韵横书", desc: "大字横排，简约书卷气" },
  ].map((t) => `<button type="button" class="tpl-btn${t.id === "round" ? " active" : ""}" data-tpl="${t.id}">${t.name}<span>${t.desc}</span></button>`).join("\n");

  return `<div class="xing-studio" id="xing-studio" data-default-surname="${esc(s.ch)}" data-default-word="${esc(defaultWord)}">
    <div class="card preview-box">
      <img id="sx-preview" class="art-preview" src="${rel}${s.previewRel}" alt="${esc(s.ch)}姓羊年姓氏头像：${esc(defaultWord)}字标" width="720" height="720">
      <div class="preview-actions">
        <a id="sx-download" class="btn btn-primary" download="${esc(s.ch)}-${esc(defaultWord)}.png" href="#">下载 PNG 高清头像</a>
        <button type="button" class="btn" id="sx-view">大图长按保存</button>
      </div>
      <div class="preview-actions">
        <button type="button" class="btn btn-sm" id="sx-grid4">下载四款拼图（一次看全）</button>
        <button type="button" class="btn btn-sm" id="sx-copy-caption">复制朋友圈分享文案</button>
        <button type="button" class="btn btn-sm" id="sx-share-link">复制专属链接</button>
      </div>
      <p class="preview-hint">微信内保存：点「大图长按保存」→ 长按图片存相册；或下载 PNG 后从相册发送。1024×1024 高清，直接做微信头像。</p>
    </div>

    <div class="card" style="padding:20px">
      <div class="field-label" style="margin-top:0">你的姓氏（单字）</div>
      <div class="surname-row">
        <input id="sx-surname" class="text-input" type="text" maxlength="1" value="${esc(s.ch)}" autocomplete="off">
      </div>

      <div class="field-label">谐音吉语与羊年祝福词</div>
      <div id="sx-words" class="word-options"></div>

      <div class="field-label">自定义四字词（也可以只改这里）</div>
      <input id="sx-custom-word" class="text-input" style="width:100%" type="text" maxlength="8" placeholder="输入 2–8 个字，例如：杨帆起航 / 平安喜乐" autocomplete="off">

      <div class="field-label">版式风格</div>
      <div class="tpl-grid">
        ${tplBtns}
      </div>

      <div id="sx-sealmode-row" style="display:none;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button type="button" class="btn btn-sm btn-primary" data-smode="white">白文印（红底白字）</button>
        <button type="button" class="btn btn-sm" data-smode="red">朱文印（白底红字）</button>
      </div>

      <div class="switch-row">
        <label><input type="checkbox" id="sx-trad"> 传统印章读序（右上起读）</label>
      </div>
      <div class="field-label">底部小字落款（留空用默认）</div>
      <input id="sx-sub" class="text-input" style="width:100%" type="text" maxlength="16" placeholder="默认：${esc(s.ch)}氏 · 二〇二七 等" autocomplete="off">
    </div>
  </div>`;
}

surnames.forEach((s, idx) => {
  const urlPath = `xing/${s.slug}/index.html`;
  const canonicalPath = `xing/${s.slug}/`;
  surnameUrls.push(canonicalPath);
  const rel = relFor(2);
  const wordsStr = s.words.join("、") || "平安喜乐、万事顺遂";
  const puns = s.words.filter((w) => w.indexOf(s.ch) !== -1);
  const plains = s.words.filter((w) => w.indexOf(s.ch) === -1);
  const hasPun = puns.length > 0;
  const title = hasPun
    ? `${s.ch}姓谐音梗与羊年四字吉语｜${puns.slice(0, 2).join("、")}姓氏头像制作`
    : `${s.ch}姓羊年姓氏头像制作｜${s.words.slice(0, 2).join("、")}姓氏印章字标`;
  const desc = `${s.ch}姓专属羊年字标与吉祥话：${wordsStr}。在线更换红金团花、朱印、姓氏入印、墨韵横书 4 款版式，生成无 AI 水印高清微信姓氏头像（免费、字体可商用）。`;

  const c = makeCrumbs([{ name: "姓氏字标", href: `${rel}xing/` }, { name: `${s.ch}姓` }], 2, canonicalPath);

  const prev = surnames[(idx - 1 + surnames.length) % surnames.length];
  const next = surnames[(idx + 1) % surnames.length];
  const hotNeighbors = [prev, next].concat(surnames.filter((x) => ["王", "李", "张", "刘", "陈", "杨", "黄", "赵"].includes(x.ch) && x !== s)).slice(0, 10);

  const brandFaq = {
    slug: "",
    q: `${s.ch}姓在羊年用什么四字词做头像最顺？`,
    a: hasPun
      ? `${s.ch}姓最自然的谐音词是「${puns.join("」「")}」，把姓氏直接嵌进吉祥寓意里，做头像既有专属感又不生硬。` + (plains.length ? `如果想要更稳重的书卷气或长辈观感，也可以选「${plains[0]}」，搭配「姓氏入印」版式把「${s.ch}」单独刻成印章，辨识度和质感都在线。` : `给长辈发或正式场合用，也可以直接选「平安喜乐」「万事顺遂」。`) + `本站 4 款模板均为纯排版生成，可下载无 AI 水印高清原图。`
      : `${s.ch}姓硬凑四字谐音容易拗口甚至产生歧义（有的姓只是字形相近、读音并不同），所以我们不硬造谐音词，而是推荐「${s.words.join("」「")}」这类寓意稳的好词，搭配「姓氏入印」版式把「${s.ch}」单独刻成一枚朱砂印章放在左侧。这样既一眼看得出是你的姓，又体面耐看。`,
  };

  const sampleScenes = scenes.filter((sc) => ["friends", "parents", "boss-reply"].includes(sc.id)).slice(0, 2);

  const html = makeHead({
    title,
    desc,
    depth: 2,
    canonicalPath,
    keywords: `${s.ch}姓谐音梗,${s.ch}姓头像,${s.ch}姓谐音成语,羊年姓氏头像,2027姓氏头像`,
    extraJsonLd: [
      c.ld,
      jsonLd({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [{ "@type": "Question", name: brandFaq.q, acceptedAnswer: { "@type": "Answer", text: brandFaq.a } }],
      }),
    ],
  }) +
  topbar("xing", 2) +
  c.html +
  `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">姓氏字标 · ${esc(s.ch)} 氏</div>
      <h1>${esc(s.ch)}姓羊年字标与谐音吉语</h1>
      <p class="lede">为「${esc(s.ch)}」姓准备的专属字标：推荐吉语 ${esc(wordsStr)}。点右侧词一键换字，选喜欢的版式直接下载做微信头像。</p>
      <div class="meta-line"><span>1024×1024 高清 PNG</span><span>纯模板排版，非 AI 生图无水印</span><span>OFL 免费商用字体</span></div>
    </div>

    ${surnameStudioHtml(s, 2, surnames)}

    <section class="section">
      <div class="sec-head"><div><h2>${esc(s.ch)}姓怎么选词更好听</h2></div></div>
      <div class="answer-hero">
        <div class="ah-label">直接建议</div>
        <p>${esc(brandFaq.a)}</p>
      </div>
      <div class="scene-grid">
        ${wsCards(s).join("")}
      </div>
    </section>

    <section class="section">
      <div class="sec-head"><div><h2>其他姓氏（点击切换）</h2><div class="sub">常用药姓一次找齐，点姓氏直接进它的专属页面</div></div><a class="more-link" href="${rel}xing/">全部 ${surnames.length} 个姓氏 →</a></div>
      <div class="surname-cloud">
        ${hotNeighbors.map((n) => `<a class="surname-cell" href="${rel}xing/${n.slug}/" title="${esc(n.ch)}姓">${esc(n.ch)}</a>`).join("")}
      </div>
    </section>

    ${sampleScenes.length ? `<section class="section">
      <div class="sec-head"><div><h2>换上新头像，再发一句不尬的拜年话</h2></div></div>
      <div class="wish-list">${sampleScenes.flatMap((sc) => sc.items.slice(0, 2).map((it, i) => wishCardHtml(it, i, sc.id, sc.name))).join("")}</div>
    </section>` : ""}
  </main>` +
  footer(2) +
  scriptsBlock(2, ["xing"], true, false) +
  `\n</body>\n</html>\n`;

  writePage(urlPath, html, 2);
});

function wsCards(s) {
  const arr = [];
  s.words.forEach((w, i) => {
    arr.push(`<div class="card scene-card">
      <div class="sc-top"><span class="sc-name">${esc(w)}</span><span class="sc-badge">${w.indexOf(s.ch) !== -1 ? (i === 0 ? "谐音首选" : "姓氏谐音") : "稳重吉语"}</span></div>
      <div class="sc-desc">${esc(explainWord(s.ch, w, i))}</div>
      <div style="margin-top:auto;padding-top:8px"><a class="more-link" href="?word=${encodeURIComponent(w)}&xing=${encodeURIComponent(s.ch)}" data-word-jump="${esc(w)}">用这个词生成 →</a></div>
    </div>`);
  });
  return arr.length ? arr : [`<div class="card scene-card"><div class="sc-name">平安喜乐 / 三羊开泰</div><div class="sc-desc">不硬凑谐音时，稳重四字吉语配姓氏印章最耐看。</div></div>`];
}

function explainWord(ch, w, i) {
  if (w.indexOf(ch) === -1) {
    return `不带「${ch}」字谐音但寓意最稳：把「${ch}」放在朱砂印章里、这个词写在旁边，比硬改成语里的字读起来顺口得多。`;
  }
  const notes = [
    `「${w}」前字与「${ch}」呼应，写进春联式四字句里顺口自然，做头像一眼能看懂好意头。`,
    `「${w}」语气轻快，适合发给朋友、同学，自带一点幽默感。`,
    `「${w}」书卷气更足，适合不想太闹腾、又想带自己姓氏印记的人。`,
  ];
  return notes[Math.min(i, 2)];
}

// Surname hub page
{
  const urlPath = "xing/index.html";
  const canonicalPath = "xing/";
  const rel = relFor(1);
  const featured = surnames.find((x) => x.ch === "杨") || surnames[0];
  const title = `2027羊年姓氏头像生成器｜姓氏谐音梗四字成语大全（${surnames.length}个姓氏）`;
  const desc = `输入姓氏即可生成专属羊年姓氏头像：覆盖 ${surnames.length} 个常见姓氏谐音梗与四字吉语（如杨眉吐气、钱程似锦、刘住好运），4 款新中式字标模板，免费下载无 AI 水印高清 PNG。`;
  const c = makeCrumbs([{ name: "姓氏字标" }], 1, canonicalPath);

  const showcase = ["round", "seal", "initial", "classic"].map((t, i) => {
    const names = ["红金团花 · 拜年最出挑", "朱印四字 · 传统印章感", "姓氏入印 · 左印右书", "墨韵横书 · 极简大字"];
    return `<div class="card" style="padding:14px;text-align:center">
      <img src="${rel}assets/previews/samples/yang-${t}.jpg" alt="${names[i]} 字标样例" style="width:100%;aspect-ratio:1;border-radius:10px;display:block" loading="lazy">
      <div style="font-size:13px;font-weight:600;margin-top:8px">${names[i]}</div>
    </div>`;
  }).join("");

  const html = makeHead({
    title,
    desc,
    depth: 1,
    canonicalPath,
    keywords: "姓氏头像,羊年姓氏头像,姓氏谐音梗,四字谐音成语,姓氏谐音网名,2027头像",
    extraJsonLd: [c.ld],
  }) +
  topbar("xing", 1) +
  c.html +
  `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">姓氏谐音字标工坊</div>
      <h1>2027 羊年姓氏头像与谐音吉语</h1>
      <p class="lede">选一个姓，直接试 4 款新中式字标版式：红金团花、朱印四字、姓氏入印、墨韵横书。支持谐音梗和羊年通用吉语，不用 AI 绘图所以没有扭曲汉字、没有 AI 水印。</p>
      <div class="meta-line"><span>已收录 ${surnames.length} 个姓氏专页</span><span>支持自定义任何姓氏与 2–8 字词</span></div>
    </div>

    ${featured ? surnameStudioHtml(featured, 1, surnames) : ""}

    <section class="section">
      <div class="sec-head"><div><h2>4 款版式实拍效果</h2><div class="sub">以「杨 · 杨眉吐气」为例，所有字都清晰不变形</div></div></div>
      <div class="scene-grid">${showcase}</div>
    </section>

    <section class="section">
      <div class="sec-head"><div><h2>选你的姓氏（共 ${surnames.length} 个）</h2><div class="sub">点姓氏进专属页面，网址独立可直接收藏分享</div></div></div>
      <div class="surname-cloud">
        ${surnames.map((s) => `<a class="surname-cell" href="${rel}xing/${s.slug}/" title="${esc(s.ch)}姓谐音梗与头像：${esc(s.words.join("、"))}">${esc(s.ch)}</a>`).join("\n        ")}
      </div>
      <div class="note-box">找不到自己的姓（如复姓、生僻姓）？直接在上方输入框里敲出你的姓，点选「羊年通用吉语」或输入自定义四字词，一样能生成专属字标。</div>
    </section>
  </main>` +
  footer(1) +
  scriptsBlock(1, ["xing"], true, false) +
  `\n</body>\n</html>\n`;
  writePage(urlPath, html, 1);
}

// 4. Hongbao page
{
  const items = Array.isArray(C.items) ? C.items : [];
  const activeItems = items.filter((it) => !it.upcoming);
  const upcomingItems = items.filter((it) => it.upcoming);
  const urlPath = "hongbao/index.html";
  const canonicalPath = "hongbao/";
  const rel = relFor(1);
  const title = "2027微信红包封面免费领取日历：今日开抢时间、密令与官方入口汇总";
  const desc = `持续核对的 2027 微信红包封面免费领日历：收录 ${items.length} 场品牌官方活动（含每日补货时间、小程序答题密令、公众号关键词），实时开抢倒计时与到点响铃提醒，只给真实官方入口。`;

  const c = makeCrumbs([{ name: "红包封面日历" }], 1, canonicalPath);
  const cardsHtml = items.map((it, i) => renderHbCard(it, i, 1)).join("\n      ");

  const html = makeHead({
    title,
    desc,
    depth: 1,
    canonicalPath,
    keywords: "红包封面,微信红包封面免费领取,红包封面序列号,红包封面密令,红包封面时间,2027红包封面",
    extraJsonLd: [c.ld],
  }) +
  topbar("hongbao", 1) +
  c.html +
  `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">微信红包封面蹲点日历</div>
      <h1>2027 红包封面开抢日历与密令速查</h1>
      <p class="lede">不编剩余库存、不乱填昨天的密令。把每场活动的开抢时间、补货规律、领取路径和官方入口核对清楚，给你实时倒计时和到点响铃提醒。</p>
      <div class="meta-line"><span>数据核对：${esc(C.updatedAt || UPDATED)}</span><span>共收录 ${items.length} 场（含每日补货与限时直领，只收核实过的官方场次）</span></div>
    </div>

    <div class="card grab-banner" style="margin-bottom:18px">
      <div>
        <span class="gb-tag"><span class="dot-live"></span>下一场蹲点提醒（本机时间）</span>
        <h2 id="next-grab-when">正在计算最近一场…</h2>
        <div class="gb-count" id="next-grab-cd">--:--:--</div>
        <div class="gb-note" style="margin-top:8px;font-weight:600;color:#ffe2b0" id="next-grab-now"></div>
        <div class="gb-note">提示：微信红包封面必须在<strong style="color:#ffe2b0">手机微信内</strong>领取；网页上点「复制小程序名 / 链接」后按提示操作最快</div>
      </div>
    </div>

    <div class="note-box">
      <b>三条防踩坑说明：</b>① 红包封面领取后有效期均为 <b>3 个月</b>，品牌方标注的「永久」指使用权规则而非封面不过期；② 本站绝不显示编造的「剩余库存百分比」，抢完就是抢完，有每日补货的直接看「明日几点场」倒计时；③ 官方直链（support.weixin.qq.com）和公众号关键词是免费的，凡是要你付钱买「内部序列号」或下载陌生 App 的都别信。
    </div>

    <div class="chip-row">
      <button type="button" class="chip active" data-hb-filter="now">进行中 · 今日可蹲</button>
      <button type="button" class="chip" data-hb-filter="A">官方直链秒领</button>
      <button type="button" class="chip" data-hb-filter="B">小程序 / 密令领</button>
      <button type="button" class="chip" data-hb-filter="C">公众号回复关键词</button>
      <button type="button" class="chip" data-hb-filter="upcoming">未来预告场次</button>
      <button type="button" class="chip" data-hb-filter="all">全部（含已结束）</button>
    </div>
    <div class="toolbar" style="margin-top:0">
      <input id="hb-search" class="search-input" type="search" placeholder="搜品牌：如 爱回收 / 天官 / 游戏 / 银行 / 茶…" aria-label="搜索红包封面品牌">
      <span style="font-size:13px;color:var(--muted)">显示 <strong id="hb-shown-count">${items.length}</strong> 场 · 已自动把临近开抢的排前面</span>
    </div>

    <div class="hb-grid" id="hb-grid">
      ${cardsHtml || '<div class="empty-tip">活动数据整理中</div>'}
    </div>
    <div class="empty-tip hidden" id="hb-empty">这一类暂时没有可核实的场次（没查到官方确切预告就不编）。点上方「进行中 · 今日可蹲」看当前能领的，或「全部（含已结束）」看往期领取路径。</div>

    <section class="section">
      <div class="sec-head"><div><h2>红包封面怎么领最顺手（30 秒看懂）</h2></div></div>
      <div class="scene-grid">
        <div class="card panel"><h3 style="font-size:16px;margin-bottom:6px">直链秒领（A 类）</h3><p style="font-size:13.5px;color:var(--ink-2);margin:0">点「复制直领链接」→ 打开微信发给「文件传输助手」或自己 → <strong>在微信里点开这条链接</strong> → 跳转到官方领取页直接领取（先到先得）。在电脑浏览器直接打开多半会提示请在微信中打开。</p></div>
        <div class="card panel"><h3 style="font-size:16px;margin-bottom:6px">小程序答题 / 秒杀（B 类）</h3><p style="font-size:13.5px;color:var(--ink-2);margin:0">有短链的优先点「复制小程序短链」粘贴到微信聊天里点开；没有短链的点「复制小程序名」去微信顶部搜索框粘贴。到点前 1–2 分钟提前进活动页等着，整点刷新领取按钮。</p></div>
        <div class="card panel"><h3 style="font-size:16px;margin-bottom:6px">公众号后台关键词（C 类）</h3><p style="font-size:13.5px;color:var(--ink-2);margin:0">点「复制关键词」→ 微信搜索该公众号名称并关注 → 进入公众号发消息对话框，粘贴关键词发送 → 按自动回复里的图片或链接操作。部分公众号是「文章内嵌领取码」而非后台关键词，以推文为准。</p></div>
      </div>
    </section>
  </main>` +
  footer(1) +
  scriptsBlock(1, ["hongbao"], false, true) +
  `\n</body>\n</html>\n`;
  writePage(urlPath, html, 1);
}

// 5. FAQ pages (50 long-tail pages)
const faqUrls = [];
faqs.forEach((f, idx) => {
  const urlPath = `faq/${f.slug}/index.html`;
  const canonicalPath = `faq/${f.slug}/`;
  faqUrls.push(canonicalPath);
  const rel = relFor(2);
  const sc = sceneById[f.sceneId] || scenes[0];
  const related = faqs.filter((x) => x.slug !== f.slug && x.sceneId === f.sceneId).slice(0, 3);
  if (related.length < 3) {
    faqs.forEach((x) => {
      if (related.length < 3 && x.slug !== f.slug && !related.includes(x)) related.push(x);
    });
  }

  // Items: prefer faq.items, fallback to scene items
  const picks = f.items.length ? f.items : (sc ? sc.items.slice(0, 3) : []);

  // Visible Q&A entities (main + up to 3 related, all rendered on page below)
  const mainEntity = [{ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }]
    .concat(related.map((r) => ({ "@type": "Question", name: r.q, acceptedAnswer: { "@type": "Answer", text: r.a } })));

  const c = makeCrumbs(
    [
      { name: "高频问答", href: `${rel}faq/` },
      ...(sc ? [{ name: sc.shortName, href: `${rel}bainian/${sc.slug}/` }] : []),
      { name: f.q.length > 22 ? f.q.slice(0, 22) + "…" : f.q },
    ],
    2,
    canonicalPath
  );

  const title = `${f.q}｜2027羊年实用回复参考`;
  const desc = f.a.slice(0, 152);

  const html = makeHead({
    title,
    desc,
    depth: 2,
    canonicalPath,
    extraJsonLd: [
      c.ld,
      jsonLd({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity,
      }),
    ],
  }) +
  topbar("faq", 2) +
  c.html +
  `<main class="wrap" data-wish-scope>
    <div class="page-head">
      <div class="eyebrow">高频问答 · 2027 丁未羊年</div>
      <h1>${esc(f.q)}</h1>
      <div class="meta-line"><span>更新：${UPDATED}</span>${sc ? `<span>所属场景：<a href="${rel}bainian/${sc.slug}/" style="color:var(--cinnabar)">${esc(sc.name)}</a></span>` : ""}</div>
    </div>

    <div class="answer-hero">
      <div class="ah-label">一句话直接回答</div>
      <p>${esc(f.a)}</p>
    </div>

    ${picks.length ? `<section class="section" style="padding-top:8px">
      <div class="sec-head"><div><h2>可以直接复制的话术（可带称呼）</h2><div class="sub">点「做成福卡」还能把话排成一张好看的拜年图</div></div></div>
      ${customBar("[data-wish-scope]", true, true)}
      <div class="wish-list">
        ${picks.map((it, i) => wishCardHtml(it, i, f.sceneId, sc ? sc.name : "拜年")).join("\n        ")}
      </div>
    </section>` : ""}

    <section class="section">
      <div class="sec-head"><div><h2>相关问题（附完整答案）</h2></div></div>
      <div class="faq-list">
        ${related
          .map(
            (r) => `<div class="card faq-item">
          <div class="q"><a href="${rel}faq/${r.slug}/" style="font-weight:600">${esc(r.q)}</a><a href="${rel}faq/${r.slug}/" style="font-size:12.5px;color:var(--cinnabar);white-space:nowrap">详情 →</a></div>
          <div class="a" style="-webkit-line-clamp:unset;display:block;margin-top:8px">${esc(r.a)}</div>
        </div>`
          )
          .join("\n        ")}
      </div>
    </section>

    <section class="section">
      <div class="sec-head"><div><h2>还想看更多同场景话术？</h2></div></div>
      <div class="chip-row">
        ${sc ? `<a class="pill-link hot" href="${rel}bainian/${sc.slug}/">进入「${esc(sc.name)}」全部文案 →</a>` : ""}
        <a class="pill-link" href="${rel}bainian/">全部拜年场景</a>
        <a class="pill-link" href="${rel}xing/">做一张姓氏头像</a>
        <a class="pill-link" href="${rel}hongbao/">蹲免费红包封面</a>
      </div>
    </section>
  </main>` +
  footer(2) +
  scriptsBlock(2, ["bainian"], false, false) +
  `\n</body>\n</html>\n`;

  writePage(urlPath, html, 2);
});

// 6. FAQ hub
{
  const urlPath = "faq/index.html";
  const canonicalPath = "faq/";
  const rel = relFor(1);
  const title = `2027拜年高频问答目录（${faqs.length}问）｜领导回复、HR拜年、羊年成语与日期`;
  const desc = `汇总 ${faqs.length} 个春节拜年最高频的搜索问题：收到领导拜年怎么回、给 HR/面试官拜年合适吗、羊年四字成语与谐音梗、2027 春节放假与除夕日期等，每问附可直接复制的答案。`;
  const c = makeCrumbs([{ name: "高频问答" }], 1, canonicalPath);

  // Group FAQs by sceneId
  const groups = {};
  faqs.forEach((f) => {
    const k = f.sceneId || "other";
    (groups[k] = groups[k] || []).push(f);
  });

  const groupHtml = Object.entries(groups).map(([gid, list]) => {
    const sc = sceneById[gid];
    return `<section class="section">
      <div class="sec-head"><div><h2>${esc(sc ? sc.name : "综合问题")}</h2></div>${sc ? `<a class="more-link" href="${rel}bainian/${sc.slug}/">对应话术场景 →</a>` : ""}</div>
      <div class="faq-list">${faqCardsHtml(list, 1)}</div>
    </section>`;
  }).join("\n");

  const html = makeHead({
    title,
    desc,
    depth: 1,
    canonicalPath,
    extraJsonLd: [c.ld],
  }) +
  topbar("faq", 1) +
  c.html +
  `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">高频问答 · ${faqs.length} 问</div>
      <h1>春节拜年最常搜的问题，一次说清</h1>
      <p class="lede">每一问都先给结论、再给可直接复制的回复模板。不用翻十几篇公众号文章。</p>
    </div>
    ${groupHtml}
  </main>` +
  footer(1) +
  scriptsBlock(1, ["bainian"], false, false) +
  `\n</body>\n</html>\n`;
  writePage(urlPath, html, 1);
}

// 7. Home page
{
  const urlPath = "index.html";
  const canonicalPath = "";
  const rel = "";
  const bossReply = sceneById["boss-reply"] || scenes.find((s) => s.id.includes("reply")) || scenes[0];
  const hrScene = sceneById["hr-network"] || scenes.find((s) => s.id.includes("hr")) || scenes[1] || scenes[0];

  const title = "2027拜年祝福语｜收到领导拜年怎么回·姓氏谐音头像·红包封面蹲点日历";
  const desc = "新年体面局：2027 羊年分寸拜年话术库（收到领导拜年怎么回、给 HR/内推人拜年、长辈客户话术）+ 姓氏谐音字标头像生成（无 AI 水印）+ 微信红包封面开抢倒计时日历。免费即用。";

  const homeH1 = `<span class="h1-line">拜年话不尬，头像不撞款</span><em class="h1-line">红包封面不错过</em>`;

  // top 6 boss-reply picks: choose diverse tags
  const bossPicks = [];
  const seenTags = new Set();
  (bossReply ? bossReply.items : []).forEach((it) => {
    if (bossPicks.length < 6 && !seenTags.has(it.tag)) { bossPicks.push(it); seenTags.add(it.tag); }
  });
  (bossReply ? bossReply.items : []).forEach((it) => {
    if (bossPicks.length < 6 && !bossPicks.includes(it)) bossPicks.push(it);
  });

  const hrPicks = (hrScene ? hrScene.items : []).slice(0, 4);

  // Surname quick wall (top 96 surnames) - buttons that open mark modal
  const quickSurnames = surnames.slice(0, 96);
  const surnameWallHtml = quickSurnames.map((s) =>
    `<button type="button" class="surname-cell" data-act="quick-mark" data-surname="${esc(s.ch)}" title="一键生成 ${esc(s.ch)} 姓字标">${esc(s.ch)}</button>`
  ).join("\n        ");

  // Hot FAQs top 10
  const topFaqs = faqs.slice(0, 10);

  // Show 4 representative scenes in rich cards or all 12
  const sceneCards = scenes.map((s) => {
    const badge = ["boss-reply", "hr-network"].includes(s.id) ? '<span class="sc-badge">高频刚需</span>' : `<span class="sc-badge" style="background:var(--gold-soft);color:#7c5b1c">${s.items.length} 条</span>`;
    return `<a class="card scene-card" href="${rel}bainian/${s.slug}/">
      <div class="sc-top"><span class="sc-name">${esc(s.shortName)}</span>${badge}</div>
      <div class="sc-desc">${esc(s.audience)}</div>
      <div class="sc-sample">「${esc(s.items[0] ? s.items[0].short : "")}」</div>
    </a>`;
  }).join("\n      ");

  const webSiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: BRAND,
    url: `${BASE_URL}/`,
    inLanguage: "zh-CN",
    description: desc,
    publisher: { "@type": "Person", name: AUTHOR_NAME, url: AUTHOR_URL },
  };

  const homeItems = Array.isArray(C.items) ? C.items : [];

  const html = makeHead({
    title,
    desc,
    depth: 0,
    canonicalPath,
    keywords: "收到领导拜年怎么回,拜年祝福语,2027羊年,姓氏谐音梗,姓氏头像,红包封面免费领取,给HR拜年",
    extraJsonLd: [jsonLd(webSiteLd)],
  }) +
  topbar("home", 0) +
  `<main class="wrap">
    <section class="hero-grid">
      <div class="card hero-copy">
        <div class="eyebrow">2027 · 丁未羊年 · 春节 2 月 6 日</div>
        <h1>${homeH1}</h1>
        <p class="hero-sub">给领导回话不谄媚、给 HR 拜年不刻意、给长辈祝福不套话。文案一键复制、姓氏字标直接出图、红包封面实时倒计时，全部免费，打开就用。</p>
        <div class="quick-label"><span>大家都在搜（点直达）：</span><a href="${rel}bainian/" style="font-size:12px">全部 ${scenes.length} 个场景 →</a></div>
        <div class="quick-pills">
          <a class="pill-link hot" href="${rel}bainian/${bossReply ? bossReply.slug : ""}/">收到领导拜年怎么回</a>
          <a class="pill-link hot" href="${rel}bainian/${hrScene ? hrScene.slug : ""}/">给 HR / 内推人拜年</a>
          <a class="pill-link" href="${rel}bainian/">领导只发四个字怎么回</a>
          <a class="pill-link" href="${rel}xing/">杨姓 / 姓氏谐音头像</a>
          <a class="pill-link" href="${rel}hongbao/">红包封面今天几点抢</a>
          <a class="pill-link" href="${rel}faq/">羊年四字成语大全</a>
        </div>
      </div>

      <a class="grab-banner" href="${rel}hongbao/" style="display:flex" aria-label="查看红包封面蹲点日历">
        <div>
          <span class="gb-tag"><span class="dot-live"></span>红包封面 · 下场蹲点倒计时</span>
          <h2 id="next-grab-name">正在同步最近开抢场次</h2>
          <div class="gb-count" id="next-grab-cd">--:--:--</div>
          <div class="gb-note" id="next-grab-when">实时计算中</div>
        </div>
        <div>
          <div class="gb-actions">
            <span class="btn-onred solid">去蹲点日历（含密令与官方入口）→</span>
            <span class="btn-onred" id="next-grab-now">现在可领场次计算中…</span>
          </div>
        </div>
      </a>
    </section>

    ${bossReply ? `<section class="section" data-wish-scope id="home-boss">
      <div class="sec-head">
        <div>
          <div class="eyebrow" style="margin-bottom:4px">第一高频刚需</div>
          <h2>收到领导拜年怎么回？</h2>
          <div class="sub">领导只发四个字、凌晨发来、顺带提工作……都给你备好了 · <a href="${rel}bainian/${bossReply.slug}/" style="color:var(--cinnabar)">进专页看全部 ${bossReply.items.length} 条 →</a></div>
        </div>
      </div>
      ${customBar("#home-boss", true, true)}
      <div class="wish-list">
        ${bossPicks.map((it, i) => wishCardHtml(it, i, bossReply.id, bossReply.name)).join("\n        ")}
      </div>
    </section>` : ""}

    <section class="section">
      <div class="sec-head">
        <div>
          <div class="eyebrow" style="margin-bottom:4px">姓氏专属 · 不会写错汉字</div>
          <h2>点你的姓，10 秒做一张羊年姓氏头像</h2>
          <div class="sub">纯模板排版（不是 AI 生图），汉字笔画像印刷一样清楚，无 AI 水印，直接下载换头像</div>
        </div>
        <a class="more-link" href="${rel}xing/">进字标工坊调版式 →</a>
      </div>
      <div class="panel">
        <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;justify-content:space-between;margin-bottom:14px">
          <div style="font-size:14px;color:var(--ink-2)">点任意姓氏，<strong style="color:var(--cinnabar)">立刻弹出做好的字标</strong>，还能切换谐音词和 4 款版式；也可以自己打字输入冷门姓。</div>
          <button type="button" class="btn btn-primary" data-act="quick-mark" data-surname="杨">试做一个「杨」字标看看</button>
        </div>
        <div class="surname-cloud">
          ${surnameWallHtml}
        </div>
      </div>
    </section>

    ${hrScene ? `<section class="section" data-wish-scope id="home-hr">
      <div class="sec-head">
        <div>
          <div class="eyebrow" style="margin-bottom:4px">求职人脉维护</div>
          <h2>给 HR / 面试官 / 内推学长拜年</h2>
          <div class="sub">自然真诚不尴尬，不在祝福里硬塞「求内推」 · <a href="${rel}bainian/${hrScene.slug}/" style="color:var(--cinnabar)">全部 ${hrScene.items.length} 条 →</a></div>
        </div>
      </div>
      ${customBar("#home-hr", true, false)}
      <div class="wish-list">
        ${hrPicks.map((it, i) => wishCardHtml(it, i, hrScene.id, hrScene.name)).join("\n        ")}
      </div>
    </section>` : ""}

    <section class="section">
      <div class="sec-head">
        <div>
          <h2>12 个场景，照着对象选就行</h2>
          <div class="sub">每个场景都写清了「为什么这么说」的分寸原则和细分时机</div>
        </div>
        <a class="more-link" href="${rel}bainian/">进入总库（支持搜索筛选）→</a>
      </div>
      <div class="scene-grid">
        ${sceneCards}
      </div>
    </section>

    <section class="section">
      <div class="sec-head">
        <div><h2>大家最常问的 10 个问题</h2><div class="sub">点进去直接看结论和可复制的模板</div></div>
        <a class="more-link" href="${rel}faq/">全部 ${faqs.length} 个问答 →</a>
      </div>
      <div class="faq-list">
        ${topFaqs.map((f) => `<a class="card faq-item" href="${rel}faq/${f.slug}/"><div class="q"><span>${esc(f.q)}</span><span>答案 →</span></div><div class="a">${esc(f.a)}</div></a>`).join("\n        ")}
      </div>
    </section>

    <section class="section">
      <div class="note-box" style="margin-top:8px">
        <b>关于图片为什么没有「AI 生成」标识：</b>2025 年 9 月起施行的《人工智能生成合成内容标识办法》要求 AI 生成合成的内容添加标识。本站所有姓氏字标和福卡都是<strong>固定版式模板 + 文字排版</strong>生成的图形（相当于用 Word/Canva 模板打字），汉字不会画错、不会被画成奇怪偏旁，且使用的是 SIL OFL 开源可商用字体。真正需要你注意的是：如果把 AI 写的整段祝福直接复制发出去，容易有「一看就是群发 AI 腔」的廉价感——本站文案全部按「短长交错、有具体生活细节、不堆四字词」的标准写过一轮。
      </div>
    </section>
  </main>` +
  footer(0) +
  scriptsBlock(0, ["hongbao"], true, true) +
  `\n</body>\n</html>\n`;

  writePage(urlPath, html, 0);
}

// ---------- Copy static assets ----------
function copyDir(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

copyDir(path.join(SRC, "css"), path.join(DIST, "assets", "css"));
copyDir(path.join(SRC, "js"), path.join(DIST, "assets", "js"));
copyDir(path.join(SRC, "data"), path.join(DIST, "assets", "data"));
copyDir(path.join(ROOT, "assets", "fonts"), path.join(DIST, "assets", "fonts"));
copyDir(path.join(ROOT, "assets", "previews"), path.join(DIST, "assets", "previews"));

// ---------- robots.txt, sitemap.xml, .nojekyll, 404.html ----------
fs.writeFileSync(path.join(DIST, ".nojekyll"), "", "utf8");

fs.writeFileSync(
  path.join(DIST, "robots.txt"),
  `User-agent: *\nAllow: /\n\n# Major search & AI crawlers welcome\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: Baiduspider\nAllow: /\n\nSitemap: ${BASE_URL}/sitemap.xml\n`,
  "utf8"
);

const allUrls = [
  "",
  "bainian/",
  ...sceneUrls,
  "xing/",
  ...surnameUrls,
  "hongbao/",
  "faq/",
  ...faqUrls,
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls
  .map((u) => {
    const prio = u === "" ? "1.0" : (u === "bainian/" || u === "xing/" || u === "hongbao/" ? "0.9" : "0.8");
    return `  <url><loc>${BASE_URL}/${u}</loc><lastmod>${UPDATED}</lastmod><changefreq>daily</changefreq><priority>${prio}</priority></url>`;
  })
  .join("\n")}\n</urlset>\n`;
fs.writeFileSync(path.join(DIST, "sitemap.xml"), sitemap, "utf8");

// 404.html: inline styles & root-prefix detection (GitHub Pages serves at original bad URL)
const repoPrefixScript = `<script>(function(){var p=location.pathname;var markers=["/bainian/","/xing/","/hongbao/","/faq/"];var root=null;for(var i=0;i<markers.length;i++){var idx=p.indexOf(markers[i]);if(idx!==-1){root=p.slice(0,idx+1);break;}}if(!root){root=p.slice(0,p.lastIndexOf("/")+1);}var links=[["index.html","回首页"],["bainian/","拜年话术"],["xing/","姓氏头像"],["hongbao/","红包封面日历"],["faq/","高频问答"]];var html='<div style="display:flex;gap:16px;flex-wrap:wrap;justify-content:center">';for(var j=0;j<links.length;j++){html+='<a style="color:#b43227;font-weight:600" href="'+root+links[j][0]+'">'+links[j][1]+'</a>';}html+='</div>';document.write(html);})();</script>`;
const notFoundHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>页面走丢了 - ${BRAND}</title><style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#f6f1e7;color:#211c18;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;text-align:center;padding:24px}h1{font-size:28px;margin:0 0 10px;font-family:Georgia,"SimSun",serif}p{color:#7d7268;margin:0 0 20px}a{text-decoration:none}.seal{width:56px;height:56px;background:#b43227;color:#fff8ee;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:30px;font-family:"SimSun",serif;margin-bottom:18px}</style></head><body><div class="seal">吉</div><h1>这个页面不存在或已搬走</h1><p>春节话术、姓氏字标和红包封面日历都在下面：</p>${repoPrefixScript}</body></html>`;
fs.writeFileSync(path.join(DIST, "404.html"), notFoundHtml, "utf8");

console.log(`Built static site into ${DIST}`);
console.log(`Pages: home + ${scenes.length} scene pages + hub + ${surnames.length} surname pages + hub + hongbao + ${faqs.length} FAQ pages + hub = ${allUrls.length} URLs`);
