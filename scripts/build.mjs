import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const assembleCustom = require(path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "src", "js", "assemble.js"));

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
  if (!fs.existsSync(full)) return key === "COVERS_DATA" ? { updatedAt: UPDATED, items: [] } : {};
  const code = fs.readFileSync(full, "utf8");
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: full });
  return sandbox.window[key] || {};
}

const W = loadWindowData("src/data/wishes-data.js", "WISHES_DATA");
const C = loadWindowData("src/data/covers-data.js", "COVERS_DATA");
const PLUS = loadWindowData("src/data/plus-data.js", "PLUS_DATA");
const SURNAMES_SLUGS = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "surnames-slugs.json"), "utf8"));

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/<\//g, "<\\/")}</script>`;
const pad2 = (n) => String(n).padStart(2, "0");

function cleanSlug(s, fallback) {
  const v = String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return v || fallback;
}
function normItem(it) {
  if (typeof it === "string") return { short: it, long: it, tag: "通用", tip: "" };
  return { short: String(it.short || it.long || "").trim(), long: String(it.long || it.short || "").trim(), tag: String(it.tag || "通用").trim(), tip: String(it.tip || it.note || "").trim() };
}

const scenes = (W.scenes || []).map((sc, i) => ({
  id: String(sc.id || `scene-${i}`),
  slug: cleanSlug(sc.slug || sc.id, `scene-${i + 1}`),
  name: String(sc.name || sc.shortName || "拜年话术").trim(),
  shortName: String(sc.shortName || sc.name || "拜年话术").trim(),
  audience: String(sc.audience || "").trim(),
  principle: Array.isArray(sc.principle) ? sc.principle.map((p) => String(p).trim()).filter(Boolean) : String(sc.principle || "").split(/[。；;\n]+/).map((p) => p.trim()).filter((p) => p.length > 6),
  items: (sc.items || []).map(normItem).filter((x) => x.short),
}));
const sceneById = Object.fromEntries(scenes.map((sc) => [sc.id, sc]));

const faqs = [];
const usedFaqSlugs = new Set();
(W.faqs || []).forEach((f, i) => {
  const q = String(f.q || "").trim();
  if (!q) return;
  let slug = cleanSlug(f.slug, `qa-${i + 1}`);
  while (usedFaqSlugs.has(slug)) slug = `${slug}-${i + 1}`;
  usedFaqSlugs.add(slug);
  const picks = (Array.isArray(f.items) && f.items.length ? f.items : []).map(normItem).filter((x) => x.short);
  faqs.push({ slug, sceneId: String(f.sceneId || ""), q, a: String(f.a || "").trim(), items: picks.slice(0, 3) });
});

const rawSurnames = W.surnames || {};
const surnameChars = Object.keys(rawSurnames).filter((s) => s && /^[\u4e00-\u9fff]$/.test(s));
const orderIndex = Object.keys(SURNAMES_SLUGS);
surnameChars.sort((a, b) => (orderIndex.indexOf(a) === -1 ? 9999 : orderIndex.indexOf(a)) - (orderIndex.indexOf(b) === -1 ? 9999 : orderIndex.indexOf(b)));

const surnames = [];
const usedSurnameSlugs = new Set();
for (const ch of surnameChars) {
  const base = SURNAMES_SLUGS[ch] || `s${ch.charCodeAt(0).toString(36)}`;
  let slug = base, n = 2;
  while (usedSurnameSlugs.has(slug)) slug = `${base}-${n++}`;
  usedSurnameSlugs.add(slug);
  const words = Array.from(new Set((rawSurnames[ch] || []).map((w) => String(w).trim()).filter(Boolean))).slice(0, 4);
  const markFile = path.join(ROOT, "assets", "previews", "marks", `${slug}.jpg`);
  surnames.push({ ch, slug, words, previewRel: fs.existsSync(markFile) ? `assets/previews/marks/${slug}.jpg` : "assets/previews/samples/yang-round.jpg" });
}

const TINTS = ["blue", "lav", "rose", "teal", "aqua", "peach"];
const SCENE_TINT = {
  "boss": "blue", "boss-reply": "rose", "hr-network": "lav", "mentor": "aqua",
  "bigboss": "blue", "clients": "teal", "parents": "rose", "inlaws": "peach",
  "friends": "yellow", "introvert": "lav", "kickoff": "teal", "lantern": "rose",
};
function tintsForScene(id) {
  const t = SCENE_TINT[id] || "blue";
  return Array.from(new Set([t, "blue", "lav", "aqua", "teal"]));
}

const FAQ_TOPIC_WORDS = ["只发四字", "四字", "凌晨", "清晨", "一大段", "顺带提工作", "语音", "群", "前同事", "前领导", "内推", "面试官", "Offer", "导师", "大老板", "客户", "丈母娘", "公婆", "妈妈", "爸爸", "爸妈", "亲戚", "社恐", "开工", "元宵", "卡点", "敷衍", "幽默", "领导"];
function rankPicksForFaq(f, sc) {
  const q = f.q;
  const topics = FAQ_TOPIC_WORDS.filter((w) => q.indexOf(w) !== -1);
  const pool = scenes.flatMap((s) => s.items.map((it) => ({ ...it, _sc: s.id })));
  return pool.map((it) => {
    let score = 0;
    const t = it.tag || "";
    const tCompact = t.replace(/\s+/g, "");
    if (tCompact.length >= 2 && q.indexOf(tCompact) !== -1) score += 40;
    topics.forEach((kw) => {
      if (t.indexOf(kw) !== -1) score += 18;
      if (it.short.indexOf(kw) !== -1 || it.long.indexOf(kw) !== -1) score += 3;
    });
    if (it._sc === f.sceneId) score += 6;
    if ((f.items || []).some((x) => x.short === it.short)) score += 3;
    return { it, score };
  }).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.it);
}
function faqKind(q) {
  if (/四字|成语|谐音梗/.test(q) && !/领导|HR|客户|长辈|怎么回/.test(q)) return "idiom";
  if (/水印|AI|标识|合规/.test(q)) return "ai";
  if (/放假|几月几|哪天|初几|除夕.*几|春节.*几|时间|什么时候发|几点/.test(q) && !/怎么回/.test(q)) return "time";
  return "wish";
}

// ---------- Shared UI fragments ----------
function relFor(depth) { return depth === 0 ? "" : "../".repeat(depth); }

function makeHead({ title, desc, depth, canonicalPath, ogImage, extraJsonLd = [], keywords = "" }) {
  const rel = relFor(depth);
  const url = BASE_URL + "/" + (canonicalPath || "");
  const og = ogImage || `${BASE_URL}/assets/previews/og-cover.jpg`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ""}
<meta name="applicable-device" content="pc,mobile">
<meta name="format-detection" content="telephone=no">
<meta name="theme-color" content="#FAFBFF">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect x='3' y='3' width='58' height='58' rx='14' fill='%23FFEAF2' stroke='%23FBCFE0' stroke-width='2'/%3E%3Ctext x='32' y='43' font-size='34' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='%23C83252'%3E%E5%90%89%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="${rel}assets/fonts/fonts.css">
<link rel="stylesheet" href="${rel}assets/css/site.css">
${extraJsonLd.join("\n")}
</head>
<body>`;
}

function topbar(active, depth) {
  const rel = relFor(depth);
  const items = [
    { href: `${rel}index.html`, label: "首页", key: "home" },
    { href: `${rel}bainian/`, label: "拜年话术", key: "bainian" },
    { href: `${rel}xing/`, label: "姓氏头像", key: "xing" },
    { href: `${rel}hongbao/`, label: "红包封面", key: "hongbao" },
    { href: `${rel}faq/`, label: "高频问答", key: "faq" },
  ];
  return `<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="${rel}index.html"><span class="brand-mark">吉</span>新年体面局<span class="brand-sub">2027 丁未羊年 · 分寸话术与姓氏字标</span></a>
    <nav class="nav" aria-label="主导航">
      ${items.map((it) => `<a href="${it.href}"${it.key === active ? ' class="active"' : ""}>${it.label}</a>`).join("\n      ")}
    </nav>
  </div>
