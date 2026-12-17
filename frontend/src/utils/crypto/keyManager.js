/**
 * Local-only RSA-OAEP (SHA-256) key pair generation and SPKI/PKCS8 PEM import/export.
 * Private keys never leave browser memory and are never persisted to localStorage.
 */

import { parsePem, toPem } from "./encoding.js";

function getSubtle() {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error("Web Crypto API is unavailable in this environment.");
  }
  return cryptoObj.subtle;
}

export async function generateRsaKeyPair(modulusLength = 2048) {
  if (modulusLength !== 2048 && modulusLength !== 3072) {
    throw new Error("RSA modulus length must be 2048 or 3072 bits.");
  }
  const subtle = getSubtle();
  const keyPair = await subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );

  const spki = await subtle.exportKey("spki", keyPair.publicKey);
  const pkcs8 = await subtle.exportKey("pkcs8", keyPair.privateKey);

  return {
    modulusLength,
    publicKey: keyPair.publicKey,
    privateKey: keyPair.privateKey,
    publicKeyPem: toPem(spki, "PUBLIC KEY"),
    privateKeyPem: toPem(pkcs8, "PRIVATE KEY"),
  };
}

export async function importPublicKeyFromPem(publicKeyPem) {
  const subtle = getSubtle();
  if (typeof publicKeyPem === "string" && publicKeyPem.includes("PRIVATE KEY")) {
    throw new Error("A private key was provided where a recipient public key (SPKI) is required.");
  }
  let derBytes;
  try {
    derBytes = parsePem(publicKeyPem, "PUBLIC KEY");
  } catch (err) {
    throw new Error(`Invalid public key PEM: ${err.message}`);
  }

  try {
    return await subtle.importKey(
      "spki",
      derBytes,
      { name: "RSA-OAEP", hash: "SHA-256" },
      false,
      ["encrypt"]
    );
  } catch {
    throw new Error("Unable to parse RSA-OAEP SHA-256 SPKI public key.");
  }
}

export async function importPrivateKeyFromPem(privateKeyPem) {
  const subtle = getSubtle();
  if (typeof privateKeyPem === "string" && privateKeyPem.includes("BEGIN PUBLIC KEY")) {
    throw new Error("A public key was provided where your private key (PKCS8) is required.");
  }
  let derBytes;
  try {
    derBytes = parsePem(privateKeyPem, "PRIVATE KEY");
  } catch (err) {
    throw new Error(`Invalid private key PEM: ${err.message}`);
  }

  try {
    return await subtle.importKey(
      "pkcs8",
      derBytes,
      { name: "RSA-OAEP", hash: "SHA-256" },
      false,
      ["decrypt"]
    );
  } catch {
    throw new Error("Unable to parse RSA-OAEP SHA-256 PKCS8 private key.");
  }
}
