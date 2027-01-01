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
  return {
    short: String(it.short || it.long || "").trim(),
    long: String(it.long || it.short || "").trim(),
    tag: String(it.tag || "通用").trim(),
    tip: String(it.tip || it.note || "").trim(),
  };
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

function faqKind(q) {
  if (/四字|成语|谐音梗/.test(q) && !/领导|HR|客户|长辈|怎么回/.test(q)) return "idiom";
  if (/水印|AI|标识|合规/.test(q)) return "ai";
  if (/放假|几月几|哪天|初几|除夕.*几|春节.*几|时间|什么时候发|几点/.test(q) && !/怎么回/.test(q)) return "time";
  return "wish";
}

const FAQ_TOPIC_WORDS = ["只发四字", "四字", "凌晨", "清晨", "一大段", "顺带提工作", "语音", "群", "前同事", "前领导", "内推", "面试官", "Offer", "导师", "大老板", "客户", "丈母娘", "公婆", "妈妈", "爸爸", "爸妈", "亲戚", "社恐", "开工", "元宵", "卡点", "敷衍", "加班", "幽默", "阴阳", "表白", "相亲", "领导"];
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
    if (scPoolMatch(f, it)) score += 6;
    if ((f.items || []).some((x) => x.short === it.short)) score += 3;
    return { it, score };
  }).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.it);
}
function scPoolMatch(f, it) {
  return it._sc === f.sceneId;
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
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect x='2' y='2' width='60' height='60' rx='16' fill='%23ffffff' stroke='%23CFE1FF' stroke-width='3'/%3E%3Crect x='10' y='34' width='44' height='14' rx='7' fill='%23F6CA45'/%3E%3Ctext x='32' y='39' font-size='28' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='%231D4ED8'%3E%E5%90%89%3C/text%3E%3C/svg%3E">
<link rel="preload" href="${rel}assets/fonts/SmileySans.woff2" as="font" type="font/woff2" crossorigin>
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
    { href: `${rel}bainian/`, label: "拜年回话", key: "bainian" },
    { href: `${rel}xing/`, label: "姓氏字标", key: "xing" },
    { href: `${rel}hongbao/`, label: "红包封面日历", key: "hongbao" },
    { href: `${rel}faq/`, label: "高频问答", key: "faq" },
  ];
  const custHref = depth === 0 && active === "home" ? "#customizer" : `${rel}index.html#customizer`;
  return `<div id="read-bar" class="read-bar"></div>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="${rel}index.html">新年体面局<span class="brand-sub">@88LIN</span></a>
    <nav class="nav" aria-label="主导航">
      ${items.map((it) => `<a href="${it.href}"${it.key === active ? ' class="active" aria-current="page"' : ""}>${it.label}</a>`).join("\n      ")}
      <a class="nav-cta" href="${custHref}">定制拜年话 →</a>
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
    <div class="footer-links" style="margin-bottom:12px">
      <a href="${rel}bainian/">拜年话术库</a>
      <a href="${rel}xing/">姓氏字标工坊</a>
      <a href="${rel}hongbao/">红包封面蹲点日历</a>
      <a href="${rel}faq/">高频问答目录</a>
      ${scenes.slice(0, 3).map((s) => `<a href="${rel}bainian/${s.slug}/">${esc(s.shortName)}</a>`).join("\n      ")}
    </div>
    <div class="footer-inner">
      <div>
        ${BRAND} · 分寸刚好的拜年话与姓氏字标 · 更新于 ${UPDATED}<br>
        标题字体为 Smiley Display（基于开源得意黑 Smiley Sans 按本站字符子集化，SIL Open Font License 1.1），正文使用系统字体。字标与福卡为纯模板排版生成，非 AI 生图、无 AI 水印。红包封面活动规则与库存以各品牌官方实时公示为准。
      </div>
      <div>出品：${AUTHOR_NAME} · <a href="${AUTHOR_URL}" target="_blank" rel="noopener">dev.88lin.eu.org</a></div>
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

function chapBlock(no, label, titleHtml, sub, tint) {
  return `<div class="chap" data-t="${tint || "blue"}">
      <div class="chap__no">${no}</div>
      <div class="chap__label"><span>${esc(label)}</span></div>
      <h2 class="chap__title">${titleHtml}</h2>
      ${sub ? `<p class="chap__sub">${sub}</p>` : ""}
    </div>`;
}

function customBar(scopeSelector, salutation = true, sign = false) {
  return `<div class="custom-bar" data-scope="${esc(scopeSelector)}">
  <div class="seg" role="group" aria-label="切换文案长度">
    <button type="button" data-mode="short" class="active">短句版</button>
    <button type="button" data-mode="long">长句版</button>
  </div>
  ${salutation ? `<label>称呼<input type="text" class="text-input" data-role="salutation" placeholder="如：王总 / 李姐" maxlength="12" autocomplete="off"></label>` : ""}
  ${sign ? `<label>落款<input type="text" class="text-input" data-role="sign" placeholder="做福卡用（可空）" maxlength="10" autocomplete="off"></label>` : ""}
  <span class="cust-note">填入称呼自动加到每条开头</span>
</div>`;
}

function wishCardHtml(it, idx, scId, scName, tints) {
  const arr = tints && tints.length ? tints : TINTS;
  return `<article class="wish-card" data-t="${arr[idx % arr.length]}" data-short="${esc(it.short)}" data-long="${esc(it.long)}" data-tag="${esc(it.tag)}" data-scene="${esc(scId)}" data-scene-name="${esc(scName)}">
  <div class="wish-top"><span class="wish-tag">${esc(it.tag)}</span><span class="wish-idx">#${pad2(idx + 1)}</span></div>
  <p class="wish-text">${esc(it.short)}</p>
  ${it.tip ? `<div class="wish-tip">${esc(it.tip)}</div>` : ""}
  <div class="wish-actions">
    <button type="button" class="tlink" data-act="copy">复制文案 ↗</button>
    <button type="button" class="tlink dim" data-act="card">做成福卡</button>
  </div>
</article>`;
}

function faqCardsHtml(list, depth, showAnswer = true) {
  const rel = relFor(depth);
  return list.map((f) => `<a class="faq-item" href="${rel}faq/${f.slug}/">
    <div class="q"><span>${esc(f.q)}</span><span>答案 →</span></div>
    ${showAnswer ? `<div class="a">${esc(f.a)}</div>` : ""}
  </a>`).join("\n");
}

function pitfallsHtml(sceneId, limit) {
  const group = (PLUS.pitfalls || []).find((p) => p.sceneId === sceneId);
  if (!group || !group.items || !group.items.length) return "";
  const items = limit ? group.items.slice(0, limit) : group.items;
  return `<div class="vs-list">${items.map((it) => `<div class="card vs-card">
    <div class="vs-row vs-bad">
      <span class="vs-badge">踩雷写法 · 别这么发</span>
      <p class="vs-text">${esc(it.bad)}</p>
      <p class="vs-why">${esc(it.badWhy)}</p>
    </div>
    <div class="vs-row vs-good">
      <span class="vs-badge">体面改写 · 直接抄这句</span>
      <p class="vs-text">${esc(it.good)}</p>
      <p class="vs-why">${esc(it.goodWhy)}</p>
    </div>
  </div>`).join("")}</div>`;
}

function timingHtml() {
  const list = PLUS.sendTiming || [];
  return `<div class="time-grid">${list.map((t, i) => `<div class="card time-card" data-t="${TINTS[i % TINTS.length]}">
    <span class="state">${esc(t.label)}</span>
    <div class="t-time">${esc(t.timeRange)}</div>
    <h3>${esc(t.bestFor)}</h3>
    <p>${esc(t.advice)}</p>
    <div class="t-avoid"><strong>大忌：</strong>${esc(t.avoid)}</div>
  </div>`).join("")}</div>`;
}

function customizerHtml() {
  const cust = PLUS.customizer;
  if (!cust) return "";
  const chipRow = (items, attr, defId) => items.map((it) => `<button type="button" class="chip${it.id === defId ? " active" : ""}" data-${attr}="${esc(it.id)}"${it.hint ? ` title="${esc(it.hint)}"` : ""}>${esc(it.name)}</button>`).join("\n");
  const defaults = { rel: "boss", sit: "reply4", tone: "steady", name: "", fact: "" };
  const initCards = [0, 1, 2].map((v) => {
    const txt = assembleCustom(cust, { ...defaults, variant: v }, 0);
    const tints = ["blue", "lav", "teal"], labels = ["A", "B", "C"];
    return `<article class="wish-card" data-t="${tints[v]}" data-short="${esc(txt)}" data-long="${esc(txt)}" data-tag="定制">
  <div class="wish-top"><span class="wish-tag">定制版本 ${labels[v]}</span><span class="wish-idx">0${v + 1}</span></div>
  <p class="wish-text">${esc(txt)}</p>
  <div class="wish-tip">可在上方填称呼 · 填一件今年的小事会更走心 · 约 ${txt.length} 字</div>
  <div class="wish-actions">
    <button type="button" class="tlink" data-act="copy">复制文案 ↗</button>
    <button type="button" class="tlink dim" data-act="card">做成福卡</button>
  </div>