</header>`;
}

function makeCrumbs(list, depth, canonicalPath) {
  const rel = relFor(depth);
  const cleanItems = list.map((c, i) => {
    let abs;
    if (i === list.length - 1 && !c.href) abs = `${BASE_URL}/${canonicalPath}`;
    else if (c.href) abs = c.href.startsWith("http") ? c.href : new URL(c.href, `${BASE_URL}/${canonicalPath}`).href;
    else abs = `${BASE_URL}/${canonicalPath}`;
    return { "@type": "ListItem", position: i + 2, name: c.name, item: abs };
  });
  const ld = jsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: BRAND, item: `${BASE_URL}/` }, ...cleanItems] });
  const html = `<nav class="crumbs wrap" aria-label="面包屑"><a href="${rel}index.html">首页</a>${list.map((c) => `<span>/</span>${c.href ? `<a href="${c.href}">${esc(c.name)}</a>` : `<span>${esc(c.name)}</span>`}`).join("")}</nav>`;
  return { html, ld };
}

function footer(depth) {
  const rel = relFor(depth);
  return `<footer class="footer">
  <div class="wrap">
    <div class="footer-links">
      <a href="${rel}bainian/">拜年话术库</a><a href="${rel}xing/">姓氏头像工坊</a><a href="${rel}hongbao/">红包封面日历</a><a href="${rel}faq/">高频问答库</a>
      ${scenes.slice(0, 6).map((s) => `<a href="${rel}bainian/${s.slug}/">${esc(s.shortName)}</a>`).join("")}
    </div>
    <div class="footer-inner">
      <div>${BRAND} · 更新于 ${UPDATED} · 字标与福卡均为固定模板排版生成，非 AI 生图、无 AI 水印。红包封面活动规则以品牌官方实时公示为准。</div>
      <div>出品：<a href="${AUTHOR_URL}" target="_blank" rel="noopener">${AUTHOR_NAME}</a></div>
    </div>
  </div>
</footer>`;
}

function scriptsBlock(depth, names, opts = {}) {
  const rel = relFor(depth);
  const out = [`<script src="${rel}assets/js/common.js"></script>`];
  if (opts.wishes) out.push(`<script src="${rel}assets/data/wishes-data.js"></script>`);
  if (opts.covers) out.push(`<script src="${rel}assets/data/covers-data.js"></script>`);
  if (opts.plus) out.push(`<script src="${rel}assets/data/plus-data.js"></script>`);
  if (opts.assemble) out.push(`<script src="${rel}assets/js/assemble.js"></script>`);
  names.forEach((n) => out.push(`<script src="${rel}assets/js/${n}.js"></script>`));
  return out.join("\n");
}

function writePage(relUrlPath, html) {
  const full = path.join(DIST, relUrlPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html, "utf8");
}

function secHead(title, sub, moreHref, moreText) {
  return `<div class="sec-head"><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div>${moreHref ? `<a class="more-link" href="${moreHref}">${esc(moreText || "查看更多 →")}</a>` : ""}</div>`;
}

function customBar(scopeSelector, salutation = true, sign = false, exTools = false) {
  if (exTools) {
    return `<div class="ex-tools" data-scope="${esc(scopeSelector)}">
    <input id="wish-search" class="search-input" type="search" placeholder="搜索文案关键词：如 只发四字 / 凌晨 / 内推 / 丈母娘 / 开工…" aria-label="搜索拜年文案">
    <div class="seg" role="group" aria-label="切换文案长度">
      <button type="button" data-mode="short" class="active">短句</button>
      <button type="button" data-mode="long">长句</button>
    </div>
    ${salutation ? `<label style="font-size:13px;color:var(--ink-2)">称呼<input type="text" class="text-input" data-role="salutation" placeholder="如 王总" maxlength="12" autocomplete="off"></label>` : ""}
  </div>`;
  }
  return `<div class="custom-bar" data-scope="${esc(scopeSelector)}">
  <div class="seg" role="group" aria-label="切换文案长度">
    <button type="button" data-mode="short" class="active">短句版</button>
    <button type="button" data-mode="long">长句版</button>
  </div>
  ${salutation ? `<label>称呼<input type="text" class="text-input" data-role="salutation" placeholder="如：王总 / 李姐" maxlength="12" autocomplete="off"></label>` : ""}
  ${sign ? `<label>落款<input type="text" class="text-input" data-role="sign" placeholder="福卡署名（可空）" maxlength="10" autocomplete="off"></label>` : ""}
  <span class="cust-note">填称呼自动加到开头</span>
</div>`;
}

function wishCardHtml(it, idx, scId, scName, tints) {
  const arr = tints && tints.length ? tints : TINTS;
  const t = arr[idx % arr.length];
  return `<article class="qcard wish-card" data-t="${t}" data-short="${esc(it.short)}" data-long="${esc(it.long)}" data-tag="${esc(it.tag)}" data-scene="${esc(scId)}" data-scene-name="${esc(scName)}">
  <div class="qc-top"><span class="qc-tag">${esc(it.tag)}</span><span class="qc-no">#${pad2(idx + 1)}</span></div>
  <p class="qc-text wish-text">${esc(it.short)}</p>
  <div class="qc-foot"><span class="qc-tip">${esc(it.tip || "复制后去微信粘贴")}</span><div class="qc-btns"><button type="button" class="btn btn-white btn-sm" data-act="card">做福卡</button><button type="button" class="btn btn-blue btn-sm" data-act="copy">复制</button></div></div>
</article>`;
}

function faqCardsHtml(list, depth, showAnswer = true) {
  const rel = relFor(depth);
  return list.map((f) => `<a class="faq-item" href="${rel}faq/${f.slug}/">
    <div class="q"><span>${esc(f.q)}</span><span>答案 →</span></div>
    ${showAnswer ? `<div class="a">${esc(f.a)}</div>` : ""}
  </a>`).join("\n");
}

function pitfallPairsHtml(items) {
  return `<div class="vs-list">${items.map((it) => `<div class="card vs-card">
    <div class="vs-pair">
      <div class="vs-row vs-bad"><div class="vs-badge">✕ 不建议这么发</div><p class="vs-text">${esc(it.bad)}</p><p class="vs-why">${esc(it.badWhy)}</p></div>
      <div class="vs-row vs-good"><div class="vs-badge">✓ 换成这样说</div><p class="vs-text">${esc(it.good)}</p><p class="vs-why">${esc(it.goodWhy)}</p></div>
    </div>
  </div>`).join("")}</div>`;
}

function pitfallsHtml(sceneId) {
  const group = (PLUS.pitfalls || []).find((p) => p.sceneId === sceneId);
  return group && group.items ? pitfallPairsHtml(group.items) : "";
}

function timingHtml() {
  const list = PLUS.sendTiming || [];
  return `<div class="time-grid">${list.map((t, i) => `<div class="card time-card" data-t="${TINTS[i % TINTS.length]}">
    <span class="state">${esc(t.label)}</span>
    <div class="t-time">${esc(t.timeRange)}</div>
    <h3>${esc(t.bestFor)}</h3>
    <p>${esc(t.advice)}</p>
    <div class="t-avoid"><strong>注意：</strong>${esc(t.avoid)}</div>
  </div>`).join("")}</div>`;
}

function customizerHtml() {
  const cust = PLUS.customizer;
  if (!cust) return "";
  const chipRow = (items, attr, defId) => items.map((it) => `<button type="button" class="chip${it.id === defId ? " active" : ""}" data-${attr}="${esc(it.id)}"${it.hint ? ` title="${esc(it.hint)}"` : ""}>${esc(it.name)}</button>`).join("\n");
  const defaults = { rel: "boss", sit: "reply4", tone: "steady", name: "", fact: "" };
  const initCards = [0, 1, 2].map((v) => {
    const txt = assembleCustom(cust, { ...defaults, variant: v }, 0);
    const tints = ["blue", "rose", "teal"], labels = ["A", "B", "C"];
    return `<article class="qcard wish-card" data-t="${tints[v]}" data-short="${esc(txt)}" data-long="${esc(txt)}" data-tag="定制">
  <div class="qc-top"><span class="qc-tag">定制版本 ${labels[v]}</span><span class="qc-no">0${v + 1}</span></div>
  <p class="qc-text wish-text">${esc(txt)}</p>
  <div class="qc-foot"><span class="qc-tip">可在上方填称呼或具体小事</span><div class="qc-btns"><button type="button" class="btn btn-white btn-sm" data-act="card">做福卡</button><button type="button" class="btn btn-blue btn-sm" data-act="copy">复制</button></div></div>
