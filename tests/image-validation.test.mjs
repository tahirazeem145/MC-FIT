import assert from "node:assert/strict";
import test from "node:test";
import { validateUploadedImage } from "../src/lib/security/image-validation.ts";

const TWO_MB = 2 * 1024 * 1024;

function makeFile(bytes, name, type) {
  const payload =
    typeof bytes === "string"
      ? new TextEncoder().encode(bytes)
      : bytes instanceof Uint8Array
        ? bytes
        : new Uint8Array(bytes);
  return new File([payload], name, { type });
}

test("accepts valid PNG signature", async () => {
  const pngBytes = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d];
  const file = makeFile(pngBytes, "logo.png", "image/png");

  const result = await validateUploadedImage(file, TWO_MB);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.mimeType, "image/png");
    assert.equal(result.extension, "png");
    assert.deepEqual(Array.from(result.bytes), pngBytes);
  }
});

test("accepts valid JPEG signature", async () => {
  const jpegBytes = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46];
  const file = makeFile(jpegBytes, "photo.jpeg", "image/jpeg");

  const result = await validateUploadedImage(file, TWO_MB);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.mimeType, "image/jpeg");
    assert.equal(result.extension, "jpg");
    assert.deepEqual(Array.from(result.bytes), jpegBytes);
  }
});

test("accepts valid WebP signature", async () => {
  // RIFF + 4-byte size + WEBP + VP8
  const webpBytes = [
    0x52, 0x49, 0x46, 0x46,
    0x24, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x20,
  ];
  const file = makeFile(webpBytes, "banner.webp", "image/webp");

  const result = await validateUploadedImage(file, TWO_MB);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.mimeType, "image/webp");
    assert.equal(result.extension, "webp");
    assert.deepEqual(Array.from(result.bytes), webpBytes);
  }
});

test("ignores spoofed or incorrect MIME type when magic bytes match a valid image", async () => {
  const pngBytes = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00];
  const file = makeFile(pngBytes, "disguised.jpg", "image/jpeg");

  const result = await validateUploadedImage(file, TWO_MB);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.mimeType, "image/png");
    assert.equal(result.extension, "png");
  }
});

test("rejects HTML content disguised as PNG", async () => {
  const file = makeFile("<html><script>alert(1)</script></html>", "xss.png", "image/png");

  const result = await validateUploadedImage(file, TWO_MB);
  assert.equal(result.ok, false);
});

test("rejects SVG content disguised as PNG", async () => {
  const file = makeFile(
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>',
    "vector.png",
    "image/png"
  );

  const result = await validateUploadedImage(file, TWO_MB);
  assert.equal(result.ok, false);
});

test("rejects TXT and EXE content disguised as images", async () => {
  const txtFile = makeFile("hello world plain text", "notes.jpg", "image/jpeg");
  const exeFile = makeFile([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00], "payload.webp", "image/webp");

  const txtResult = await validateUploadedImage(txtFile, TWO_MB);
  const exeResult = await validateUploadedImage(exeFile, TWO_MB);

  assert.equal(txtResult.ok, false);
  assert.equal(exeResult.ok, false);
});

test("rejects empty files", async () => {
  const emptyFile = makeFile([], "empty.png", "image/png");

  const result = await validateUploadedImage(emptyFile, TWO_MB);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, /empty/i);
  }
});

test("rejects oversized files", async () => {
  const oversized = new Uint8Array(TWO_MB + 1);
  oversized.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const file = makeFile(oversized, "huge.png", "image/png");

  const result = await validateUploadedImage(file, TWO_MB);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, /2 MB/i);
  }
});

test("rejects non-File inputs", async () => {
  const inputs = [null, undefined, "not-a-file", 123, { size: 10, type: "image/png" }];
  for (const input of inputs) {
    const result = await validateUploadedImage(input, TWO_MB);
    assert.equal(result.ok, false);
  }
});

test("rejects truncated signatures", async () => {
  const truncatedPng = makeFile([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a], "short.png", "image/png");
  const truncatedJpeg = makeFile([0xff, 0xd8], "short.jpg", "image/jpeg");
  const truncatedWebp = makeFile(
    [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42],
    "short.webp",
    "image/webp"
  );

  assert.equal((await validateUploadedImage(truncatedPng, TWO_MB)).ok, false);
  assert.equal((await validateUploadedImage(truncatedJpeg, TWO_MB)).ok, false);
  assert.equal((await validateUploadedImage(truncatedWebp, TWO_MB)).ok, false);
});

test("rejects invalid WebP RIFF or WEBP markers", async () => {
  // RIFF + size + AVI  (not WEBP)
  const riffAvi = makeFile(
    [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x41, 0x56, 0x49, 0x20],
    "video.webp",
    "image/webp"
  );
  // Wrong prefix + WEBP
  const badRiff = makeFile(
    [0x58, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50],
    "bad.webp",
    "image/webp"
  );

  assert.equal((await validateUploadedImage(riffAvi, TWO_MB)).ok, false);
  assert.equal((await validateUploadedImage(badRiff, TWO_MB)).ok, false);
});