</article>`;
  }).join("\n");

  return `<div id="customizer">
    <div class="cust-panel">
      <div class="cust-row">
        <div class="cust-label"><span>① 对方是谁</span><small>${esc((cust.rels.find((r) => r.id === "boss") || {}).hint || "选关系定分寸")}</small></div>
        <div class="chip-row" style="margin:0">${chipRow(cust.rels || [], "rel", "boss")}</div>
      </div>
      <div class="cust-row">
        <div class="cust-label"><span>② 是什么情形</span><small>谁先发的、隔了多久，决定怎么接</small></div>
        <div class="chip-row" style="margin:0">${chipRow(cust.situations || [], "sit", "reply4")}</div>
      </div>
      <div class="cust-row">
        <div class="cust-label"><span>③ 想要什么语气</span><small>轻松幽默也不会让你越界</small></div>
        <div class="chip-row" style="margin:0">${chipRow(cust.tones || [], "tone", "steady")}</div>
      </div>
      <div class="cust-inputs">
        <input id="cust-name" class="text-input" type="text" placeholder="对方称呼（选填）：如 王总 / 李老师" maxlength="12" autocomplete="off">
        <input id="cust-fact" class="text-input" type="text" placeholder="今年他帮过你的一件小事（选填）：如 帮我改了三版方案" maxlength="30" autocomplete="off">
      </div>
      <div class="cust-actions">
        <button type="button" class="btn btn-blue" id="cust-shuffle">换一组说法 ↻</button>
        <span class="cust-note">下方 3 张卡实时更新 · 建议复制后再改两三个字，变成你自己的话</span>
      </div>
    </div>
    <div class="wish-list" id="cust-results" style="margin-top:18px">${initCards}</div>
  </div>`;
}

// Hongbao card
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

function renderHbCard(it, idx, depth) {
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

  // Build candidate actions: first one is primary blue button, rest are text links
  const acts = [];
  if (showUrl) {
    acts.push({ primary: `<a class="btn btn-blue btn-sm" href="${esc(showUrl)}" target="_blank" rel="noopener">官方直领 ↗</a>` });
    acts.push({ link: `<button type="button" class="tlink" data-hb-copy="${esc(showUrl)}" data-hb-msg="链接已复制！粘贴到微信聊天里发送后点开才能领">复制直领链接</button>` });
  }
  if (miniShort && miniShort.startsWith("#小程序://")) {
    acts.push({ primary: `<button type="button" class="btn btn-blue btn-sm" data-hb-copy="${esc(miniShort)}" data-hb-msg="小程序短链已复制！粘贴到微信聊天框发送，点蓝色链接打开">复制小程序短链</button>` });
  }
  if (miniName) {
    acts.push({ primary: `<button type="button" class="btn btn-blue btn-sm" data-hb-copy="${esc(miniName)}" data-hb-msg="小程序全名已复制！去微信顶部搜索框粘贴搜索">复制小程序名</button>` });
  }
  if (kind === "C" || offKeyword) {
    if (offKeyword) acts.push({ primary: `<button type="button" class="btn btn-blue btn-sm" data-hb-copy="${esc(offKeyword)}" data-hb-msg="关键词已复制！去公众号对话框粘贴发送">复制关键词：${esc(offKeyword)}</button>` });
  }
  if (mpUrl) {
    acts.push({ link: `<a class="tlink" href="${esc(mpUrl)}" target="_blank" rel="noopener">官方推文 ↗</a>` });
    acts.push({ link: `<button type="button" class="tlink dim" data-hb-copy="${esc(mpUrl)}" data-hb-msg="推文链接已复制！粘贴到微信聊天框发送后点开，在推文内领取">复制推文链接</button>` });
  }

  const primaries = acts.filter((a) => a.primary);
  const links = acts.filter((a) => a.link);
  const finalHtml = (primaries.length ? primaries[0].primary : "") + links.map((l) => l.link).join("\n    ") +
    (primaries.length > 1 ? primaries.slice(1).map((p) => `<div>${p.primary.replace("btn btn-blue btn-sm", "tlink")}</div>`).join("") : "") +
    `<button type="button" class="btn btn-white btn-sm" data-remind="1">开抢提醒</button>`;

  const secretHtml = it.secretA
    ? `<div class="secret-box"><div>密令答案：<code>${esc(it.secretA)}</code></div><button type="button" class="btn btn-white btn-sm" data-hb-copy="${esc(it.secretA)}" data-hb-msg="密令已复制">复制</button></div>`
    : (it.secretQ && kind !== "A" ? `<div class="secret-box"><div>${esc(it.secretQ)}<div style="font-size:12px;color:var(--ink-faint)">密令每天更换，本站只写核实过的答案，不填过期口令</div></div></div>` : "");

  return `<article class="card hb-card" data-t="${tint}" data-id="${esc(it.id || "hb-" + idx)}" data-kind="${esc(kind)}" data-daily="${esc(daily)}" data-start="${esc(sIso)}" data-end="${esc(eIso)}" data-upcoming="${it.upcoming ? "1" : "0"}">
  <div class="hb-head">
    <div class="hb-brand-row">
      <div class="hb-seal">${esc(brand.charAt(0))}</div>
      <div>
        <div class="hb-title">${esc(it.title || brand)}</div>
        <div class="hb-sub">${esc(it.series || "品牌红包封面")} · ${it.needVip ? "需会员 · " : ""}${esc(KIND_LABEL[kind] || "活动领取")}</div>
      </div>
    </div>
    <span class="kind-tag">${esc(KIND_LABEL[kind] || "活动")}</span>
  </div>
  <div class="hb-time-box">
    <div><div style="font-size:12.5px;color:var(--ink-light)">${esc(it.startText || "以官方公示为准")}</div><span data-cd-label style="font-size:11.5px;color:var(--ink-faint)">实时状态</span></div>
    <div class="hb-cd" data-cd>--:--:--</div>
  </div>
  <div class="hb-meta">
    ${it.quota ? `<span><b>数量：</b>${esc(it.quota)}</span>` : ""}
    ${it.limitRule ? `<span><b>限制：</b>${esc(it.limitRule)}</span>` : ""}
  </div>
  ${secretHtml}
  ${kind === "A" && !showUrl && mpUrl ? `<div class="hb-tips" style="color:var(--tint-ink)">推文内含封面领取组件/二维码，需在<strong>手机微信里打开推文</strong>才能点领（电脑浏览器可能看不到按钮）。</div>` : ""}
  ${steps.length ? `<ol class="hb-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
  ${it.tips ? `<div class="hb-tips">提示：${esc(it.tips)}</div>` : ""}
  <div class="hb-actions">${finalHtml}</div>
</article>`;
}

// Surname studio HTML
const STUDIO_TEMPLATES = [
  { id: "round", name: "红金团花", desc: "红底金环，拜年最喜庆" },
  { id: "glaze-blue", name: "淡蓝釉面", desc: "瘦高现代字，清爽不撞款" },
  { id: "glaze-rose", name: "珊瑚柔粉", desc: "柔粉配明黄，温柔年味" },
  { id: "seal", name: "朱印四字", desc: "朱砂印章，白文朱文可切" },
  { id: "initial", name: "姓氏入印", desc: "左印姓氏，右书吉语" },
  { id: "classic", name: "墨韵横书", desc: "大字横排，书卷气" },
];