</article>`;
  }).join("\n");

  return `<div class="cust-grid" id="customizer">
    <div class="cust-left">
      <div class="cf-grp"><div class="cf-t">给谁发</div><div class="chip-row cf-pills" style="margin:0">${chipRow(cust.rels || [], "rel", "boss")}</div></div>
      <div class="cf-grp"><div class="cf-t">什么情况</div><div class="chip-row cf-pills" style="margin:0">${chipRow(cust.situations || [], "sit", "reply4")}</div></div>
      <div class="cf-grp"><div class="cf-t">想要什么语气</div><div class="chip-row cf-pills" style="margin:0">${chipRow(cust.tones || [], "tone", "steady")}</div></div>
      <input id="cust-name" class="pill-inp full-pill" type="text" placeholder="对方称呼（如 王总，可空）" maxlength="12" autocomplete="off">
      <input id="cust-fact" class="pill-inp full-pill" type="text" placeholder="今年对方帮过你的一件小事（选填）" maxlength="30" autocomplete="off">
      <button type="button" class="btn btn-blue" style="width:100%" id="cust-shuffle">换一组说法 ↻</button>
    </div>
    <div class="cust-right" id="cust-results">${initCards}</div>
  </div>`;
}

const KIND_LABEL = { A: "官方直领", B: "小程序领取", C: "公众号回复", D: "任务/抽奖" };
const KIND_TINT = { A: "teal", B: "blue", C: "lav", D: "peach" };

function parseStartIso(it) {
  if (it.startDate) return String(it.startDate);
  const t = String(it.startText || "").trim();
  if (/^(即日起|即日|未做|长期|现在)/.test(t)) return "";
  let m = t.match(/(20\d{2})[-/年.](\d{1,2})[-/月.](\d{1,2})/);
  if (m) {
    const mm = pad2(m[2]), dd = pad2(m[3]);
    const tmatch = t.match(/(\d{1,2}):(\d{2})/);
    const hm = tmatch ? `${pad2(tmatch[1])}:${tmatch[2]}` : ((it.dailyStart && /^\d{1,2}:\d{2}$/.test(it.dailyStart)) ? it.dailyStart : "00:00");
    return `${m[1]}-${mm}-${dd}T${hm}:00`;
  }
  m = t.match(/(\d{1,2})月(\d{1,2})[日号]/);
  if (m) {
    const hm = (it.dailyStart && /^\d{1,2}:\d{2}$/.test(it.dailyStart)) ? it.dailyStart : "00:00";
    return `2027-${pad2(m[1])}-${pad2(m[2])}T${hm}:00`;
  }
  return "";
}
function endIso(it) {
  const e = String(it.endDate || "");
  if (!e) return "";
  if (e.includes("T")) return e;
  const m = e.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? `${m[1]}-${pad2(m[2])}-${pad2(m[3])}T23:59:59` : e;
}

function renderHbCard(it, idx) {
  const brand = String(it.brand || "品牌");
  const kind = String(it.kind || "B").toUpperCase();
  const tint = KIND_TINT[kind] || "blue";
  const sIso = parseStartIso(it), eIso = endIso(it);
  const daily = it.dailyStart && /^\d{1,2}:\d{2}$/.test(it.dailyStart) ? it.dailyStart : "";
  const mpUrl = it.mpUrl && /^https:\/\/mp\.weixin\.qq\.com\//.test(it.mpUrl) ? it.mpUrl : "";
  const showUrl = it.showUrl && /^https:\/\/support\.weixin\.qq\.com\//.test(it.showUrl) ? it.showUrl : "";
  const miniName = String(it.miniName || "").trim();
  const miniShort = String(it.miniShortCode || "").trim();
  const offKeyword = String(it.offKeyword || "").trim();
  const steps = Array.isArray(it.steps) ? it.steps.filter(Boolean) : [];

  const acts = [];
  if (showUrl) {
    acts.push({ primary: `<a class="btn btn-blue btn-sm" href="${esc(showUrl)}" target="_blank" rel="noopener">官方直领 ↗</a>` });
    acts.push(`<button type="button" class="btn btn-white btn-sm" data-hb-copy="${esc(showUrl)}" data-hb-msg="链接已复制！粘贴到微信聊天里发送后点开才能领">复制链接</button>`);
  }
  if (miniShort && miniShort.startsWith("#小程序://")) {
    acts.push({ primary: `<button type="button" class="btn btn-blue btn-sm" data-hb-copy="${esc(miniShort)}" data-hb-msg="小程序短链已复制！粘贴到微信聊天框发送，点蓝色链接打开">复制小程序短链</button>` });
  }
  if (miniName) {
    acts.push({ primary: `<button type="button" class="btn btn-blue btn-sm" data-hb-copy="${esc(miniName)}" data-hb-msg="小程序全名已复制！去微信顶部搜索框粘贴搜索">复制小程序名</button>` });
  }
  if ((kind === "C" || offKeyword) && offKeyword) {
    acts.push({ primary: `<button type="button" class="btn btn-blue btn-sm" data-hb-copy="${esc(offKeyword)}" data-hb-msg="关键词已复制！去公众号对话框粘贴发送">复制关键词</button>` });
  }
  if (mpUrl) {
    acts.push(`<a class="btn btn-white btn-sm" href="${esc(mpUrl)}" target="_blank" rel="noopener">官方推文 ↗</a>`);
    acts.push(`<button type="button" class="btn btn-white btn-sm" data-hb-copy="${esc(mpUrl)}" data-hb-msg="推文链接已复制！粘贴到微信聊天框发送后点开，在推文内领取">复制推文链接</button>`);
  }
  const primaries = acts.filter((a) => a.primary);
  const others = acts.filter((a) => !a.primary);
  let actionHtml = "";
  if (primaries.length) actionHtml += primaries[0].primary;
  actionHtml += others.map((o) => o);
  actionHtml += primaries.slice(1).map((p) => p.primary.replace('btn btn-blue btn-sm', 'btn btn-white btn-sm')).join("");
  actionHtml += `<button type="button" class="btn btn-white btn-sm" data-remind="1">开抢提醒</button>`;

  const secretHtml = it.secretA
    ? `<div class="secret-box"><div>密令：<code>${esc(it.secretA)}</code></div><button type="button" class="btn btn-white btn-sm" data-hb-copy="${esc(it.secretA)}" data-hb-msg="密令已复制">复制密令</button></div>`
    : (it.secretQ && kind !== "A" ? `<div class="secret-box"><div>${esc(it.secretQ)}<div style="font-size:11.5px;color:var(--muted)">密令每天变，未核实不乱填</div></div></div>` : "");

  return `<article class="card hb-card" data-t="${tint}" data-id="${esc(it.id || "hb-" + idx)}" data-kind="${esc(kind)}" data-daily="${esc(daily)}" data-start="${esc(sIso)}" data-end="${esc(eIso)}" data-upcoming="${it.upcoming ? "1" : "0"}">
  <div class="hb-head">
    <div class="hb-brand-row">
      <div class="hb-seal">${esc(brand.charAt(0))}</div>
      <div>
        <div class="hb-title">${esc(it.title || brand)}</div>
        <div class="hb-sub">${esc(it.series || "品牌红包封面")} · ${it.needVip ? "需会员 · " : ""}${esc(KIND_LABEL[kind] || "活动")}</div>
      </div>
    </div>
    <span class="kind-tag">${esc(KIND_LABEL[kind] || "活动")}</span>
  </div>
  <div class="hb-time-box">
    <div><div style="font-size:12px;color:var(--ink-2)">${esc(it.startText || "以官方公示为准")}</div><span data-cd-label style="font-size:11px;color:var(--muted)">状态</span></div>
    <div class="hb-cd" data-cd>--:--:--</div>
  </div>
  <div class="hb-meta">
    ${it.quota ? `<span><b>数量：</b>${esc(it.quota)}</span>` : ""}
    ${it.limitRule ? `<span><b>限制：</b>${esc(it.limitRule)}</span>` : ""}
  </div>
  ${secretHtml}
  ${kind === "A" && !showUrl && mpUrl ? `<div class="hb-tips" style="color:var(--tint-ink)">封面组件/二维码在推文内，需复制链接到<strong>手机微信里打开推文</strong>领取。</div>` : ""}
  ${steps.length ? `<ol class="hb-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
  ${it.tips ? `<div class="hb-tips">${esc(it.tips)}</div>` : ""}
  <div class="hb-actions">${actionHtml}</div>
</article>`;
}

const STUDIO_TEMPLATES = [
  { id: "round", name: "红金团花", desc: "喜庆经典" },
  { id: "glaze-blue", name: "淡蓝釉面", desc: "现代清爽" },
  { id: "glaze-rose", name: "珊瑚柔粉", desc: "温柔年味" },
  { id: "seal", name: "朱印四字", desc: "印章书卷" },
  { id: "initial", name: "姓氏入印", desc: "左印右书" },
  { id: "classic", name: "墨韵横书", desc: "大字横排" },
];

