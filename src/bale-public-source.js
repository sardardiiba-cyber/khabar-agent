const MAX_PAGE_BYTES = 1500000;
const MAX_MEDIA = 8;

function decode(value = "") {
  return String(value).replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function strip(value = "") {
  return decode(String(value).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
}
function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}
function https(value, base) {
  if (!value) return null;
  try { const u = new URL(value, base); return u.protocol === "https:" ? u.href : null; }
  catch { return null; }
}
function metaValues(html) {
  const out = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]), key = (a.property || a.name || "").toLowerCase(), v = a.content || "";
    if (!v) continue;
    if (key === "og:title" || key === "twitter:title") out.title ||= v;
    if (key === "og:description" || key === "description" || key === "twitter:description") out.description ||= v;
    if (key === "og:image" || key === "twitter:image") out.image ||= v;
    if (key === "og:url") out.url ||= v;
    if (key.startsWith("og:video")) out.video ||= v;
  }
  return out;
}
function collectMedia(html, base, meta) {
  const media = [];
  const add = (type, raw) => {
    const url = https(raw, base);
    if (url && !media.some(x => x.url === url)) media.push({ type, url });
  };
  add("photo", meta.image);
  if (meta.video) add("video", meta.video);
  for (const m of html.matchAll(/<(?:video|source)\b[^>]*>/gi)) {
    const a = attrs(m[0]); add("video", a.src || a["data-src"]);
    if (media.length >= MAX_MEDIA) break;
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const a = attrs(m[0]), alt = (a.alt || "").toLowerCase();
    if (!/(avatar|logo|icon|emoji|sticker)/.test(alt)) add("photo", a["data-src"] || a.src);
    if (media.length >= MAX_MEDIA) break;
  }
  return media.slice(0, MAX_MEDIA);
}
function extract(html, base, pageMeta = {}) {
  const meta = { ...pageMeta, ...metaValues(html) };
  const titleTag = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = strip(titleTag?.[1] || meta.title || "");
  const paragraphs = [...html.matchAll(/<(?:p|h2|h3)\b[^>]*>([\s\S]*?)<\/(?:p|h2|h3)>/gi)].map(m => strip(m[1])).filter(Boolean);
  const description = strip(meta.description || paragraphs.join("\n\n") || "");
  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i);
  const canonicalUrl = canonical ? attrs(canonical[0]).href : null;
  const firstAnchor = html.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/i);
  const link = https(canonicalUrl || meta.url || firstAnchor?.[1], base) || base;
  return { title: title || "خبر جدید", link, description, media: collectMedia(html, base, meta) };
}
export function normalizeBalePublicUrl(value) {
  let u;
  try { u = new URL(String(value || "").trim()); } catch { throw new Error("نشانی کانال بله معتبر نیست."); }
  if (u.protocol !== "https:" || !["ble.ir", "www.ble.ir"].includes(u.hostname.toLowerCase())) {
    throw new Error("فقط پیوند عمومی HTTPS از دامنه ble.ir پذیرفته می‌شود.");
  }
  u.hash = "";
  return u.href;
}
export function parseBalePublicHtml(html, baseUrl) {
  const meta = metaValues(html);
  const articles = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].map(m => m[1]);
  const posts = (articles.length ? articles : [html]).map(block => extract(block, baseUrl, meta))
    .filter(p => p.title && (p.description || p.media.length));
  const seen = new Set();
  return posts.filter(p => !seen.has(p.link) && seen.add(p.link));
}
function parseFeed(xml, base) {
  return [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => {
    const b = m[2];
    const tag = n => { const x = b.match(new RegExp("<" + n + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + n + ">", "i")); return x ? strip(x[1]) : ""; };
    const linkTag = b.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i);
    const enclosure = b.match(/<(?:enclosure|media:content)\b[^>]*url=["']([^"']+)["'][^>]*>/i);
    const raw = tag("link") || linkTag?.[1] || tag("id");
    const media = enclosure ? [{ type: /video/i.test(enclosure[0]) ? "video" : "photo", url: https(enclosure[1], base) }] : [];
    return { title: tag("title") || "خبر جدید", link: https(raw, base), description: tag("description") || tag("summary") || "", media: media.filter(x => x.url) };
  }).filter(x => x.link);
}
export async function fetchBalePublicSource(value) {
  const url = normalizeBalePublicUrl(value);
  const response = await fetch(url, {
    redirect: "follow",
    headers: { accept: "text/html,application/rss+xml,application/atom+xml,application/xml;q=0.9,*/*;q=0.5", "user-agent": "KhabarAgent/1.0" },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error("صفحه عمومی بله در دسترس نیست (HTTP " + response.status + ").");
  const finalUrl = new URL(response.url || url);
  if (!["ble.ir", "www.ble.ir"].includes(finalUrl.hostname.toLowerCase())) throw new Error("تغییرمسیر به دامنه غیرمجاز رد شد.");
  const type = response.headers.get("content-type") || "";
  const body = await response.text();
  if (body.length > MAX_PAGE_BYTES) throw new Error("حجم صفحه منبع بیش از حد مجاز است.");
  if (/xml|rss|atom/i.test(type) || /^\s*<\?xml/i.test(body)) {
    const items = parseFeed(body, finalUrl.href);
    if (items.length) return items;
  }
  const posts = parseBalePublicHtml(body, finalUrl.href);
  if (!posts.length) throw new Error("این کانال محتوای عمومی قابل‌خواندن در صفحه وب ارائه نمی‌کند؛ دسترسی خصوصی یا ورود به حساب دور زده نمی‌شود.");
  return posts;
}