function surnameStudioHtml(s, depth) {
  const rel = relFor(depth);
  const ws = s.words.length ? s.words : ["平安喜乐", "万事顺遂", "三羊开泰"];
  const defaultWord = ws[0];
  const tplBtns = STUDIO_TEMPLATES.map((t) => `<button type="button" class="tpl-btn${t.id === "round" ? " active" : ""}" data-tpl="${t.id}">${t.name}<span>${t.desc}</span></button>`).join("\n");

  return `<div class="xing-studio" id="xing-studio" data-default-surname="${esc(s.ch)}" data-default-word="${esc(defaultWord)}">
    <div class="panel preview-box">
      <img id="sx-preview" class="art-preview" src="${rel}${s.previewRel}" alt="${esc(s.ch)}姓羊年姓氏头像：${esc(defaultWord)}字标" width="720" height="720">
      <div class="preview-actions">
        <a id="sx-download" class="btn btn-blue" download="${esc(s.ch)}-${esc(defaultWord)}.png" href="#">下载 PNG 高清原图</a>
        <button type="button" class="btn btn-white" id="sx-view">大图长按保存</button>
      </div>
      <div class="preview-actions" style="gap:8px 18px">
        <button type="button" class="tlink" id="sx-grid4">六款合集拼图 ↗</button>
        <button type="button" class="tlink dim" id="sx-copy-caption">复制朋友圈文案</button>
        <button type="button" class="tlink dim" id="sx-share-link">复制专属链接</button>
      </div>
      <p class="preview-hint">微信内保存：点「大图长按保存」→ 长按图片存相册。头像选 1:1，锁屏壁纸选 9:16（1080×1920 高清）。</p>
    </div>

    <div class="panel" style="padding:22px 24px">
      <div class="field-label" style="margin-top:0">你的姓氏（单字，可直接改）</div>
      <input id="sx-surname" class="text-input" type="text" maxlength="1" value="${esc(s.ch)}" autocomplete="off" style="font-size:18px;font-weight:600;width:120px">

      <div class="field-label">尺寸用途</div>
      <div class="chip-row" id="sx-ratio" style="margin:0">
        <button type="button" class="chip active" data-ratio="1:1">1:1 微信头像</button>
        <button type="button" class="chip" data-ratio="9:16">9:16 手机壁纸</button>
      </div>

      <div class="field-label">谐音吉语与羊年祝福词</div>
      <div id="sx-words" class="word-options"></div>

      <div class="field-label">自定义词（输入 2–8 个字直接生效）</div>
      <input id="sx-custom-word" class="text-input" style="width:100%;font-size:15px" type="text" maxlength="8" placeholder="例如：杨帆起航 / 平安喜乐" autocomplete="off">

      <div class="field-label">版式风格（6 款）</div>
      <div class="tpl-grid">${tplBtns}</div>

      <div id="sx-sealmode-row" style="display:none;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button type="button" class="btn btn-white btn-sm btn-primary" data-smode="white">白文印（红底白字）</button>
        <button type="button" class="btn btn-white btn-sm" data-smode="red">朱文印（白底红字）</button>
      </div>

      <div class="switch-row"><label><input type="checkbox" id="sx-trad"> 传统印章读序（右上起读，用于印章款）</label></div>
      <div class="field-label">底部小字（留空用默认）</div>
      <input id="sx-sub" class="text-input" style="width:100%;font-size:15px" type="text" maxlength="14" placeholder="留空自动排「丁未」等字样" autocomplete="off">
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
  const desc = `${sc.audience || sc.name}：精选 ${sc.items.length} 条不谄媚、不尴尬的${sc.shortName}话术，附踩雷改写对照，支持填称呼一键复制与无水印福卡。${sc.principle[0] || ""}`.slice(0, 155);
  const c = makeCrumbs([{ name: "拜年回话", href: `${rel}bainian/` }, { name: sc.name }], 2, canonicalPath);

  const relatedFaqs = faqs.filter((f) => f.sceneId === sc.id).slice(0, 4);
  const fallbackFaqs = relatedFaqs.length >= 3 ? relatedFaqs : relatedFaqs.concat(faqs.filter((f) => !relatedFaqs.includes(f)).slice(0, 4 - relatedFaqs.length));

  const tags = Array.from(new Set(sc.items.map((it) => it.tag).filter(Boolean)));
  const tints = tintsForScene(sc.id);
  const hasPitfalls = (PLUS.pitfalls || []).some((p) => p.sceneId === sc.id && p.items && p.items.length);

  const html = makeHead({
    title, desc, depth: 2, canonicalPath,
    keywords: `${sc.name},${sc.shortName},2027拜年祝福语,羊年拜年话术`,
    extraJsonLd: [c.ld],
  }) + topbar("bainian", 2) + c.html + `<main class="wrap" data-wish-scope>
    <div class="page-head">
      <div class="eyebrow">2027 丁未羊年 · 分寸话术专页</div>
      <h1>${esc(sc.name)}</h1>
      <p class="lede">${esc(sc.audience || sc.name)} · 共 ${sc.items.length} 条精选文案，拒绝成语轰炸与谄媚腔</p>
      <div class="meta-line"><span>更新：${UPDATED}</span><span>适用：微信私聊 / 家族群 / 朋友圈</span><a href="${rel}index.html#customizer">想用定制器生成专属版 →</a></div>
    </div>

    ${sc.principle.length ? `<div class="principle-box" style="margin-top:18px"><h2>这样说，分寸刚好</h2><ul>${sc.principle.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}

    <div class="toolbar">
      <input id="wish-search" class="search-input" type="search" placeholder="搜本场景文案：如 四字 / 凌晨 / 前同事 / 开工…" aria-label="搜索文案">
      <button type="button" class="btn btn-white" id="btn-copy-visible">复制当前筛选</button>
    </div>
    <div class="chip-row">${`<button type="button" class="chip active" data-tag="all">全部 ${sc.items.length}</button>` + tags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    ${customBar("[data-wish-scope]", true, true)}
    <p style="font-size:13px;color:var(--ink-faint);margin:4px 0 14px">当前显示 <strong id="wish-count" style="color:var(--brand-deep)">${sc.items.length}</strong> 条 · 点「做成福卡」可把话排成带落款名章的贺卡</p>

    <div class="wish-list" data-scene-section="${esc(sc.slug)}">
      ${sc.items.map((it, i) => wishCardHtml(it, i, sc.id, sc.name, tints)).join("\n      ")}
    </div>
    <div class="empty-tip hidden" id="wish-empty">没有匹配到这条筛选条件的文案，试试清空搜索词或选「全部」。</div>

    ${hasPitfalls ? `<section class="section" id="pitfall">
      ${chapBlock("03", "踩雷 vs 改写 · 分寸红黑榜", `${esc(sc.shortName)}最容易踩的<span class="mark">3 个坑</span>`, "看懂左边为什么让人不舒服，你就明白右边好在哪里。", "rose")}
      ${pitfallsHtml(sc.id)}
    </section>` : ""}

    ${fallbackFaqs.length ? `<section class="section">
      <div class="sec-head"><div><h2>相关高频问答</h2><div class="sub">直接给结论的回答</div></div><a class="more-link" href="${rel}faq/">全部问答 →</a></div>
      <div class="faq-list">${faqCardsHtml(fallbackFaqs, 2)}</div>
    </section>` : ""}

    <section class="section">
      <div class="sec-head"><div><h2>其他场景</h2></div><a class="more-link" href="${rel}bainian/">全部 12 个场景 →</a></div>
      <div class="rel-grid">${scenes.filter((s) => s.slug !== sc.slug).slice(0, 8).map((s, i) => `<a class="card scene-card" data-t="${TINTS[i % TINTS.length]}" style="padding:16px 18px" href="${rel}bainian/${s.slug}/"><span class="sc-name" style="font-size:19px">${esc(s.shortName)}</span><span class="sc-count" style="margin-top:6px">${s.items.length} 条话术 ↗</span></a>`).join("")}</div>
    </section>
  </main>` + footer(2) + scriptsBlock(2, ["bainian"]) + `\n</body>\n</html>\n`;

  writePage(urlPath, html);
});