function surnameStudioHtml(s, depth) {
  const rel = relFor(depth);
  const ws = s.words.length ? s.words : ["平安喜乐", "万事顺遂", "三羊开泰"];
  const defaultWord = ws[0];
  const tplBtns = STUDIO_TEMPLATES.map((t) => `<button type="button" class="tpl-btn${t.id === "round" ? " active" : ""}" data-tpl="${t.id}">
      <img class="tpl-thumb" src="${rel}assets/previews/samples/yang-${t.id}.jpg" alt="${esc(s.ch)}姓${t.name}版式预览" loading="lazy">
      <span class="tpl-name">${t.name}</span><span class="tpl-desc">${t.desc}</span>
    </button>`).join("\n");

  return `<div class="xing-studio" id="xing-studio" data-default-surname="${esc(s.ch)}" data-default-word="${esc(defaultWord)}">
    <div class="preview-box">
      <img id="sx-preview" class="art-preview" src="${rel}${s.previewRel}" alt="${esc(s.ch)}姓羊年姓氏头像：${esc(defaultWord)}" width="720" height="720">
      <div class="preview-actions">
        <a id="sx-download" class="btn btn-blue" download="${esc(s.ch)}-${esc(defaultWord)}.png" href="#">下载 PNG 原图</a>
        <button type="button" class="btn btn-white" id="sx-view">大图长按保存</button>
      </div>
      <div class="link-row">
        <button type="button" class="tlink" id="sx-grid4">六款合集拼图</button>
        <button type="button" class="tlink dim" id="sx-copy-caption">复制分享文案</button>
        <button type="button" class="tlink dim" id="sx-share-link">复制专属链接</button>
      </div>
      <p class="preview-hint">微信里点「大图长按保存」即可长按存相册。头像选 1:1，锁屏壁纸选 9:16。</p>
    </div>

    <div class="panel" style="padding:20px 22px">
      <div class="field-label" style="margin-top:0">姓氏（单字）</div>
      <input id="sx-surname" class="text-input" type="text" maxlength="1" value="${esc(s.ch)}" autocomplete="off" style="width:110px;font-size:18px;font-weight:700">

      <div class="field-label">用途尺寸</div>
      <div class="chip-row" id="sx-ratio" style="margin:0">
        <button type="button" class="chip active" data-ratio="1:1">1:1 头像（1024px）</button>
        <button type="button" class="chip" data-ratio="9:16">9:16 手机壁纸（1080×1920）</button>
      </div>

      <div class="field-label">选吉语</div>
      <div id="sx-words" class="word-options"></div>

      <div class="field-label">或输入自定义词（2–8 字）</div>
      <input id="sx-custom-word" class="text-input" style="width:100%;font-size:15px" type="text" maxlength="8" placeholder="例如：杨帆起航 / 平安喜乐" autocomplete="off">

      <div class="field-label">选版式（缩略图跟随你选的词实时变化）</div>
      <div class="tpl-grid">${tplBtns}</div>

      <div id="sx-sealmode-row" style="display:none;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button type="button" class="btn btn-white btn-sm btn-primary" data-smode="white">白文印（红底白字）</button>
        <button type="button" class="btn btn-white btn-sm" data-smode="red">朱文印（白底红字）</button>
      </div>

      <div class="switch-row"><label><input type="checkbox" id="sx-trad"> 传统印章读序（右上起读，用于印章款）</label></div>
      <div class="field-label">底部小字（可自定义，留空用默认）</div>
      <input id="sx-sub" class="text-input" style="width:100%;font-size:14px" type="text" maxlength="14" placeholder="留空自动排默认字样" autocomplete="off">
    </div>
  </div>`;
}

// ---------- Build pages ----------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const sceneUrls = [];

