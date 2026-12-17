/**
 * Chunk-safe Base64 and PEM encoding helpers for Web Crypto byte arrays.
 * Avoids spread-operator stack overflows on large documents.
 */

const CHUNK_SIZE = 0x8000; // 32 KiB

export function uint8ToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < arr.length; i += CHUNK_SIZE) {
    const slice = arr.subarray(i, i + CHUNK_SIZE);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

export function base64ToUint8(base64) {
  if (typeof base64 !== "string" || !base64.trim()) {
    throw new Error("Invalid Base64 input.");
  }
  const clean = base64.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0) {
    throw new Error("Malformed Base64 data.");
  }
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function toPem(derBytes, label) {
  const b64 = uint8ToBase64(new Uint8Array(derBytes));
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}

export function parsePem(pemText, expectedLabel) {
  if (typeof pemText !== "string") {
    throw new Error(`Expected ${expectedLabel} PEM text.`);
  }
  const trimmed = pemText.trim();
  const header = `-----BEGIN ${expectedLabel}-----`;
  const footer = `-----END ${expectedLabel}-----`;
  if (!trimmed.startsWith(header) || !trimmed.endsWith(footer)) {
    throw new Error(`Invalid PEM format: expected ${expectedLabel}.`);
  }
  const body = trimmed
    .slice(header.length, trimmed.length - footer.length)
    .replace(/\s+/g, "");
  if (!body) {
    throw new Error(`Empty ${expectedLabel} PEM body.`);
  }
  return base64ToUint8(body);
}