// 2. Bainian hub
{
  const rel = relFor(1);
  const totalCount = scenes.reduce((a, s) => a + s.items.length, 0);
  const c = makeCrumbs([{ name: "拜年回话" }], 1, "bainian/");
  const tagFreq = {};
  scenes.forEach((s) => s.items.forEach((it) => { tagFreq[it.tag] = (tagFreq[it.tag] || 0) + 1; }));
  const topTags = Object.entries(tagFreq).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([t]) => t);

  const navPills = scenes.map((s) => `<a class="pill-link" data-t="${SCENE_TINT[s.id] || "blue"}" href="#scene-${esc(s.id)}">${esc(s.shortName)}</a>`).join("");

  const sectionsHtml = scenes.map((sc) => `<section class="section" data-scene-section="${esc(sc.id)}" id="scene-${esc(sc.id)}" style="padding-top:36px">
      <div class="sec-head">
        <div><h2>${esc(sc.name)}</h2><div class="sub">${esc(sc.audience)} · <a href="${rel}bainian/${sc.slug}/" style="color:var(--brand-deep)">进入场景专页（含避坑红黑榜）→</a></div></div>
        <a class="more-link" href="${rel}bainian/${sc.slug}/">${sc.items.length} 条专页 →</a>
      </div>
      <div class="wish-list">${sc.items.map((it, i) => wishCardHtml(it, i, sc.id, sc.name, tintsForScene(sc.id))).join("")}</div>
    </section>`).join("\n");

  const html = makeHead({
    title: `2027拜年祝福语大全｜${totalCount}条体面话术：领导/HR/长辈/客户回复模板`,
    desc: `2027 丁未羊年拜年话术总库：收到领导拜年怎么回、给 HR 与内推人拜年怎么说、给长辈客户拜年不谄媚模板，共 ${totalCount} 条文案分类直出，支持称呼定制与福卡生成。`,
    depth: 1, canonicalPath: "bainian/",
    keywords: "拜年祝福语,收到领导拜年怎么回,给领导拜年,给HR拜年,2027羊年祝福语,高情商回复",
    extraJsonLd: [c.ld],
  }) + topbar("bainian", 1) + c.html + `<main class="wrap" data-wish-scope>
    <div class="page-head">
      <div class="eyebrow">拜年话术总库 · ${totalCount} 条精选</div>
      <h1>2027 拜年祝福语与回话指南</h1>
      <p class="lede">按对象和「谁先发的」分好 12 个场景。填称呼一键复制，或做成福卡；还附每个场景的踩雷改写对照。</p>
      <div class="meta-line"><span>更新：${UPDATED}</span><span>除夕 2027-02-05 · 正月初一 2027-02-06</span></div>
    </div>
    <div class="chip-row">${navPills}</div>
    <div class="toolbar">
      <input id="wish-search" class="search-input" type="search" placeholder="全库搜索：如「领导只发四字」「凌晨」「HR」「丈母娘」「开工」…">
      <button type="button" class="btn btn-white" id="btn-copy-visible">复制当前筛选</button>
    </div>
    <div class="chip-row"><button type="button" class="chip active" data-tag="all">全部标签</button>${topTags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    ${customBar("[data-wish-scope]", true, true)}
    <p style="font-size:13px;color:var(--ink-faint);margin:4px 0 8px">当前筛选出 <strong id="wish-count" style="color:var(--brand-deep)">${totalCount}</strong> / ${totalCount} 条</p>
    <div class="empty-tip hidden" id="wish-empty">没有匹配的文案，换个更短的关键词试试（如只搜「四字」）。</div>
    ${sectionsHtml}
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
  const desc = `${s.ch}姓专属羊年字标与吉祥话：${wordsStr}。6 款版式（含现代淡彩字标）与头像/壁纸尺寸切换，生成无 AI 水印高清原图。`;

  const c = makeCrumbs([{ name: "姓氏字标", href: `${rel}xing/` }, { name: `${s.ch}姓` }], 2, canonicalPath);

  const prev = surnames[(idx - 1 + surnames.length) % surnames.length];
  const next = surnames[(idx + 1) % surnames.length];
  const hotNeighbors = [prev, next].concat(surnames.filter((x) => ["王", "李", "张", "刘", "陈", "杨", "黄", "赵"].includes(x.ch) && x !== s)).slice(0, 10);

  const brandFaqA = hasPun
    ? `${s.ch}姓最自然的谐音词是「${puns.join("」「")}」，把姓氏直接嵌进吉祥寓意里，做头像既有专属感又不生硬。` + (plains.length ? `想要更清爽现代的观感，也可以选「${plains[0]}」，搭配淡彩釉面版式，辨识度一样很高。` : `给长辈发或正式场合用，也可以选「平安喜乐」「万事顺遂」。`) + `所有模板都是纯排版生成，可下载无 AI 水印高清原图。`
    : `${s.ch}姓硬凑四字谐音容易拗口甚至产生歧义（有的姓只是字形相近、读音并不同），所以我们不硬造谐音词，而是推荐「${s.words.join("」「")}」这类寓意稳的好词，搭配「姓氏入印」把「${s.ch}」单独刻成印章放在左侧，或者搭配淡彩釉面版式走干净现代路线，耐看也不撞款。`;

  const sampleScenes = scenes.filter((sc) => ["friends", "parents", "boss-reply"].includes(sc.id)).slice(0, 2);

  const wordCards = s.words.map((w, i) => `<div class="card scene-card" data-t="${TINTS[i % TINTS.length]}">
      <div class="sc-top"><span class="wcard__no">0${i + 1}</span><span class="state">${w.indexOf(s.ch) !== -1 ? (i === 0 ? "谐音首选" : "姓氏谐音") : "稳重吉语"}</span></div>
      <div class="sc-name">${esc(w)}</div>
      <div class="sc-desc">${w.indexOf(s.ch) !== -1 ? `「${w}」嵌进了「${s.ch}」的读音，做成头像既像一句好彩头，又一眼看得出是你的姓。` : `不把字硬塞进成语，而是选寓意最稳的四字词，读起来顺口不别扭。`}</div>
      <div class="card-acts"><a class="tlink" href="?word=${encodeURIComponent(w)}&xing=${encodeURIComponent(s.ch)}" data-word-jump="${esc(w)}">用这个词生成 →</a></div>
    </div>`).join("");

  const html = makeHead({
    title, desc, depth: 2, canonicalPath,
    keywords: `${s.ch}姓谐音梗,${s.ch}姓头像,${s.ch}姓谐音成语,羊年姓氏头像,2027姓氏头像`,
    extraJsonLd: [c.ld, jsonLd({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `${s.ch}姓在羊年用什么四字词做头像最顺？`, acceptedAnswer: { "@type": "Answer", text: brandFaqA } }] })],
  }) + topbar("xing", 2) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">姓氏字标 · ${esc(s.ch)} 氏</div>
      <h1>${esc(s.ch)}姓羊年字标与谐音吉语</h1>
      <p class="lede">为「${esc(s.ch)}」姓准备的专属字标：推荐吉语 ${esc(wordsStr)}。右侧换词换版式、切头像或手机壁纸，直接下载做图。</p>
      <div class="meta-line"><span>6 款版式</span><span>1:1 头像 / 9:16 壁纸</span><span>纯模板排版 · 无 AI 水印 · 字体可商用</span></div>
    </div>

    <div style="margin-top:20px">${surnameStudioHtml(s, 2)}</div>

    <section class="section">
      ${chapBlock("01", "选词建议", `${esc(s.ch)}姓怎么选词<span class="mark">更耐听</span>`, null, "blue")}
      <div class="answer-hero"><div class="ah-label">直接建议</div><p>${esc(brandFaqA)}</p></div>
      <div class="scene-grid">${wordCards}</div>
    </section>

    <section class="section">
      <div class="sec-head"><div><h2>换个姓氏试试</h2></div><a class="more-link" href="${rel}xing/">全部 ${surnames.length} 个姓氏 →</a></div>
      <div class="surname-cloud">${hotNeighbors.map((n) => `<a class="surname-cell" href="${rel}xing/${n.slug}/" title="${esc(n.ch)}姓">${esc(n.ch)}</a>`).join("")}</div>
    </section>

    ${sampleScenes.length ? `<section class="section">
      <div class="sec-head"><div><h2>换好新头像，顺手发一句不尬的拜年话</h2></div></div>
      <div class="wish-list">${sampleScenes.flatMap((sc) => sc.items.slice(0, 2).map((it, i) => wishCardHtml(it, i, sc.id, sc.name, tintsForScene(sc.id)))).join("")}</div>
    </section>` : ""}
  </main>` + footer(2) + scriptsBlock(2, ["xing"], { wishes: true }) + `\n</body>\n</html>\n`;

  writePage(urlPath, html);
});