// 1. Scene pages
scenes.forEach((sc) => {
  const urlPath = `bainian/${sc.slug}/index.html`;
  const canonicalPath = `bainian/${sc.slug}/`;
  sceneUrls.push(canonicalPath);
  const rel = relFor(2);
  const title = `${sc.name}怎么发得体面？${sc.shortName}文案与回复模板（2027羊年）`;
  const desc = `${sc.audience || sc.name}：精选 ${sc.items.length} 条${sc.shortName}话术，附踩雷改写对照，支持填称呼一键复制与无水印福卡。${sc.principle[0] || ""}`.slice(0, 155);
  const c = makeCrumbs([{ name: "拜年话术", href: `${rel}bainian/` }, { name: sc.name }], 2, canonicalPath);

  const relatedFaqs = faqs.filter((f) => f.sceneId === sc.id).slice(0, 4);
  const fallbackFaqs = relatedFaqs.length >= 3 ? relatedFaqs : relatedFaqs.concat(faqs.filter((f) => !relatedFaqs.includes(f)).slice(0, 4 - relatedFaqs.length));
  const tags = Array.from(new Set(sc.items.map((it) => it.tag).filter(Boolean)));
  const tints = tintsForScene(sc.id);
  const pitHtml = pitfallsHtml(sc.id);

  const html = makeHead({
    title, desc, depth: 2, canonicalPath,
    keywords: `${sc.name},${sc.shortName},2027拜年祝福语,羊年拜年话术`,
    extraJsonLd: [c.ld],
  }) + topbar("bainian", 2) + c.html + `<main class="wrap" data-wish-scope>
    <div class="page-head">
      <div class="eyebrow">2027 羊年话术 · 分寸指南</div>
      <h1>${esc(sc.name)}</h1>
      <p class="lede">${esc(sc.audience || sc.name)}</p>
      <div class="meta-line"><span>共 ${sc.items.length} 条精选文案 · 更新 ${UPDATED}</span><a href="${rel}index.html#sec-customizer">去定制器生成专属版 →</a></div>
    </div>

    ${sc.principle.length ? `<div class="principle-box"><h2>这个场景的分寸原则</h2><ul>${sc.principle.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}

    <div class="toolbar">
      <input id="wish-search" class="search-input" type="search" placeholder="在本场景内搜：如 凌晨 / 四字 / 领导先发…" aria-label="搜索文案">
      <button type="button" class="btn btn-white" id="btn-copy-visible">复制筛选出的文案</button>
    </div>
    <div class="chip-row"><button type="button" class="chip active" data-tag="all">全部 ${sc.items.length}</button>${tags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    ${customBar("[data-wish-scope]", true, true)}
    <p style="font-size:13px;color:var(--muted);margin:4px 0 12px">显示 <strong id="wish-count" style="color:var(--brand-deep)">${sc.items.length}</strong> 条</p>

    <div class="wish-list" data-scene-section="${esc(sc.slug)}" data-fold="6">
      ${sc.items.map((it, i) => wishCardHtml(it, i, sc.id, sc.name, tints)).join("\n      ")}
    </div>
    <button type="button" id="wish-fold-btn" class="btn btn-white" style="margin:14px auto 0;display:flex">展开全部</button>
    <div class="empty-tip hidden" id="wish-empty">没有匹配到筛选条件的文案，清空搜索或点「全部」试试。</div>

    ${pitHtml ? `<section class="sec-block" id="pitfall">
      ${secHead(`「${esc(sc.shortName)}」避坑对照`, "左边是常见的踩雷说法，右边是更体面的替代")}
      ${pitHtml}
    </section>` : ""}

    ${fallbackFaqs.length ? `<section class="sec-block">
      ${secHead("相关高频问题", "点开看完整解答与对应话术", `${rel}faq/`, "全部问答 →")}
      <div class="faq-list">${faqCardsHtml(fallbackFaqs, 2)}</div>
    </section>` : ""}

    <section class="sec-block">
      ${secHead("其他场景", "", `${rel}bainian/`, "全部场景总库 →")}
      <div class="rel-grid">${scenes.filter((s) => s.slug !== sc.slug).slice(0, 8).map((s, i) => `<a class="card scene-card" data-t="${TINTS[i % TINTS.length]}" href="${rel}bainian/${s.slug}/"><span class="sc-name">${esc(s.shortName)}</span><span class="sc-count">${s.items.length} 条文案</span></a>`).join("")}</div>
    </section>
  </main>` + footer(2) + scriptsBlock(2, ["bainian"]) + `\n</body>\n</html>\n`;

  writePage(urlPath, html);
});

// 2. Bainian hub (all scenes with explorer bar)
{
  const rel = relFor(1);
  const totalCount = scenes.reduce((a, s) => a + s.items.length, 0);
  const c = makeCrumbs([{ name: "拜年话术" }], 1, "bainian/");

  const tabsHtml = `<a class="chip active" href="#sec-hub-top">全部场景</a>` + scenes.map((s) => `<a class="chip" href="#hub-sc-${esc(s.id)}">${esc(s.shortName)} ${s.items.length}</a>`).join("");
  const blocksHtml = scenes.map((sc) => `<section class="sec-block" id="hub-sc-${esc(sc.id)}" data-scene-section="${esc(sc.id)}" style="margin-top:24px;scroll-margin-top:90px">
      <div class="sec-head" data-t="${SCENE_TINT[sc.id] || "blue"}">
        <div><h2>${esc(sc.name)}</h2><div class="sub">${esc(sc.audience || "")} · 显示 <span data-blk-visible>${sc.items.length}</span> 条</div></div>
        <a class="more-link" href="${rel}bainian/${sc.slug}/">进专页看避坑对照 →</a>
      </div>
      <p class="sb-principle">${esc(sc.principle[0] || sc.audience)}</p>
      <div class="wish-list" data-fold="4">${sc.items.map((it, i) => wishCardHtml(it, i, sc.id, sc.name, tintsForScene(sc.id))).join("")}</div>
      <button type="button" class="btn btn-white btn-sm" data-expand-sec="1" style="margin:12px auto 0;display:flex">展开</button>
    </section>`).join("\n");

  const html = makeHead({
    title: `2027拜年祝福语大全｜${totalCount}条体面话术：领导/HR/长辈/客户回复模板`,
    desc: `2027 羊年拜年话术总库：收到领导拜年怎么回、给 HR 与内推人拜年怎么说、给长辈客户拜年不谄媚模板，共 ${totalCount} 条文案分类直出。`,
    depth: 1, canonicalPath: "bainian/",
    keywords: "拜年祝福语,收到领导拜年怎么回,给领导拜年,给HR拜年,2027羊年祝福语,高情商回复",
    extraJsonLd: [c.ld],
  }) + topbar("bainian", 1) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">拜年话术总库 · ${totalCount} 条</div>
      <h1>2027 拜年祝福语与回话指南</h1>
      <p class="lede">按对象与时机分好 12 类，点上方场景快速跳转，或搜索关键词直接筛选。所有文案无需跳转即可复制。</p>
      <div class="meta-line"><span>更新：${UPDATED}</span><span>除夕 2027-02-05 · 正月初一 2027-02-06</span></div>
    </div>

    <div id="sec-hub-top" class="custom-bar" style="flex-direction:column;align-items:stretch">
      ${customBar("[data-wish-scope]", true, false, true)}
      <div class="scene-tabs">${tabsHtml}</div>
    </div>

    <div data-wish-scope>
      <p style="font-size:13px;color:var(--muted);margin:0 0 16px">当前共显示 <strong id="wish-count" style="color:var(--brand-deep)">${totalCount}</strong> 条文案</p>
      ${blocksHtml}
      <div class="empty-tip hidden" id="wish-empty">没有匹配的文案，换个更短的关键词试试（例如只搜「四字」）。</div>
    </div>
  </main>` + footer(1) + scriptsBlock(1, ["bainian"]) + `\n</body>\n</html>\n`;
  writePage("bainian/index.html", html);
}

// 3. Surname pages + hub
const surnameUrls = [];
surnames.forEach((s, idx) => {
  const urlPath = `xing/${s.slug}/index.html`;
  const canonicalPath = `xing/${s.slug}/`;
  surnameUrls.push(canonicalPath);
  const rel = relFor(2);
  const wordsStr = s.words.join("、") || "平安喜乐、万事顺遂";
  const puns = s.words.filter((w) => w.indexOf(s.ch) !== -1);
  const plains = s.words.filter((w) => w.indexOf(s.ch) === -1);
  const hasPun = puns.length > 0;
  const title = hasPun ? `${s.ch}姓谐音梗与羊年四字吉语｜${puns.slice(0, 2).join("、")}姓氏头像制作` : `${s.ch}姓羊年姓氏头像制作｜${s.words.slice(0, 2).join("、")}姓氏印章字标`;
  const desc = `${s.ch}姓专属羊年字标与吉祥话：${wordsStr}。6 款版式与头像/壁纸尺寸切换，生成无 AI 水印高清原图。`;
  const c = makeCrumbs([{ name: "姓氏头像", href: `${rel}xing/` }, { name: `${s.ch}姓` }], 2, canonicalPath);

  const prev = surnames[(idx - 1 + surnames.length) % surnames.length];
  const next = surnames[(idx + 1) % surnames.length];
  const hotNeighbors = [prev, next].concat(surnames.filter((x) => ["王", "李", "张", "刘", "陈", "杨", "黄", "赵"].includes(x.ch) && x !== s)).slice(0, 10);

  const brandFaqA = hasPun
    ? `${s.ch}姓最自然的谐音词是「${puns.join("」「")}」，把姓氏直接嵌进吉祥寓意里，做头像既有专属感又不生硬。` + (plains.length ? `想要更清爽现代的观感，也可以选「${plains[0]}」，搭配淡彩釉面版式，辨识度一样很高。` : `给长辈发或正式场合用，也可以选「平安喜乐」「万事顺遂」。`) + `所有模板都是纯排版生成，可下载无 AI 水印高清原图。`
    : `${s.ch}姓硬凑四字谐音容易拗口甚至产生歧义（有的姓只是字形相近、读音并不同），所以我们不硬造谐音词，而是推荐「${s.words.join("」「")}」这类寓意稳的好词：想传统雅致就用「姓氏入印」把「${s.ch}」刻成印章，想干净现代就选淡蓝釉面或珊瑚柔粉版式，一样一眼看得出你的姓。`;

  const sampleScenes = scenes.filter((sc) => ["friends", "parents", "boss-reply"].includes(sc.id)).slice(0, 2);

  const html = makeHead({
    title, desc, depth: 2, canonicalPath,
    keywords: `${s.ch}姓谐音梗,${s.ch}姓头像,${s.ch}姓谐音成语,羊年姓氏头像,2027姓氏头像`,
    extraJsonLd: [c.ld, jsonLd({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `${s.ch}姓在羊年用什么四字词做头像最顺？`, acceptedAnswer: { "@type": "Answer", text: brandFaqA } }] })],
  }) + topbar("xing", 2) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">姓氏头像工坊</div>
      <h1>${esc(s.ch)}姓羊年字标与谐音吉语</h1>
      <p class="lede">推荐吉语：${esc(wordsStr)}。右侧换词、换版式或切换壁纸尺寸，直接下载高清图。</p>
    </div>

    ${surnameStudioHtml(s, 2)}

    <section class="sec-block">
      ${secHead(`${s.ch}姓选词建议`, "", "", "")}
      <div class="answer-hero" style="margin-top:0"><div class="ah-label">实用建议</div><p>${esc(brandFaqA)}</p></div>
    </section>

    <section class="sec-block">
      ${secHead("其他姓氏", "点姓氏进入它的专属页面（网址独立可收藏分享）", `${rel}xing/`, `全部 ${surnames.length} 个姓氏 →`)}
      <div class="surname-cloud">${hotNeighbors.map((n) => `<a class="surname-cell" href="${rel}xing/${n.slug}/" title="${esc(n.ch)}姓">${esc(n.ch)}</a>`).join("")}</div>
    </section>

    ${sampleScenes.length ? `<section class="sec-block">
      ${secHead("换好头像，配一句自然的拜年话", "支持填入称呼一键复制")}
      <div class="wish-list">${sampleScenes.flatMap((sc) => sc.items.slice(0, 2).map((it, i) => wishCardHtml(it, i, sc.id, sc.name, tintsForScene(sc.id)))).join("")}</div>
    </section>` : ""}
  </main>` + footer(2) + scriptsBlock(2, ["xing"], { wishes: true }) + `\n</body>\n</html>\n`;

  writePage(urlPath, html);
});

{
  const rel = relFor(1);
  const featured = surnames.find((x) => x.ch === "杨") || surnames[0];
  const c = makeCrumbs([{ name: "姓氏头像" }], 1, "xing/");
  const html = makeHead({
    title: `2027羊年姓氏头像生成器｜姓氏谐音梗四字成语大全（${surnames.length}个姓氏）`,
    desc: `输入姓氏生成专属羊年姓氏头像与手机壁纸：覆盖 ${surnames.length} 个常见姓氏谐音梗与四字吉语，6 款模板实时缩略预览，免费下载无 AI 水印 PNG。`,
    depth: 1, canonicalPath: "xing/",
    keywords: "姓氏头像,羊年姓氏头像,姓氏谐音梗,四字谐音成语,姓氏谐音网名,2027头像,手机壁纸",
    extraJsonLd: [c.ld],
  }) + topbar("xing", 1) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">姓氏头像与壁纸工坊</div>
      <h1>2027 姓氏头像生成器</h1>
      <p class="lede">选姓氏、挑词、换 6 款版式、切头像或壁纸尺寸。纯模板排版，汉字清晰不变形，不带 AI 水印。</p>
      <div class="meta-line"><span>已收录 ${surnames.length} 个姓氏专页</span><span>支持自定义任何姓氏</span></div>
    </div>

    ${featured ? surnameStudioHtml(featured, 1) : ""}

    <section class="sec-block">
      ${secHead("按姓氏进入专属页面", `共 ${surnames.length} 个姓氏，每姓有独立网址可直接收藏`, "", "")}
      <input id="surname-filter" class="search-input" type="search" placeholder="输入姓氏快速定位，如：杨、钱、陈…" style="max-width:360px;margin-bottom:12px">
      <div class="surname-cloud" id="surname-cloud-links">
        ${surnames.map((s) => `<a class="surname-cell" href="${rel}xing/${s.slug}/" title="${esc(s.ch)}姓：${esc(s.words.join("、"))}">${esc(s.ch)}</a>`).join("\n        ")}
      </div>
      <div class="note-box"><b>找不到你的姓？</b>直接在上方字标工坊的「姓氏」框里敲出你的姓，选「羊年通用吉语」或自定义四字词，一样能生成。</div>
    </section>
  </main>` + footer(1) + scriptsBlock(1, ["xing"], { wishes: true }) + `\n</body>\n</html>\n`;
  writePage("xing/index.html", html);
}

// 4. Hongbao page
{
  const items = Array.isArray(C.items) ? C.items : [];
  const c = makeCrumbs([{ name: "红包封面" }], 1, "hongbao/");
  const channels = (PLUS.hbGuide && PLUS.hbGuide.channels) || [];
  const hbFaqs = (PLUS.hbGuide && PLUS.hbGuide.faqs) || [];

  const html = makeHead({
    title: "2027微信红包封面免费领取日历：今日开抢时间、密令与官方入口汇总",
    desc: `持续核对的 2027 微信红包封面免费领日历：收录 ${items.length} 场品牌官方活动，实时开抢倒计时与到点响铃提醒。`,
    depth: 1, canonicalPath: "hongbao/",
    keywords: "红包封面,微信红包封面免费领取,红包封面密令,红包封面时间,2027红包封面",
    extraJsonLd: [c.ld],
  }) + topbar("hongbao", 1) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">微信红包封面蹲点日历</div>
      <h1>红包封面开抢时间与入口速查</h1>
      <p class="lede">核对每场的开抢时间、补货规律与官方领取路径。不编库存百分比，不乱填昨天的密令。</p>
      <div class="meta-line"><span>数据核对：${esc(C.updatedAt || UPDATED)}</span><span>共收录 ${items.length} 场已核实活动</span></div>
    </div>

    <div class="grab-banner" style="margin-top:16px">
      <span class="gb-tag"><span class="dot-live" style="width:7px;height:7px;border-radius:50%;background:var(--pop);display:inline-block;margin-right:6px"></span>下一场定时开抢倒计时（按本机时间）</span>
      <h2 id="next-grab-when">正在计算最近一场…</h2>
      <div class="gb-count" id="next-grab-cd">--:--:--</div>
      <div id="next-grab-now" class="gb-note" style="font-weight:600;color:var(--brand-deep)"></div>
      <div class="gb-note">封面需在<strong>手机微信内</strong>领取；电脑上可先点「复制小程序名 / 链接」，再按提示粘贴到微信操作。</div>
    </div>

    <div class="note-box"><b>防坑提醒：</b>① 封面领取后有效期通常为 3 个月；② 微信没有公开剩余库存接口，凡写「剩余 xx%」的都有水分；③ 官方领取全免费，别花钱买所谓内部序列号。</div>

    <div class="chip-row">
      <button type="button" class="chip active" data-hb-filter="now">进行中 · 今日可蹲</button>
      <button type="button" class="chip" data-hb-filter="A">官方直链秒领</button>
      <button type="button" class="chip" data-hb-filter="B">小程序 / 密令</button>
      <button type="button" class="chip" data-hb-filter="C">公众号关键词</button>
      <button type="button" class="chip" data-hb-filter="upcoming">未来预告</button>
      <button type="button" class="chip" data-hb-filter="all">全部（含已结束）</button>
    </div>
    <div class="toolbar" style="margin-top:0">
      <input id="hb-search" class="search-input" type="search" placeholder="搜品牌：如 爱回收 / 保险 / 银行 / 游戏…">
      <span style="font-size:13px;color:var(--muted)">显示 <strong id="hb-shown-count" style="color:var(--brand-deep)">${items.length}</strong> 场 · 快开抢的自动排前面</span>
    </div>

    <div class="hb-grid" id="hb-grid" data-fold="6">${items.map((it, i) => renderHbCard(it, i)).join("\n")}</div>
    <button type="button" id="hb-fold-btn" class="btn btn-white" data-hb-fold-toggle="1" style="margin:14px auto 0">展开全部</button>
    <div class="empty-tip hidden" id="hb-empty">这一类暂时没有可核实的场次（没查到官方确切预告就不编）。点上方「进行中 · 今日可蹲」看当前能领的。</div>

    ${channels.length ? `<section class="sec-block">
      ${secHead("还想蹲更多？去这 4 个官方渠道", "春节期间品牌官号和小程序常有表外场次")}
      <div class="chan-grid">${channels.map((ch, i) => `<div class="card time-card" data-t="${TINTS[i % TINTS.length]}">
        <span class="state">渠道 0${i + 1}</span><h3 style="margin-top:10px">${esc(ch.title)}</h3>
        <p><strong style="color:var(--ink)">路径：</strong>${esc(ch.path)}</p>
        <div class="t-avoid" style="color:var(--ink-2)">${esc(ch.tip)}</div>
      </div>`).join("")}</div>
      ${PLUS.hbGuide && PLUS.hbGuide.peakHoursNote ? `<div class="note-box"><b>放量时段经验：</b>${esc(PLUS.hbGuide.peakHoursNote)}</div>` : ""}
    </section>` : ""}

    ${hbFaqs.length ? `<section class="sec-block">
      ${secHead("红包封面常见问题", "领不到、在哪找、能不能转赠")}
      <div class="faq-grid-2">${hbFaqs.map((f) => `<div class="faq-item"><div class="q"><span>${esc(f.q)}</span></div><div class="a" style="-webkit-line-clamp:unset;display:block;margin-top:8px">${esc(f.a)}</div></div>`).join("")}</div>
    </section>` : ""}
  </main>` + footer(1) + scriptsBlock(1, ["hongbao"], { covers: true }) + `\n</body>\n</html>\n`;
  writePage("hongbao/index.html", html);
}

// 5. FAQ pages + hub
const faqUrls = [];
faqs.forEach((f) => {
  const urlPath = `faq/${f.slug}/index.html`;
  const canonicalPath = `faq/${f.slug}/`;
  faqUrls.push(canonicalPath);
  const rel = relFor(2);
  const sc = sceneById[f.sceneId] || scenes[0];
  const related = faqs.filter((x) => x.slug !== f.slug && x.sceneId === f.sceneId).slice(0, 3);
  if (related.length < 3) faqs.forEach((x) => { if (related.length < 3 && x.slug !== f.slug && !related.includes(x)) related.push(x); });

  const mainEntity = [{ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }]
    .concat(related.map((r) => ({ "@type": "Question", name: r.q, acceptedAnswer: { "@type": "Answer", text: r.a } })));

  const c = makeCrumbs([
    { name: "问答库", href: `${rel}faq/` },
    ...(sc ? [{ name: sc.shortName, href: `${rel}bainian/${sc.slug}/` }] : []),
    { name: f.q.length > 22 ? f.q.slice(0, 22) + "…" : f.q },
  ], 2, canonicalPath);

  const kind = faqKind(f.q);
  const scPool = sceneById[f.sceneId] || scenes[0];
  const picks = rankPicksForFaq(f, scPool);
  const gc = W.goatPhrases || { classic: [], pun: [] };

  let extraBody = "";
  if (kind === "idiom") {
    extraBody = `<section class="sec-block">
      ${secHead("羊年四字吉语速查", "点任意词直接复制，前半稳重通用、后半轻松谐音")}
      <div class="panel" style="margin-bottom:12px"><div class="field-label" style="margin-top:0">稳重通用（长辈、领导都合适）</div><div class="idiom-wall">${(gc.classic || []).map((w) => `<button type="button" class="chip" data-act="copy-raw" data-text="${esc(w)}">${esc(w)}</button>`).join("")}</div></div>
      <div class="panel"><div class="field-label" style="margin-top:0">羊年谐音梗（朋友同辈用更出彩）</div><div class="idiom-wall">${(gc.pun || []).map((w) => `<button type="button" class="chip" data-t="rose" data-act="copy-raw" data-text="${esc(w)}">${esc(w)}</button>`).join("")}</div></div>
    </section>`;
  } else if (kind === "time") {
    extraBody = `<section class="sec-block">${secHead("2027 春节各时段发送建议", "按时间对号入座")}${timingHtml()}</section>`;
  } else if (kind === "ai") {
    extraBody = `<section class="sec-block">${secHead("免费做无水印新年图", "固定模板排版，不属于 AI 生图，本身不带 AI 标识")}
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-blue" href="${rel}xing/">去做姓氏字标 / 壁纸 →</a><a class="btn btn-white" href="${rel}index.html#sec-customizer">定制走心话再生成福卡 →</a></div>
    </section>`;
  }

  const picksSection = picks.length ? `<section class="sec-block" data-wish-scope>
      ${secHead(kind === "ai" ? "放在图上的干净文案" : "可以直接复制的话术", kind === "ai" ? "可搭配上方工具做成无水印图" : "与本问题最贴近的几条，可带称呼复制")}
      ${customBar("[data-wish-scope]", true, false)}
      <div class="wish-list">${picks.map((it, i) => wishCardHtml(it, i, f.sceneId, sc ? sc.name : "拜年", tintsForScene(f.sceneId))).join("\n")}</div>
    </section>` : "";

  const html = makeHead({
    title: `${f.q}｜2027羊年实用回复参考`, desc: f.a.slice(0, 152), depth: 2, canonicalPath,
    extraJsonLd: [c.ld, jsonLd({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity })],
  }) + topbar("faq", 2) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">高频问答 · 2027 羊年</div>
      <h1>${esc(f.q)}</h1>
      <div class="meta-line"><span>更新：${UPDATED}</span>${sc ? `<span>相关场景：<a href="${rel}bainian/${sc.slug}/">${esc(sc.shortName)}</a></span>` : ""}</div>
    </div>

    <div class="answer-hero"><div class="ah-label">直接回答</div><p>${esc(f.a)}</p></div>

    ${picksSection}
    ${extraBody}

    <section class="sec-block">
      ${secHead("相关问题（附答案）", "", "", "")}
      <div class="faq-list">${related.map((r) => `<div class="faq-item"><div class="q"><a href="${rel}faq/${r.slug}/" style="font-weight:600">${esc(r.q)}</a><a href="${rel}faq/${r.slug}/" style="font-size:12.5px;color:var(--brand);white-space:nowrap">详情 →</a></div><div class="a" style="-webkit-line-clamp:unset;display:block;margin-top:8px">${esc(r.a)}</div></div>`).join("\n")}</div>
    </section>

    <section class="sec-block">
      <div class="hero-links">
        ${sc ? `<a class="pill-link hot" href="${rel}bainian/${sc.slug}/">「${esc(sc.shortName)}」全部话术 →</a>` : ""}
        <a class="pill-link" href="${rel}index.html#sec-customizer">定制专属话术</a>
        <a class="pill-link" href="${rel}xing/">做姓氏头像</a>
        <a class="pill-link" href="${rel}hongbao/">蹲红包封面</a>
      </div>
    </section>
  </main>` + footer(2) + scriptsBlock(2, ["bainian"]) + `\n</body>\n</html>\n`;

  writePage(urlPath, html);
});

