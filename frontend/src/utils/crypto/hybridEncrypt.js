/**
 * Hybrid encryption using AES-256-GCM for document bytes and RSA-OAEP (SHA-256)
 * for wrapping the ephemeral AES-256 key.
 */

import { base64ToUint8, uint8ToBase64 } from "./encoding.js";
import { importPublicKeyFromPem } from "./keyManager.js";

export const PACKAGE_FORMAT = "PRIVACYX-HYBRID-ENC";
export const PACKAGE_VERSION = "1.0";
export const GCM_NONCE_BYTES = 12; // 96-bit nonce
export const GCM_TAG_BYTES = 16;   // 128-bit auth tag

export function buildCanonicalAadBytes({
  packageVersion,
  format,
  algorithm,
  file,
  nonce,
  createdAt,
}) {
  const canonical = JSON.stringify({
    packageVersion,
    format,
    algorithm: {
      keyEncryption: algorithm.keyEncryption,
      contentEncryption: algorithm.contentEncryption,
      nonceBits: algorithm.nonceBits,
      tagBits: algorithm.tagBits,
    },
    file: {
      name: file.name,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
    },
    nonce,
    createdAt,
  });
  return new TextEncoder().encode(canonical);
}

export async function encryptDocumentHybrid({
  data,
  fileName,
  mimeType = "application/octet-stream",
  recipientPublicKeyPem,
  onProgress,
}) {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error("Web Crypto API is unavailable.");
  }

  const report = (pct, stage) => {
    if (typeof onProgress === "function") onProgress(pct, stage);
  };

  const plaintext = data instanceof Uint8Array ? data : new Uint8Array(data);

  report(15, "Validating recipient RSA public key (SPKI)...");
  const rsaPublicKey = await importPublicKeyFromPem(recipientPublicKeyPem);

  report(35, "Generating fresh CSPRNG AES-256 key & 96-bit GCM nonce...");
  const aesKey = await cryptoObj.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const nonceBytes = cryptoObj.getRandomValues(new Uint8Array(GCM_NONCE_BYTES));
  const nonceB64 = uint8ToBase64(nonceBytes);

  const algorithm = {
    keyEncryption: "RSA-OAEP-SHA256",
    contentEncryption: "AES-256-GCM",
    nonceBits: 96,
    tagBits: 128,
  };
  const fileMeta = {
    name: fileName || "protected_document.bin",
    mimeType: mimeType || "application/octet-stream",
    sizeBytes: plaintext.byteLength,
  };
  const createdAt = new Date().toISOString();

  const aadBytes = buildCanonicalAadBytes({
    packageVersion: PACKAGE_VERSION,
    format: PACKAGE_FORMAT,
    algorithm,
    file: fileMeta,
    nonce: nonceB64,
    createdAt,
  });

  report(65, "Encrypting document payload with AES-256-GCM + AAD...");
  const encryptedBuffer = await cryptoObj.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: nonceBytes,
      additionalData: aadBytes,
      tagLength: 128,
    },
    aesKey,
    plaintext
  );
  const encryptedCombined = new Uint8Array(encryptedBuffer);
  if (encryptedCombined.byteLength < GCM_TAG_BYTES) {
    throw new Error("Unexpected AES-GCM output length.");
  }

  const ciphertextBytes = encryptedCombined.subarray(
    0,
    encryptedCombined.byteLength - GCM_TAG_BYTES
  );
  const authTagBytes = encryptedCombined.subarray(
    encryptedCombined.byteLength - GCM_TAG_BYTES
  );

  report(85, "Wrapping AES-256 key with RSA-OAEP (SHA-256)...");
  const rawAesKey = await cryptoObj.subtle.exportKey("raw", aesKey);
  const encryptedAesKeyBuffer = await cryptoObj.subtle.encrypt(
    { name: "RSA-OAEP" },
    rsaPublicKey,
    rawAesKey
  );

  // Zero ephemeral raw AES key view in memory
  new Uint8Array(rawAesKey).fill(0);

  const encryptedPackage = {
    format: PACKAGE_FORMAT,
    packageVersion: PACKAGE_VERSION,
    createdAt,
    algorithm,
    file: fileMeta,
    nonce: nonceB64,
    authTag: uint8ToBase64(authTagBytes),
    encryptedAesKey: uint8ToBase64(new Uint8Array(encryptedAesKeyBuffer)),
    ciphertext: uint8ToBase64(ciphertextBytes),
  };

  report(100, "Encrypted package ready.");
  return encryptedPackage;
}

export function serializeEncryptedPackage(pkg) {
  return JSON.stringify(pkg, null, 2);
}

export { base64ToUint8 };
