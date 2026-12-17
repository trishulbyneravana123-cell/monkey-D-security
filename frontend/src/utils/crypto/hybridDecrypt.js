/**
 * Hybrid decryption with strict package structure validation, AAD verification,
 * RSA-OAEP (SHA-256) key unwrapping, and AES-256-GCM tag enforcement.
 */

import { base64ToUint8 } from "./encoding.js";
import {
  buildCanonicalAadBytes,
  GCM_NONCE_BYTES,
  GCM_TAG_BYTES,
  PACKAGE_FORMAT,
  PACKAGE_VERSION,
} from "./hybridEncrypt.js";
import { importPrivateKeyFromPem } from "./keyManager.js";

export class SecurityVerificationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "SecurityVerificationError";
    this.code = code;
  }
}

export function validateEncryptedPackage(pkg) {
  if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) {
    throw new SecurityVerificationError(
      "INVALID_PACKAGE",
      "Encrypted package must be a valid PRIVACYX JSON object."
    );
  }
  if (pkg.format !== PACKAGE_FORMAT) {
    throw new SecurityVerificationError(
      "INVALID_PACKAGE",
      `Unsupported package format: ${String(pkg.format || "missing")}.`
    );
  }
  if (pkg.packageVersion !== PACKAGE_VERSION) {
    throw new SecurityVerificationError(
      "INVALID_PACKAGE",
      `Unsupported package version: ${String(pkg.packageVersion || "missing")}.`
    );
  }
  if (
    !pkg.algorithm ||
    pkg.algorithm.keyEncryption !== "RSA-OAEP-SHA256" ||
    pkg.algorithm.contentEncryption !== "AES-256-GCM" ||
    pkg.algorithm.nonceBits !== 96 ||
    pkg.algorithm.tagBits !== 128
  ) {
    throw new SecurityVerificationError(
      "INVALID_ALGORITHM",
      "Unsupported or tampered encryption algorithm metadata."
    );
  }
  if (
    !pkg.file ||
    typeof pkg.file.name !== "string" ||
    typeof pkg.file.mimeType !== "string" ||
    typeof pkg.file.sizeBytes !== "number"
  ) {
    throw new SecurityVerificationError(
      "INVALID_PACKAGE",
      "Missing or corrupted file metadata in encrypted package."
    );
  }
  if (typeof pkg.createdAt !== "string" || !pkg.createdAt) {
    throw new SecurityVerificationError(
      "INVALID_PACKAGE",
      "Missing creation timestamp in encrypted package."
    );
  }

  let nonceBytes;
  let authTagBytes;
  let encryptedAesKeyBytes;
  let ciphertextBytes;

  try {
    nonceBytes = base64ToUint8(pkg.nonce);
    authTagBytes = base64ToUint8(pkg.authTag);
    encryptedAesKeyBytes = base64ToUint8(pkg.encryptedAesKey);
    ciphertextBytes = typeof pkg.ciphertext === "string" && pkg.ciphertext === ""
      ? new Uint8Array(0)
      : base64ToUint8(pkg.ciphertext);
  } catch (err) {
    throw new SecurityVerificationError(
      "INVALID_PACKAGE",
      `Corrupted Base64 payload in encrypted package: ${err.message}`
    );
  }

  if (nonceBytes.byteLength !== GCM_NONCE_BYTES) {
    throw new SecurityVerificationError(
      "INVALID_NONCE",
      `Expected 96-bit (12-byte) AES-GCM nonce, got ${nonceBytes.byteLength} bytes.`
    );
  }
  if (authTagBytes.byteLength !== GCM_TAG_BYTES) {
    throw new SecurityVerificationError(
      "INVALID_TAG",
      `Expected 128-bit (16-byte) AES-GCM authentication tag, got ${authTagBytes.byteLength} bytes.`
    );
  }

  return {
    nonceBytes,
    authTagBytes,
    encryptedAesKeyBytes,
    ciphertextBytes,
  };
}

export async function decryptDocumentHybrid({
  packageInput,
  privateKeyPem,
  onProgress,
}) {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error("Web Crypto API is unavailable.");
  }

  const report = (pct, stage) => {
    if (typeof onProgress === "function") onProgress(pct, stage);
  };

  report(15, "Validating encrypted package structure...");
  let pkg = packageInput;
  if (typeof packageInput === "string") {
    try {
      pkg = JSON.parse(packageInput);
    } catch {
      throw new SecurityVerificationError(
        "INVALID_PACKAGE",
        "Encrypted package is not valid JSON."
      );
    }
  }

  const {
    nonceBytes,
    authTagBytes,
    encryptedAesKeyBytes,
    ciphertextBytes,
  } = validateEncryptedPackage(pkg);

  report(35, "Importing local RSA private key (PKCS8)...");
  const rsaPrivateKey = await importPrivateKeyFromPem(privateKeyPem);

  report(55, "Unwrapping AES-256 session key via RSA-OAEP (SHA-256)...");
  let rawAesKeyBuffer;
  try {
    rawAesKeyBuffer = await cryptoObj.subtle.decrypt(
      { name: "RSA-OAEP" },
      rsaPrivateKey,
      encryptedAesKeyBytes
    );
  } catch {
    throw new SecurityVerificationError(
      "KEY_MISMATCH",
      "RSA-OAEP key unwrapping failed. The provided private key does not match this encrypted package or the wrapped key was tampered with."
    );
  }

  if (rawAesKeyBuffer.byteLength !== 32) {
    throw new SecurityVerificationError(
      "KEY_MISMATCH",
      "Unwrapped AES session key has invalid length."
    );
  }

  const aesKey = await cryptoObj.subtle.importKey(
    "raw",
    rawAesKeyBuffer,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );
  new Uint8Array(rawAesKeyBuffer).fill(0);

  report(80, "Verifying AES-256-GCM authentication tag & AAD...");
  const aadBytes = buildCanonicalAadBytes({
    packageVersion: pkg.packageVersion,
    format: pkg.format,
    algorithm: pkg.algorithm,
    file: pkg.file,
    nonce: pkg.nonce,
    createdAt: pkg.createdAt,
  });

  const combined = new Uint8Array(
    ciphertextBytes.byteLength + authTagBytes.byteLength
  );
  combined.set(ciphertextBytes, 0);
  combined.set(authTagBytes, ciphertextBytes.byteLength);

  let plaintextBuffer;
  try {
    plaintextBuffer = await cryptoObj.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: nonceBytes,
        additionalData: aadBytes,
        tagLength: 128,
      },
      aesKey,
      combined
    );
  } catch {
    throw new SecurityVerificationError(
      "AUTH_TAG_FAILED",
      "SECURITY ALERT: AES-256-GCM authentication tag verification failed! The document or its metadata has been tampered with or corrupted. Plaintext has been withheld."
    );
  }

  const plaintext = new Uint8Array(plaintextBuffer);
  report(100, "Authentication tag verified. Document decrypted.");

  return {
    plaintext,
    fileName: pkg.file.name,
    mimeType: pkg.file.mimeType,
    sizeBytes: plaintext.byteLength,
    createdAt: pkg.createdAt,
    verified: true,
  };
}