{
  const rel = relFor(1);
  const c = makeCrumbs([{ name: "问答库" }], 1, "faq/");
  const groups = {};
  faqs.forEach((f) => { const k = f.sceneId || "other"; (groups[k] = groups[k] || []).push(f); });
  const groupHtml = Object.entries(groups).map(([gid, list]) => {
    const sc = sceneById[gid];
    return `<section class="sec-block">
      ${secHead(sc ? sc.name : "综合问题", "", sc ? `${rel}bainian/${sc.slug}/` : "", "对应话术场景 →")}
      <div class="faq-list">${faqCardsHtml(list, 1)}</div>
    </section>`;
  }).join("\n");

  const html = makeHead({
    title: `2027拜年高频问答目录（${faqs.length}问）｜领导回复、HR拜年、羊年成语与日期`,
    desc: `汇总 ${faqs.length} 个春节拜年最高频搜索问题，每问附可直接复制的答案。`,
    depth: 1, canonicalPath: "faq/", extraJsonLd: [c.ld],
  }) + topbar("faq", 1) + c.html + `<main class="wrap">
    <div class="page-head"><div class="eyebrow">高频问答 · ${faqs.length} 问</div><h1>春节拜年最常搜的问题</h1><p class="lede">每一问先给结论，再给可直接复制的回复。</p></div>
    ${groupHtml}
  </main>` + footer(1) + scriptsBlock(1, ["bainian"]) + `\n</body>\n</html>\n`;
  writePage("faq/index.html", html);
}

