import test from "node:test";
import assert from "node:assert/strict";
import { safeImage, youtubeEmbedUrl } from "../src/lib/media.js";

test("safeImage acepta URLs web y rutas locales", () => {
  assert.equal(safeImage("https://example.com/cover.webp"), "https://example.com/cover.webp");
  assert.equal(safeImage("/images/cover.webp"), "/images/cover.webp");
});
test("safeImage rechaza protocolos ejecutables y valores vacíos", () => {
  assert.equal(safeImage("javascript:alert(1)"), "");
  assert.equal(safeImage("data:image/png;base64,abc"), "");
  assert.equal(safeImage("  "), "");
});
test("youtubeEmbedUrl normaliza enlaces oficiales", () => {
  assert.equal(youtubeEmbedUrl("https://youtu.be/abcdefghijk"), "https://www.youtube-nocookie.com/embed/abcdefghijk");
  assert.equal(youtubeEmbedUrl("https://www.youtube.com/watch?v=abcdefghijk"), "https://www.youtube-nocookie.com/embed/abcdefghijk");
});
test("youtubeEmbedUrl rechaza dominios parecidos y IDs inválidos", () => {
  assert.equal(youtubeEmbedUrl("https://youtube.com.attacker.test/watch?v=abcdefghijk"), "");
  assert.equal(youtubeEmbedUrl("https://www.youtube.com/watch?v=short"), "");
});
