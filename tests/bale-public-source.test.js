import test from "node:test";
import assert from "node:assert/strict";
import { normalizeBalePublicUrl, parseBalePublicHtml } from "../src/bale-public-source.js";

test("accepts only HTTPS public Bale channel URLs", () => {
  assert.equal(normalizeBalePublicUrl("https://ble.ir/example"), "https://ble.ir/example");
  assert.throws(() => normalizeBalePublicUrl("http://ble.ir/example"));
  assert.throws(() => normalizeBalePublicUrl("https://example.com/channel"));
});

test("extracts a public article, source link, and photo/video media", () => {
  const html = '<html><head><meta property="og:title" content="خبر آزمایشی"><meta property="og:description" content="شرح خبر"><meta property="og:image" content="/images/news.jpg"></head><body><article><h1>عنوان خبر</h1><p>متن خبر</p><video><source src="/media/clip.mp4"></video><img src="/images/photo.jpg" alt="news photo"><link rel="canonical" href="https://ble.ir/example/post/1"></article></body></html>';
  const [post] = parseBalePublicHtml(html, "https://ble.ir/example");
  assert.equal(post.title, "عنوان خبر");
  assert.equal(post.link, "https://ble.ir/example/post/1");
  assert.match(post.description, /شرح خبر|متن خبر/);
  assert.ok(post.media.some(item => item.type === "video"));
  assert.ok(post.media.some(item => item.type === "photo"));
});