// 6. Home page — D layout + spring dock segmented switcher (ui.88lin.eu.org physics)
{
  const bossReply = sceneById["boss-reply"] || scenes[0];
  const totalWishes = scenes.reduce((a, s) => a + s.items.length, 0);
  const hbItems = Array.isArray(C.items) ? C.items : [];
  const findFaq = (kw) => faqs.find((f) => f.q.includes(kw) || f.a.includes(kw));
  const f4zi = findFaq("只发四字") || findFaq("四个字");

  const ICONS = {
    wish: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12.5a7.5 7.5 0 0 1-7.5 7.5c-1.4 0-2.7-.4-3.8-1L4 20l1.1-4.4A7.5 7.5 0 1 1 20 12.5z"/></svg>',
    cust: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.8L19 9.7l-4.6 2.1L12 16.5l-2.4-4.7L5 9.7l5.1-1.9L12 3z"/></svg>',
    mark: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>',
    hb: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M5 7c4.5 3.5 9.5 3.5 14 0"/><circle cx="12" cy="10" r="1.8"/></svg>',
    qa: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.8 9.2a2.3 2.3 0 1 1 3.4 2c-.8.4-1.2 1-1.2 1.8"/><path d="M12 16.8h.01"/></svg>',
  };
  const tabs = [
    { view: "wish", full: "话术速查", mini: "话术", icon: ICONS.wish, act: true },
    { view: "cust", full: "专属定制", mini: "定制", icon: ICONS.cust },
    { view: "mark", full: "姓氏头像", mini: "头像", icon: ICONS.mark },
    { view: "hb", full: "红包封面", mini: "封面", icon: ICONS.hb },
    { view: "qa", full: "问答避坑", mini: "问答", icon: ICONS.qa },
  ];
  const dockHtml = `<div class="master-seg" id="master-seg" role="tablist" aria-label="工具切换"><div class="seg-track"><div class="seg-hover-pill" aria-hidden="true"></div><div class="seg-active-pill" aria-hidden="true"></div>${tabs.map((t) => `<button type="button"${t.act ? ' class="active" aria-selected="true"' : ""} data-view="${t.view}">${t.icon}<span class="lb-full">${t.full}</span><span class="lb-mini">${t.mini}</span></button>`).join("")}</div></div>`;

  const SHORT_LABELS = { "boss": "拜领导", "boss-reply": "回领导", "hr-network": "HR/人脉", "mentor": "师长前辈", "bigboss": "大老板", "clients": "客户合作", "parents": "父母祖辈", "inlaws": "姻亲长辈", "friends": "朋友同辈", "introvert": "发群短句", "kickoff": "开工拜年", "lantern": "元宵" };
  const idxHtml = scenes.map((s, i) => `<button type="button" class="idx-btn${i === 0 ? " active" : ""}" data-idx-sc="${i}"><span class="num">${pad2(i + 1)}</span><span class="nm">${SHORT_LABELS[s.id] || esc(s.shortName)}</span></button>`).join("");

  const TINT_POOL = ["rose", "blue", "teal", "lav"];
  const initBatch = bossReply ? bossReply.items.slice(0, 4).map((it, i) => {
    const t = TINT_POOL[i % TINT_POOL.length];
    return `<article class="qcard wish-card" data-t="${t}" data-short="${esc(it.short)}" data-long="${esc(it.long)}" data-tag="${esc(it.tag)}">
      <div class="qc-top"><span class="qc-tag">${esc(it.tag)}</span><span class="qc-no">${pad2(i + 1)}</span></div>
      <p class="qc-text wish-text">${esc(it.short)}</p>
      <div class="qc-foot"><span class="qc-tip">${esc(it.tip || "复制后去微信粘贴")}</span><div class="qc-btns"><button type="button" class="btn btn-white btn-sm" data-act="card">做福卡</button><button type="button" class="btn btn-blue btn-sm" data-act="copy">复制</button></div></div>
    </article>`;
  }).join("\n") : "";

  // Initial QA static HTML
  const f0 = faqs[0];
  const qaListInit = faqs.map((f, i) => `<button type="button" class="qa-q${i === 0 ? " active" : ""}" data-qi="${i}">${esc(f.q)}</button>`).join("");
  const f0Picks = f0 ? (f0.items && f0.items.length ? f0.items.slice(0, 3) : (sceneById[f0.sceneId] ? sceneById[f0.sceneId].items.slice(0, 3) : [])) : [];
  const qaPicksInit = f0Picks.map((it) => `<div class="qa-pick"><p>${esc(it.short)}</p><button type="button" class="btn btn-blue btn-sm" data-act="copy-raw" data-text="${esc(it.short)}">复制</button></div>`).join("");

  const featuredYang = surnames.find((x) => x.ch === "杨") || surnames[0];
  const webSiteLd = {
    "@context": "https://schema.org", "@type": "WebSite", name: BRAND, url: `${BASE_URL}/`,
    inLanguage: "zh-CN", description: "2027 羊年春节话术定制、姓氏谐音字标生成与红包封面蹲点日历。",
    publisher: { "@type": "Person", name: AUTHOR_NAME, url: AUTHOR_URL },
  };

  const html = makeHead({
    title: "2027拜年祝福语｜收到领导拜年怎么回·姓氏谐音头像·红包封面蹲点日历",
    desc: "新年体面局：2027 羊年拜年话术定制与话术库（收到领导拜年怎么回、给 HR/内推人拜年、长辈客户话术）+ 姓氏谐音头像与壁纸生成（无 AI 水印）+ 微信红包封面开抢倒计时。",
    depth: 0, canonicalPath: "",
    keywords: "收到领导拜年怎么回,拜年祝福语,2027羊年,姓氏谐音梗,姓氏头像,红包封面免费领取,给HR拜年",
    extraJsonLd: [jsonLd(webSiteLd)],
  }) + topbar("home", 0) + `<main class="wrap">
    <div class="hero-line">
      <div>
        <h1 class="hero-title">拜年这件事，<em>说得体面一点</em>。</h1>
        <p class="hero-desc">不谄媚的领导回话、不刻意的 HR 问候、不撞款的姓氏头像——打开就能用。</p>
      </div>
      ${dockHtml}
    </div>

    <div class="stage">
      <section class="view active" data-view-id="wish">
        <div class="wish-layout">
          <aside class="scene-index">
            <div class="scene-index-head">选择对象与场景</div>
            <div id="scene-index-list">${idxHtml}</div>
          </aside>
          <div class="wish-pane">
            <div class="wp-head">
              <div><div class="wp-title" id="w-title">${esc(bossReply ? bossReply.name : "拜年话术")}</div><div class="wp-principle" id="w-principle">${esc(bossReply && bossReply.principle[0] || "")}</div></div>
              <div class="wp-actions"><span class="wp-count" id="w-count">共 ${bossReply ? bossReply.items.length : 0} 条 · 每次 4 条</span><button type="button" class="btn btn-white btn-sm" id="btn-batch">换一组 ↻ (1/4)</button></div>
            </div>
            <div class="wp-tools">
              <input id="w-q" class="search-pill" type="search" placeholder="搜关键词：如 四字 / 凌晨 / 内推…">
              <input id="w-name" class="name-pill" type="text" placeholder="称呼(如 王总)">
              <div class="seg-pill" id="w-mode"><button type="button" class="active" data-m="short">短句</button><button type="button" data-m="long">长句</button></div>
            </div>
            <div class="quote-grid" id="quote-grid">${initBatch}</div>
          </div>
        </div>
      </section>

      <section class="view" data-view-id="cust">
        <div class="pad-body">
          <div class="wp-head" style="margin-bottom:14px"><div><div class="wp-title">按你的情况定制话术</div><div class="wp-principle">选关系与语气、填称呼，右侧实时给出 3 种说法；复制后再改两三个字最像本人。</div></div></div>
          ${customizerHtml()}
        </div>
      </section>

      <section class="view" data-view-id="mark">
        <div class="pad-body">
          ${featuredYang ? surnameStudioHtml(featuredYang, 0) : ""}
        </div>
      </section>

      <section class="view" data-view-id="hb">
        <div class="pad-body">
          <div class="hb-banner" style="margin-bottom:12px">
            <div><div class="gb-tag" id="next-grab-when">正在计算最近开抢场次…</div><div class="gb-count" id="next-grab-cd" style="font-size:28px">--:--:--</div></div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <button type="button" class="btn btn-white btn-sm" id="hb-batch-home">换一批</button>
              <a class="btn btn-blue btn-sm" href="hongbao/">完整蹲点日历与攻略 →</a>
            </div>
          </div>
          <div class="chip-row" data-hb-filter-bar style="margin:8px 0 12px">
            <button type="button" class="chip active" data-f="now">进行中精选</button>
            <button type="button" class="chip" data-f="A">官方直链</button>
            <button type="button" class="chip" data-f="B">小程序</button>
            <button type="button" class="chip" data-f="all">全部场次</button>
          </div>
          <div class="hb-grid" id="hb-grid-home"></div>
          <p style="font-size:12px;color:var(--muted);margin:10px 0 0">按品牌去重每次展示 4 场（全部 ${hbItems.length} 场已静态放在完整日历页）· 封面请在手机微信内领取</p>
        </div>
      </section>

      <section class="view" data-view-id="qa">
        <div class="qa-layout">
          <div class="qa-list" id="qa-list">${qaListInit}</div>
          <div class="qa-reader">
            <h3 id="qa-title">${f0 ? esc(f0.q) : "高频问答"}</h3>
            <div class="qa-a-box" id="qa-a">${f0 ? esc(f0.a) : ""}</div>
            <div class="lab" style="margin-bottom:8px">相关文案直接复制（完整 50 问见<a href="faq/" style="color:var(--brand)">问答目录</a>）：</div>
            <div class="qa-picks" id="qa-picks">${qaPicksInit}</div>
          </div>
        </div>
      </section>
    </div>

    ${f4zi || bossReply ? `<div class="note-box" style="margin-top:14px;font-size:12.5px">热门直达：${bossReply ? `<a href="bainian/${bossReply.slug}/" style="color:var(--brand);font-weight:600">${esc(bossReply.shortName)}专页</a>` : ""} · ${f4zi ? `<a href="faq/${f4zi.slug}/" style="color:var(--brand);font-weight:600">领导只发四字怎么回</a>` : ""} · <a href="xing/" style="color:var(--brand);font-weight:600">101 个姓氏头像专页</a> · <a href="hongbao/" style="color:var(--brand);font-weight:600">红包封面今日场次</a></div>` : ""}
  </main>` + footer(0) + scriptsBlock(0, ["customizer", "xing", "home-app"], { wishes: true, covers: true, plus: true, assemble: true }) + `\n</body>\n</html>\n`;

  writePage("index.html", html);
}