{
  const rel = relFor(1);
  const featured = surnames.find((x) => x.ch === "杨") || surnames[0];
  const c = makeCrumbs([{ name: "姓氏字标" }], 1, "xing/");
  const showcase = [
    { id: "glaze-blue", label: "淡蓝釉面 · 现代清爽" },
    { id: "glaze-rose", label: "珊瑚柔粉 · 温柔年味" },
    { id: "round", label: "红金团花 · 拜年经典" },
    { id: "seal", label: "朱印四字 · 印章书卷" },
    { id: "initial", label: "姓氏入印 · 左印右书" },
    { id: "classic", label: "墨韵横书 · 极简大字" },
  ].map((t) => `<div class="card scene-card" data-t="${t.id === "glaze-blue" ? "blue" : (t.id === "glaze-rose" ? "rose" : "teal")}" style="padding:16px;text-align:center">
      <img src="${rel}assets/previews/samples/yang-${t.id}.jpg" alt="${t.label} 字标样例" style="width:100%;aspect-ratio:1;border-radius:14px;display:block" loading="lazy">
      <div style="font-size:13.5px;font-weight:600;margin-top:10px;color:var(--ink)">${t.label}</div>
    </div>`).join("");

  const html = makeHead({
    title: `2027羊年姓氏头像生成器｜姓氏谐音梗四字成语大全（${surnames.length}个姓氏）`,
    desc: `输入姓氏生成专属羊年姓氏头像与手机壁纸：覆盖 ${surnames.length} 个常见姓氏谐音梗与四字吉语，6 款模板（含现代淡彩字标），免费下载无 AI 水印高清 PNG。`,
    depth: 1, canonicalPath: "xing/",
    keywords: "姓氏头像,羊年姓氏头像,姓氏谐音梗,四字谐音成语,姓氏谐音网名,2027头像,手机壁纸",
    extraJsonLd: [c.ld],
  }) + topbar("xing", 1) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">姓氏谐音字标工坊</div>
      <h1>2027 姓氏头像与手机壁纸生成</h1>
      <p class="lede">选姓氏、挑词、换 6 款版式、切头像或壁纸尺寸。纯模板排版，汉字像印刷一样清晰，不带 AI 水印。</p>
      <div class="meta-line"><span>已收录 ${surnames.length} 个姓氏专页</span><span>支持自定义任何姓氏与 2–8 字词</span></div>
    </div>

    ${featured ? `<div style="margin-top:20px">${surnameStudioHtml(featured, 1)}</div>` : ""}

    <section class="section">
      <div class="sec-head"><div><h2>6 款版式效果预览</h2><div class="sub">以「杨 · 杨眉吐气」为例（点进各姓氏页可切换成你的姓）</div></div></div>
      <div class="scene-grid">${showcase}</div>
    </section>

    <section class="section">
      <div class="sec-head"><div><h2>姓氏专属页面（共 ${surnames.length} 个）</h2><div class="sub">点姓氏进入它的专属页面（独立网址可直接分享收藏）</div></div></div>
      <input id="surname-filter" class="search-input" type="search" placeholder="输入你的姓氏快速定位，如：杨、钱、欧阳（复姓可在上方直接输入）…" style="max-width:420px;margin-bottom:14px">
      <div class="surname-cloud" id="surname-cloud-links">
        ${surnames.map((s) => `<a class="surname-cell" href="${rel}xing/${s.slug}/" title="${esc(s.ch)}姓：${esc(s.words.join("、"))}">${esc(s.ch)}</a>`).join("\n        ")}
      </div>
      <div class="note-box"><b>找不到你的姓？</b>直接在上方字标工坊的「你的姓氏」框里敲出你的姓（支持生僻姓），选「羊年通用吉语」或自定义四字词，一样能生成。</div>
    </section>
  </main>` + footer(1) + scriptsBlock(1, ["xing"], { wishes: true }) + `\n</body>\n</html>\n`;
  writePage("xing/index.html", html);
}

// 4. Hongbao page
{
  const rel = relFor(1);
  const items = Array.isArray(C.items) ? C.items : [];
  const c = makeCrumbs([{ name: "红包封面日历" }], 1, "hongbao/");
  const channels = (PLUS.hbGuide && PLUS.hbGuide.channels) || [];
  const hbFaqs = (PLUS.hbGuide && PLUS.hbGuide.faqs) || [];

  const html = makeHead({
    title: "2027微信红包封面免费领取日历：今日开抢时间、密令与官方入口汇总",
    desc: `持续核对的 2027 微信红包封面免费领日历：收录 ${items.length} 场品牌官方活动（含每日补货时间、小程序路径、公众号关键词），实时开抢倒计时与到点响铃提醒。`,
    depth: 1, canonicalPath: "hongbao/",
    keywords: "红包封面,微信红包封面免费领取,红包封面密令,红包封面时间,2027红包封面",
    extraJsonLd: [c.ld],
  }) + topbar("hongbao", 1) + c.html + `<main class="wrap">
    <div class="page-head">
      <div class="eyebrow">微信红包封面蹲点日历</div>
      <h1>2027 红包封面开抢日历与密令速查</h1>
      <p class="lede">不编剩余库存、不乱填昨天的密令。核对每场的开抢时间、补货规律与官方领取路径，给你实时倒计时和到点响铃提醒。</p>
      <div class="meta-line"><span>数据核对：${esc(C.updatedAt || UPDATED)}</span><span>共收录 ${items.length} 场已核实活动</span></div>
    </div>

    <div class="grab-banner" style="margin-top:20px">
      <span class="gb-tag"><span class="dot-live"></span>下一场蹲点提醒（按本机时间实时计算）</span>
      <h2 id="next-grab-when">正在计算最近一场…</h2>
      <div class="gb-count" id="next-grab-cd">--:--:--</div>
      <div id="next-grab-now" class="gb-note" style="font-weight:600;color:var(--brand-deep)"></div>
      <div class="gb-note">微信红包封面需在<strong style="color:var(--ink)">手机微信内</strong>领取；在电脑上可先点「复制小程序名 / 链接」，再按提示粘贴到微信操作。</div>
    </div>

    <div class="note-box">
      <b>三条防踩坑说明：</b>① 微信红包封面领取后有效期通常为 <b>3 个月</b>，品牌说的「永久」不是指封面不过期；② 微信没有公开剩余库存接口，本站不显示编造的「剩余库存百分比」，有每日补货的直接看明日场次倒计时；③ 官方直链与公众号领取都是免费的，凡是要你花钱买「内部序列号」的都别信。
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
      <input id="hb-search" class="search-input" type="search" placeholder="搜品牌：如 爱回收 / 保险 / 银行 / 游戏…">
      <span style="font-size:13px;color:var(--ink-faint)">显示 <strong id="hb-shown-count" style="color:var(--brand-deep)">${items.length}</strong> 场 · 已自动把临近开抢的排前面</span>
    </div>

    <div class="hb-grid" id="hb-grid">${items.map((it, i) => renderHbCard(it, i, 1)).join("\n")}</div>
    <div class="empty-tip hidden" id="hb-empty">这一类暂时没有可核实的场次（没查到官方确切预告就不编）。点上方「进行中 · 今日可蹲」看当前能领的，或「全部（含已结束）」看往期路径。</div>

    ${channels.length ? `<section class="section">
      ${chapBlock("01", "蹲封面实战指南", `除了这张表，去这 <span class="mark">4 个官方渠道</span>蹲更多`, "春节前几天到除夕是品牌发封面最密集的时候，这几个地方能捡到表里没来得及收录的场次。", "teal")}
      <div class="time-grid">${channels.map((ch, i) => `<div class="card time-card" data-t="${TINTS[i % TINTS.length]}">
        <span class="state">渠道 0${i + 1}</span>
        <h3 style="margin-top:12px">${esc(ch.title)}</h3>
        <p><strong style="color:var(--ink)">路径：</strong>${esc(ch.path)}</p>
        <div class="t-avoid" style="color:var(--ink-light)">${esc(ch.tip)}</div>
      </div>`).join("")}</div>
      ${PLUS.hbGuide && PLUS.hbGuide.peakHoursNote ? `<div class="note-box"><b>放量时段经验：</b>${esc(PLUS.hbGuide.peakHoursNote)}</div>` : ""}
    </section>` : ""}

    ${hbFaqs.length ? `<section class="section">
      <div class="sec-head"><div><h2>红包封面常见问题</h2><div class="sub">领不到、找不到、过期规则，一次说清</div></div></div>
      <div class="faq-list">${hbFaqs.map((f) => `<div class="faq-item"><div class="q"><span>${esc(f.q)}</span></div><div class="a" style="-webkit-line-clamp:unset;display:block;margin-top:8px">${esc(f.a)}</div></div>`).join("")}</div>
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
  const kind = faqKind(f.q);
  const scPool = sceneById[f.sceneId] || scenes.find((s) => s.items.some((it) => (f.items || []).some((fi) => fi.short === it.short))) || sc;
  const picks = kind === "wish" ? rankPicksForFaq(f, scPool) : rankPicksForFaq(f, sc);
  const gc = W.goatPhrases || { classic: [], pun: [] };
  const idioms = Array.from(new Set([...(gc.classic || []).slice(0, 16), ...(gc.pun || []).slice(0, 12)]));

  let extraBody = "";
  if (kind === "idiom") {
    extraBody = `<section class="section" style="padding-top:8px">
      <div class="sec-head"><div><h2>羊年四字吉语速查（点词直接复制）</h2><div class="sub">前一半稳重通用，后一半轻松谐音，按场合挑</div></div></div>
      <div class="panel" style="margin-bottom:14px"><div class="field-label" style="margin-top:0">稳重通用（长辈、领导都能用）</div><div class="idiom-wall">${(gc.classic || []).map((w) => `<button type="button" class="chip" data-act="copy-raw" data-text="${esc(w)}">${esc(w)}</button>`).join("")}</div></div>
      <div class="panel"><div class="field-label" style="margin-top:0">羊年谐音梗（朋友、同辈用更出彩）</div><div class="idiom-wall">${(gc.pun || []).map((w) => `<button type="button" class="chip" data-t="rose" data-act="copy-raw" data-text="${esc(w)}">${esc(w)}</button>`).join("")}</div></div>
    </section>`;
  } else if (kind === "time") {
    extraBody = `<section class="section" style="padding-top:8px">
      <div class="sec-head"><div><h2>2027 春节各时段发送建议</h2><div class="sub">按时间对号入座，不卡错点</div></div></div>
      ${timingHtml()}
    </section>`;
  } else if (kind === "ai") {
    extraBody = `<section class="section" style="padding-top:8px">
      <div class="sec-head"><div><h2>免费做无水印的新年图</h2><div class="sub">纯模板排版，不属于 AI 生图，本身不带 AI 标识</div></div></div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">
        <a class="btn btn-blue" href="${rel}xing/">去做姓氏字标 / 手机壁纸 →</a>
        <a class="btn btn-white" href="${rel}index.html#customizer">定制一段走心话再生成福卡 →</a>
      </div>
    </section>`;
  }

  const picksTitle = kind === "ai" ? "放在图上的干净祝福文案" : "可以直接复制的话术";
  const picksSection = picks.length ? `<section class="section" style="padding-top:8px">
      <div class="sec-head"><div><h2>${picksTitle}</h2><div class="sub">填入称呼自动加在开头，也可做成无水印福卡</div></div></div>
      ${customBar("[data-wish-scope]", true, true)}
      <div class="wish-list">${picks.map((it, i) => wishCardHtml(it, i, f.sceneId, sc ? sc.name : "拜年", TINTS)).join("\n")}</div>
    </section>` : "";

  extraBody = extraBody + (kind !== "wish" ? picksSection : "");

  const mainEntity = [{ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }]
    .concat(related.map((r) => ({ "@type": "Question", name: r.q, acceptedAnswer: { "@type": "Answer", text: r.a } })));

  const c = makeCrumbs([
    { name: "高频问答", href: `${rel}faq/` },
    ...(sc ? [{ name: sc.shortName, href: `${rel}bainian/${sc.slug}/` }] : []),
    { name: f.q.length > 22 ? f.q.slice(0, 22) + "…" : f.q },
  ], 2, canonicalPath);

  const html = makeHead({
    title: `${f.q}｜2027羊年实用回复参考`, desc: f.a.slice(0, 152), depth: 2, canonicalPath,
    extraJsonLd: [c.ld, jsonLd({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity })],
  }) + topbar("faq", 2) + c.html + `<main class="wrap" data-wish-scope>
    <div class="page-head">
      <div class="eyebrow">高频问答 · 2027 丁未羊年</div>
      <h1>${esc(f.q)}</h1>
      <div class="meta-line"><span>更新：${UPDATED}</span>${sc ? `<span>所属场景：<a href="${rel}bainian/${sc.slug}/">${esc(sc.name)}</a></span>` : ""}</div>
    </div>

    <div class="answer-hero"><div class="ah-label">一句话直接回答</div><p>${esc(f.a)}</p></div>

    ${kind === "wish" ? `<section class="section" style="padding-top:8px">
      <div class="sec-head"><div><h2>可以直接复制的话术</h2><div class="sub">与本问题最贴切的 3 条 · 填称呼自动加开头，也可做成无水印福卡</div></div></div>
      ${customBar("[data-wish-scope]", true, true)}
      <div class="wish-list">${picks.map((it, i) => wishCardHtml(it, i, f.sceneId, sc ? sc.name : "拜年", tintsForScene(f.sceneId))).join("\n")}</div>
    </section>` : ""}
    ${extraBody}

    <section class="section">
      <div class="sec-head"><div><h2>相关问题（附完整答案）</h2></div></div>
      <div class="faq-list">${related.map((r) => `<div class="faq-item"><div class="q"><a href="${rel}faq/${r.slug}/" style="font-weight:600">${esc(r.q)}</a><a href="${rel}faq/${r.slug}/" style="font-size:12.5px;color:var(--brand-deep);white-space:nowrap">详情 →</a></div><div class="a" style="-webkit-line-clamp:unset;display:block;margin-top:8px">${esc(r.a)}</div></div>`).join("\n")}</div>
    </section>

    <section class="section">
      <div class="chip-row">
        ${sc ? `<a class="pill-link" href="${rel}bainian/${sc.slug}/">进入「${esc(sc.shortName)}」全部文案 →</a>` : ""}
        <a class="pill-link" data-t="rose" href="${rel}index.html#customizer">用定制器写专属版</a>
        <a class="pill-link" data-t="teal" href="${rel}xing/">做一张姓氏头像</a>
        <a class="pill-link" data-t="lav" href="${rel}hongbao/">蹲免费红包封面</a>
      </div>
    </section>
  </main>` + footer(2) + scriptsBlock(2, ["bainian"]) + `\n</body>\n</html>\n`;

  writePage(urlPath, html);
});

{
  const rel = relFor(1);
  const c = makeCrumbs([{ name: "高频问答" }], 1, "faq/");
  const groups = {};
  faqs.forEach((f) => { const k = f.sceneId || "other"; (groups[k] = groups[k] || []).push(f); });
  const groupHtml = Object.entries(groups).map(([gid, list]) => {
    const sc = sceneById[gid];
    return `<section class="section" style="padding-top:32px">
      <div class="sec-head"><div><h2>${esc(sc ? sc.name : "综合问题")}</h2></div>${sc ? `<a class="more-link" href="${rel}bainian/${sc.slug}/">对应话术场景 →</a>` : ""}</div>
      <div class="faq-list">${faqCardsHtml(list, 1)}</div>
    </section>`;
  }).join("\n");

  const html = makeHead({
    title: `2027拜年高频问答目录（${faqs.length}问）｜领导回复、HR拜年、羊年成语与日期`,
    desc: `汇总 ${faqs.length} 个春节拜年最高频搜索问题：收到领导拜年怎么回、给 HR/面试官拜年合适吗、羊年四字成语与谐音梗、2027 春节放假日期等，每问附可直接复制的答案。`,
    depth: 1, canonicalPath: "faq/", extraJsonLd: [c.ld],
  }) + topbar("faq", 1) + c.html + `<main class="wrap">
    <div class="page-head"><div class="eyebrow">高频问答 · ${faqs.length} 问</div><h1>春节拜年最常搜的问题，一次说清</h1><p class="lede">每一问都先给结论、再给可直接复制的回复模板。</p></div>
    ${groupHtml}
  </main>` + footer(1) + scriptsBlock(1, ["bainian"]) + `\n</body>\n</html>\n`;
  writePage("faq/index.html", html);
}

// 6. Home page — personal site style hero + deck + stats + rich modules
{
  const bossReply = sceneById["boss-reply"] || scenes[0];
  const hrScene = sceneById["hr-network"] || scenes[1] || scenes[0];
  const rel = "";
  const totalWishes = scenes.reduce((a, s) => a + s.items.length, 0);
  const hbItems = Array.isArray(C.items) ? C.items : [];

  // Deck slides: 4 signature examples across different scenes/tints
  const pickItem = (scId, tagKey) => {
    const sc = sceneById[scId];
    if (!sc || !sc.items.length) return null;
    const found = tagKey ? sc.items.find((x) => x.tag.includes(tagKey)) : null;
    return { it: found || sc.items[0], sc };
  };
  const deckSources = [
    { pick: pickItem("boss-reply", "只发四字"), tint: "rose", spine: "BOSS REPLY", meta: "王牌场景 · 回领导", title: "领导只发四个字怎么回" },
    { pick: pickItem("hr-network", "HR"), tint: "blue", spine: "HR & NETWORK", meta: "求职人脉 · 不刻意", title: "给 HR / 内推人拜年" },
    { pick: pickItem("parents", "爸妈"), tint: "teal", spine: "FOR PARENTS", meta: "长辈家常 · 不堆词", title: "给爸妈说句暖话" },
    { pick: pickItem("friends", "羊"), tint: "lav", spine: "FOR FRIENDS", meta: "同辈松弛 · 带羊梗", title: "给朋友发点松弛的" },
  ].filter((x) => x.pick);

  const deckHtml = `<div class="deck">
      <div class="deck__stack" tabindex="0" aria-label="拜年文案示例卡组">
        ${deckSources.map((d, i) => `<article class="dcard" data-t="${d.tint}" data-slot="${i}" data-short="${esc(d.pick.it.short)}" data-long="${esc(d.pick.it.long)}">
          <div class="dcard__ghost">${pad2(i + 1)}</div>
          <div class="dcard__spine">${d.spine}</div>
          <div class="dcard__say">
            <div class="dcard__meta"><span>${esc(d.meta)}</span><s></s><span>${esc(d.pick.it.tag)}</span></div>
            <h3 class="dcard__claim">${esc(d.title)}</h3>
            <p class="dcard__body">${esc(d.pick.it.short)}</p>${d.pick.it.tip ? `<div class="wish-tip">分寸提示：${esc(d.pick.it.tip)}</div>` : ""}
            <div class="dcard__acts">
              <button type="button" class="tlink" data-act="copy">复制这条 ↗</button>
              <div style="display:flex;gap:16px;align-items:center">
                <button type="button" class="tlink dim" data-act="card">做成福卡</button>
                <a class="tlink dim" href="bainian/${d.pick.sc.slug}/">进专页 →</a>
              </div>
            </div>
          </div>
        </article>`).join("\n        ")}
      </div>
      <div class="deck__ctl">
        <button type="button" class="deck__arrow" data-deck-step="-1" aria-label="上一张">←</button>
        <div class="deck__dots"></div>
        <button type="button" class="deck__arrow" data-deck-step="1" aria-label="下一张">→</button>
        <span class="deck__hint">左右切换 · 点卡片里按钮直接复制</span>
      </div>
    </div>`;

  // Quick FAQ lookup for hot search pills
  const findFaq = (kw) => faqs.find((f) => f.q.includes(kw) || f.a.includes(kw));

  const chapAnchors = [
    { id: "hero", no: "00" }, { id: "customizer", no: "01" }, { id: "scenes", no: "02" },
    { id: "marks", no: "03" }, { id: "hb", no: "04" }, { id: "pitfalls", no: "05" }, { id: "qa", no: "06" },
  ];

  const featuredYang = surnames.find((x) => x.ch === "杨") || surnames[0];
  const showcase6 = [
    { id: "glaze-blue", label: "淡蓝釉面", t: "blue" }, { id: "glaze-rose", label: "珊瑚柔粉", t: "rose" },
    { id: "round", label: "红金团花", t: "yellow" }, { id: "seal", label: "朱印四字", t: "peach" },
    { id: "initial", label: "姓氏入印", t: "lav" }, { id: "classic", label: "墨韵横书", t: "teal" },
  ].map((x) => `<div class="card scene-card" data-t="${x.t}" style="padding:14px;text-align:center">
      <img src="assets/previews/samples/yang-${x.id}.jpg" alt="${x.label}姓氏字标样图" style="width:100%;aspect-ratio:1;border-radius:14px;display:block" loading="lazy">
      <div style="font-size:13px;font-weight:600;margin-top:8px">${x.label}</div>
    </div>`).join("");

  const homeScenes = scenes.map((s, i) => `<article class="wcard" data-t="${SCENE_TINT[s.id] || "blue"}">
      <div class="wcard__top"><span class="wcard__no">${pad2(i + 1)}</span><span class="wcard__state">${s.items.length} 条文案</span></div>
      <a href="bainian/${s.slug}/"><h3 class="sc-name">${esc(s.shortName)}</h3></a>
      <div class="sc-desc">${esc(s.audience)}</div>
      <div class="sc-sample">「${esc(s.items[0] ? s.items[0].short : "")}」</div>
      <div class="card-acts">
        <a class="tlink" href="bainian/${s.slug}/">进场景专页 ↗</a>
        <button type="button" class="tlink dim" data-act="copy-raw" data-text="${esc(s.items[0] ? s.items[0].short : "")}">复制示例</button>
      </div>
    </article>`).join("\n      ");

  // Home pitfalls pick 4 from key scenes
  const homePitfallIds = ["boss-reply", "hr-network", "parents"];
  const homePitfallsHtml = `<div class="vs-list">${homePitfallIds.map((id) => {
    const g = (PLUS.pitfalls || []).find((p) => p.sceneId === id);
    if (!g || !g.items || !g.items[0]) return "";
    const it = g.items[0], sc = sceneById[id];
    return `<div class="card vs-card">
      <div class="sc-count" style="font-weight:600;color:var(--ink-light)">场景：${esc(sc ? sc.shortName : id)}</div>
      <div class="vs-row vs-bad"><span class="vs-badge">踩雷写法</span><p class="vs-text">${esc(it.bad)}</p><p class="vs-why">${esc(it.badWhy)}</p></div>
      <div class="vs-row vs-good"><span class="vs-badge">体面改写</span><p class="vs-text">${esc(it.good)}</p><p class="vs-why">${esc(it.goodWhy)}</p></div>
    </div>`;
  }).join("")}</div>`;

  const homeHbChannels = ((PLUS.hbGuide && PLUS.hbGuide.channels) || []).slice(0, 4);
  const topFaqs = faqs.slice(0, 8);
  const f4zi = findFaq("四个字") || findFaq("只发");

  const webSiteLd = {
    "@context": "https://schema.org", "@type": "WebSite", name: BRAND, url: `${BASE_URL}/`,
    inLanguage: "zh-CN", description: "2027 羊年春节话术定制、姓氏谐音字标生成与红包封面蹲点日历。",
    publisher: { "@type": "Person", name: AUTHOR_NAME, url: AUTHOR_URL },
  };

  const html = makeHead({
    title: "2027拜年祝福语｜收到领导拜年怎么回·姓氏谐音头像·红包封面蹲点日历",
    desc: "新年体面局：2027 羊年拜年话术定制（收到领导拜年怎么回、给 HR/内推人拜年、长辈客户话术）+ 姓氏谐音字标与壁纸生成（无 AI 水印）+ 微信红包封面开抢倒计时日历。",
    depth: 0, canonicalPath: "",
    keywords: "收到领导拜年怎么回,拜年祝福语,2027羊年,姓氏谐音梗,姓氏头像,红包封面免费领取,给HR拜年",
    extraJsonLd: [jsonLd(webSiteLd)],
  }) + topbar("home", 0) +
  `<nav class="left-rail" aria-label="页面章节">${chapAnchors.map((a, i) => `<a href="#${a.id}"${i === 0 ? ' class="active"' : ""}><i></i><span>${a.no}</span></a>`).join("")}</nav>` +
  `<main class="wrap">
    <section class="hero-section" id="hero">
      <div class="hero-grid">
        <div>
          <div class="eyebrow">2027 DINGWEI · SPRING FESTIVAL KIT</div>
          <h1 class="hero-title"><span class="h1-line">拜年得体面，</span><span class="h1-line">出手有<span class="mark">心意</span>。</span></h1>
          <div><span class="badge-pill"><i></i>丁未羊年 · 除夕 2 月 5 日 · 春节 2 月 6 日</span></div>
          <p class="hero-sub">给领导回话不谄媚，给 HR 拜年不刻意，给长辈祝福不套话。按关系与时机定制回话、做无水印姓氏头像、蹲官方红包封面——全免费，打开就用。</p>
          <div class="hero-ctas">
            <a class="btn btn-blue btn-lg" href="#customizer">定制我的拜年话 →</a>
            <a class="btn btn-white btn-lg" href="#marks">做姓氏头像</a>
          </div>
          <div class="quick-label"><span>大家在搜：</span><a href="bainian/">全部 ${scenes.length} 个场景 →</a></div>
          <div class="quick-pills">
            ${bossReply ? `<a class="pill-link" data-t="rose" href="bainian/${bossReply.slug}/">收到领导拜年怎么回</a>` : ""}
            ${hrScene ? `<a class="pill-link" data-t="blue" href="bainian/${hrScene.slug}/">给 HR / 内推人拜年</a>` : ""}
            ${f4zi ? `<a class="pill-link" data-t="lav" href="faq/${f4zi.slug}/">领导只发四字怎么回</a>` : ""}
            <a class="pill-link" data-t="teal" href="xing/">姓氏谐音头像</a>
            <a class="pill-link" data-t="aqua" href="hongbao/">红包封面几点抢</a>
          </div>
        </div>
        ${deckHtml}
      </div>

      <div class="stats">
        <a class="stat" data-t="blue" href="#customizer"><b>${totalWishes}</b><s>条人工审校话术</s><span class="stat__src">去套话 · 去谄媚腔</span></a>
        <a class="stat" data-t="lav" href="#scenes"><b>${scenes.length}</b><s>类细分对象与时机</s><span class="stat__src">含 36 组避坑对照</span></a>
        <a class="stat" data-t="rose" href="#marks"><b>${surnames.length}</b><s>个姓氏专属字标</s><span class="stat__src">6 款版式 · 头像/壁纸</span></a>
        <a class="stat" data-t="teal" href="#hb"><b>${hbItems.length}</b><s>场已核实封面活动</s><span class="stat__src">实时开抢倒计时</span></a>
      </div>
    </section>

    <section class="section" id="sec-customizer">
      ${chapBlock("01", "3 步定制你的拜年话", `拼出<span class="mark">不像群发</span>的专属祝福`, "选关系、选对方发来的情形、选语气；愿意的话再填一件今年他帮过你的小事——这句话立刻就是你自己的，不是模板味。", "blue")}
      ${customizerHtml()}
    </section>

    <section class="section" id="scenes">
      ${chapBlock("02", "12 类场景话术库", "按对方是谁，<span class=\"mark\">直接抄得体面</span>的话", `全库共 ${totalWishes} 条精选文案。点进每个场景专页有分寸原则、标签筛选、搜索框和该场景的「踩雷 vs 改写」红黑榜。`, "lav")}
      <div class="scene-grid">${homeScenes}</div>
    </section>

    <section class="section" id="marks">
      ${chapBlock("03", "姓氏字标工坊", `你的姓，<span class="mark">值得一枚好字标</span>`, "6 款版式（含 2 款淡彩现代版式）+ 1:1 头像与 9:16 手机壁纸两种尺寸。纯模板排版不是 AI 生图，汉字清晰不变形、不带 AI 水印。", "rose")}
      ${featuredYang ? surnameStudioHtml(featuredYang, 0) : ""}
      <div class="sec-head" style="margin-top:28px"><div><h2>6 款版式长这样</h2><div class="sub">上方实时预览可切换任意一款；下面看静态效果对比</div></div><a class="more-link" href="xing/">进姓氏目录（${surnames.length} 个姓氏专页）→</a></div>
      <div class="scene-grid">${showcase6}</div>
      <div class="panel" style="margin-top:20px">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">
          <span style="font-size:13.5px;color:var(--ink-light)">点任意姓氏，<strong style="color:var(--ink)">立刻弹出做好的字标</strong>，可切版式和壁纸尺寸：</span>
          <a class="tlink" href="xing/">按姓氏网址单独打开 →</a>
        </div>
        <div class="surname-cloud">
          ${surnames.slice(0, 72).map((s) => `<button type="button" class="surname-cell" data-act="quick-mark" data-surname="${esc(s.ch)}" title="${esc(s.ch)} 姓字标">${esc(s.ch)}</button>`).join("")}
        </div>
      </div>
    </section>

    <section class="section" id="hb">
      ${chapBlock("04", "红包封面蹲点日历", `封面靠蹲点，<span class="mark">不靠碰运气</span>`, "只给核对过的官方入口：不编剩余库存、不乱填昨天密令。实时倒计时 + 开抢响铃提醒 + 自动把快开抢的排前面。", "teal")}
      <div class="grab-banner">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px;align-items:center">
          <div>
            <span class="gb-tag"><span class="dot-live"></span>下一场定时开抢倒计时（本机时间）</span>
            <h2 id="next-grab-when">正在同步最近开抢场次…</h2>
            <span id="next-grab-name" class="hidden"></span>
            <div class="gb-count" id="next-grab-cd">--:--:--</div>
            <div id="next-grab-now" class="gb-note" style="font-weight:600;color:var(--brand-deep)"></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;align-items:flex-start">
            <a class="btn btn-blue" href="hongbao/">去蹲点日历（入口与筛选）→</a>
            
          </div>
        </div>
      </div>
      <div class="hb-grid" style="margin-top:20px">${hbItems.slice(0, 4).map((it, i) => renderHbCard(it, i, 0)).join("\n")}</div>
      ${homeHbChannels.length ? `<div class="note-box" style="margin-top:20px"><b>更多当天场次去哪蹲？</b>${homeHbChannels.slice(0, 2).map((ch) => `「${esc(ch.title)}」（${esc(ch.path)}）`).join("；")}。<a href="hongbao/" style="color:var(--brand-deep);font-weight:600">看全部 4 个官方渠道与经验时段 →</a></div>` : ""}
    </section>

    <section class="section" id="pitfalls">
      ${chapBlock("05", "分寸红黑榜与发送时机", `别让一句错话，<span class="mark">把心意说砸</span>`, "左边是真实里常见的踩雷写法，右边是改过的体面版本。看懂为什么改，比背十句模板更管用。", "peach")}
      ${homePitfallsHtml}

      <div class="sec-head" style="margin-top:40px"><div><h2>2027 春节什么时候发最合适</h2><div class="sub">除夕是 2 月 5 日（周五），正月初一是 2 月 6 日；官方放假 2 月 5 日至 2 月 13 日共 9 天</div></div></div>
      ${timingHtml()}
    </section>

    <section class="section" id="qa">
      ${chapBlock("06", "高频问答", "大家最常搜的，<span class=\"mark\">直接给答案</span>", `共整理 ${faqs.length} 个春节高频搜索问题，每一问都有结论、可复制的模板和独立页面（方便你单独转发给某个人）。`, "aqua")}
      <div class="faq-list">${topFaqs.map((f) => `<a class="faq-item" href="faq/${f.slug}/"><div class="q"><span>${esc(f.q)}</span><span>答案 →</span></div><div class="a">${esc(f.a)}</div></a>`).join("\n")}</div>
      <div style="margin-top:14px"><a class="tlink" href="faq/">查看全部 ${faqs.length} 个问答目录 →</a></div>

      <div class="note-box pink">
        <b>为什么这里的图片没有「AI 生成」标识？</b>《人工智能生成合成内容标识办法》要求 AI 生成合成内容带标识；本站字标和福卡都是<strong>固定版式模板 + 文字排版</strong>生成的图形（相当于用设计模板打字），不是扩散模型画出来的，所以汉字笔画不会写错、也没有 AI 水印。发拜年话时同理：直接在模板句里加一件你们之间真发生过的小事，比整段 AI 味排比真诚得多。
      </div>
    </section>
  </main>` + footer(0) + scriptsBlock(0, ["hongbao", "customizer", "home-deck"], { wishes: true, covers: true, plus: true, assemble: true }) + `\n</body>\n</html>\n`;

  writePage("index.html", html);
}

// ---------- Copy static assets ----------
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
fs.writeFileSync(path.join(DIST, "404.html"), `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>页面走丢了 - ${BRAND}</title><style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#FAFBFF;color:#161C33;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;text-align:center;padding:24px}h1{font-size:28px;margin:0 0 10px}p{color:#66708D;margin:0 0 20px}a{text-decoration:none}</style></head><body><h1>这个页面不存在或已搬走</h1><p>春节话术、姓氏字标和红包封面日历都在下面：</p>${notFoundScript}</body></html>`, "utf8");

console.log(`Built ${allUrls.length} URLs into ${DIST} (pastel glaze skin + rich content modules)`);