function copyDir(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name), d = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}
copyDir(path.join(SRC, "css"), path.join(DIST, "assets", "css"));
copyDir(path.join(SRC, "js"), path.join(DIST, "assets", "js"));
copyDir(path.join(SRC, "data"), path.join(DIST, "assets", "data"));
copyDir(path.join(ROOT, "assets", "fonts"), path.join(DIST, "assets", "fonts"));
copyDir(path.join(ROOT, "assets", "previews"), path.join(DIST, "assets", "previews"));

fs.writeFileSync(path.join(DIST, ".nojekyll"), "", "utf8");
fs.writeFileSync(path.join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE_URL}/sitemap.xml\n`, "utf8");

const allUrls = ["", "bainian/", ...sceneUrls, "xing/", ...surnameUrls, "hongbao/", "faq/", ...faqUrls];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls.map((u) => {
  const prio = u === "" ? "1.0" : (u === "bainian/" || u === "xing/" || u === "hongbao/" ? "0.9" : "0.8");
  return `  <url><loc>${BASE_URL}/${u}</loc><lastmod>${UPDATED}</lastmod><changefreq>daily</changefreq><priority>${prio}</priority></url>`;
}).join("\n")}\n</urlset>\n`;
fs.writeFileSync(path.join(DIST, "sitemap.xml"), sitemap, "utf8");

const notFoundScript = `<script>(function(){var p=location.pathname;var markers=["/bainian/","/xing/","/hongbao/","/faq/"];var root=null;for(var i=0;i<markers.length;i++){var idx=p.indexOf(markers[i]);if(idx!==-1){root=p.slice(0,idx+1);break;}}if(!root){root=p.slice(0,p.lastIndexOf("/")+1);}var links=[["index.html","回首页"],["bainian/","拜年话术"],["xing/","姓氏头像"],["hongbao/","红包封面日历"],["faq/","高频问答"]];var html='<div style="display:flex;gap:16px;flex-wrap:wrap;justify-content:center">';for(var j=0;j<links.length;j++){html+='<a style="color:#1D4ED8;font-weight:600" href="'+root+links[j][0]+'">'+links[j][1]+'</a>';}html+='</div>';document.write(html);})();</script>`;
fs.writeFileSync(path.join(DIST, "404.html"), `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>页面走丢了 - ${BRAND}</title><style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#FAFBFF;color:#161C33;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;text-align:center;padding:24px}h1{font-size:26px;margin:0 0 10px}p{color:#68738F;margin:0 0 20px}a{text-decoration:none}</style></head><body><h1>这个页面不存在或已搬走</h1><p>春节话术、姓氏头像和红包封面日历都在下面：</p>${notFoundScript}</body></html>`, "utf8");

console.log(`Built ${allUrls.length} URLs into ${DIST} (purpose-built tool layout, pastel glaze materials only)`);
