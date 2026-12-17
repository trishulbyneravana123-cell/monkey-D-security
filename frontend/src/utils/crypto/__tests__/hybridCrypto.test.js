import { describe, expect, it, vi } from "vitest";
import { generateRsaKeyPair } from "../keyManager.js";
import { encryptDocumentHybrid, PACKAGE_FORMAT, PACKAGE_VERSION } from "../hybridEncrypt.js";
import { decryptDocumentHybrid, SecurityVerificationError } from "../hybridDecrypt.js";
import { base64ToUint8, uint8ToBase64 } from "../encoding.js";

function flipByteInBase64(b64, index = 0) {
  const bytes = base64ToUint8(b64);
  bytes[index] = bytes[index] ^ 0xff;
  return uint8ToBase64(bytes);
}

describe("PRIVACYX Hybrid RSA-OAEP + AES-256-GCM Secure Vault", () => {
  it("1 & 3: Encrypts and decrypts a small protected PDF byte-for-byte (RSA-2048 & RSA-3072)", async () => {
    const keys2048 = await generateRsaKeyPair(2048);
    expect(keys2048.publicKeyPem).toContain("-----BEGIN PUBLIC KEY-----");
    expect(keys2048.privateKeyPem).toContain("-----BEGIN PRIVATE KEY-----");

    const protectedPdfBytes = new TextEncoder().encode(
      "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nBT /F1 12 Tf 72 720 Td ([REDACTED]) Tj ET\n%%EOF"
    );

    const pkg = await encryptDocumentHybrid({
      data: protectedPdfBytes,
      fileName: "report_protected.pdf",
      mimeType: "application/pdf",
      recipientPublicKeyPem: keys2048.publicKeyPem,
    });

    expect(pkg.format).toBe(PACKAGE_FORMAT);
    expect(pkg.packageVersion).toBe(PACKAGE_VERSION);
    expect(pkg.algorithm.keyEncryption).toBe("RSA-OAEP-SHA256");
    expect(pkg.algorithm.contentEncryption).toBe("AES-256-GCM");
    expect(base64ToUint8(pkg.nonce).byteLength).toBe(12);
    expect(base64ToUint8(pkg.authTag).byteLength).toBe(16);

    const decrypted = await decryptDocumentHybrid({
      packageInput: JSON.stringify(pkg),
      privateKeyPem: keys2048.privateKeyPem,
    });

    expect(decrypted.verified).toBe(true);
    expect(decrypted.fileName).toBe("report_protected.pdf");
    expect(decrypted.plaintext).toEqual(protectedPdfBytes);

    // Also verify RSA-3072 works cleanly
    const keys3072 = await generateRsaKeyPair(3072);
    const pkg3072 = await encryptDocumentHybrid({
      data: protectedPdfBytes,
      fileName: "report_3072_protected.pdf",
      mimeType: "application/pdf",
      recipientPublicKeyPem: keys3072.publicKeyPem,
    });
    const dec3072 = await decryptDocumentHybrid({
      packageInput: pkg3072,
      privateKeyPem: keys3072.privateKeyPem,
    });
    expect(dec3072.plaintext).toEqual(protectedPdfBytes);
  });

  it("2 & 3: Encrypts and decrypts a protected DOCX ZIP binary byte-for-byte", async () => {
    const keys = await generateRsaKeyPair(2048);
    // Simulated ZIP/DOCX container header + redacted XML bytes
    const header = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]);
    const xmlBody = new TextEncoder().encode("word/document.xml<w:t>[REDACTED]</w:t>");
    const protectedDocxBytes = new Uint8Array(header.length + xmlBody.length);
    protectedDocxBytes.set(header, 0);
    protectedDocxBytes.set(xmlBody, header.length);

    const pkg = await encryptDocumentHybrid({
      data: protectedDocxBytes,
      fileName: "contract_protected.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      recipientPublicKeyPem: keys.publicKeyPem,
    });

    const decrypted = await decryptDocumentHybrid({
      packageInput: pkg,
      privateKeyPem: keys.privateKeyPem,
    });

    expect(decrypted.verified).toBe(true);
    expect(decrypted.fileName).toBe("contract_protected.docx");
    expect(decrypted.plaintext).toEqual(protectedDocxBytes);
  });

  it("Uses a fresh AES-256 key and unique 96-bit nonce for every encryption", async () => {
    const keys = await generateRsaKeyPair(2048);
    const sample = new TextEncoder().encode("Identical protected payload");
    const pkg1 = await encryptDocumentHybrid({
      data: sample,
      fileName: "doc.txt",
      mimeType: "text/plain",
      recipientPublicKeyPem: keys.publicKeyPem,
    });
    const pkg2 = await encryptDocumentHybrid({
      data: sample,
      fileName: "doc.txt",
      mimeType: "text/plain",
      recipientPublicKeyPem: keys.publicKeyPem,
    });
    expect(pkg1.nonce).not.toBe(pkg2.nonce);
    expect(pkg1.encryptedAesKey).not.toBe(pkg2.encryptedAesKey);
  });

  it("4: Rejects decryption with the wrong private key", async () => {
    const recipientKeys = await generateRsaKeyPair(2048);
    const wrongKeys = await generateRsaKeyPair(2048);
    const payload = new TextEncoder().encode("Secret protected text");

    const pkg = await encryptDocumentHybrid({
      data: payload,
      fileName: "secret.txt",
      mimeType: "text/plain",
      recipientPublicKeyPem: recipientKeys.publicKeyPem,
    });

    await expect(
      decryptDocumentHybrid({
        packageInput: pkg,
        privateKeyPem: wrongKeys.privateKeyPem,
      })
    ).rejects.toThrowError(SecurityVerificationError);
  });

  it("5: Rejects modified ciphertext and modified authentication tag", async () => {
    const keys = await generateRsaKeyPair(2048);
    const payload = new TextEncoder().encode("Sensitive medical summary [REDACTED]");

    const pkg = await encryptDocumentHybrid({
      data: payload,
      fileName: "med_protected.txt",
      mimeType: "text/plain",
      recipientPublicKeyPem: keys.publicKeyPem,
    });

    await expect(
      decryptDocumentHybrid({
        packageInput: { ...pkg, ciphertext: flipByteInBase64(pkg.ciphertext, 0) },
        privateKeyPem: keys.privateKeyPem,
      })
    ).rejects.toThrow(/authentication tag verification failed/i);

    let tagErr = null;
    try {
      await decryptDocumentHybrid({
        packageInput: { ...pkg, authTag: flipByteInBase64(pkg.authTag, 3) },
        privateKeyPem: keys.privateKeyPem,
      });
    } catch (err) {
      tagErr = err;
    }
    expect(tagErr).toBeInstanceOf(SecurityVerificationError);
    expect(tagErr.code).toBe("AUTH_TAG_FAILED");
  });

  it("6: Rejects modified package metadata (AAD integrity), invalid format, and unsupported algorithms", async () => {
    const keys = await generateRsaKeyPair(2048);
    const payload = new TextEncoder().encode("Protected payroll document");

    const pkg = await encryptDocumentHybrid({
      data: payload,
      fileName: "payroll_protected.pdf",
      mimeType: "application/pdf",
      recipientPublicKeyPem: keys.publicKeyPem,
    });

    // Tamper with AAD-bound filename metadata
    await expect(
      decryptDocumentHybrid({
        packageInput: { ...pkg, file: { ...pkg.file, name: "tampered.pdf" } },
        privateKeyPem: keys.privateKeyPem,
      })
    ).rejects.toThrow(/authentication tag verification failed/i);

    // Unsupported algorithm
    await expect(
      decryptDocumentHybrid({
        packageInput: {
          ...pkg,
          algorithm: { ...pkg.algorithm, contentEncryption: "AES-128-CBC" },
        },
        privateKeyPem: keys.privateKeyPem,
      })
    ).rejects.toThrow(/Unsupported or tampered encryption algorithm/i);

    // Invalid package format
    await expect(
      decryptDocumentHybrid({
        packageInput: { ...pkg, format: "UNKNOWN-FORMAT" },
        privateKeyPem: keys.privateKeyPem,
      })
    ).rejects.toThrow(/Unsupported package format/i);
  });

  it("7: Rejects invalid public keys, invalid private keys, and swapped key types", async () => {
    const keys = await generateRsaKeyPair(2048);
    const payload = new TextEncoder().encode("Test data");

    await expect(
      encryptDocumentHybrid({
        data: payload,
        fileName: "a.txt",
        mimeType: "text/plain",
        recipientPublicKeyPem: "NOT-A-VALID-PEM-KEY",
      })
    ).rejects.toThrow(/Invalid public key PEM/i);

    await expect(
      encryptDocumentHybrid({
        data: payload,
        fileName: "a.txt",
        mimeType: "text/plain",
        recipientPublicKeyPem: keys.privateKeyPem,
      })
    ).rejects.toThrow(/private key was provided/i);

    const pkg = await encryptDocumentHybrid({
      data: payload,
      fileName: "a.txt",
      mimeType: "text/plain",
      recipientPublicKeyPem: keys.publicKeyPem,
    });

    await expect(
      decryptDocumentHybrid({
        packageInput: pkg,
        privateKeyPem: "CORRUPTED-PRIVATE-KEY",
      })
    ).rejects.toThrow(/Invalid private key PEM/i);

    await expect(
      decryptDocumentHybrid({
        packageInput: pkg,
        privateKeyPem: keys.publicKeyPem,
      })
    ).rejects.toThrow(/public key was provided/i);
  });

  it("8: Encrypts & decrypts larger (6 MB) binary files byte-for-byte", async () => {
    const keys = await generateRsaKeyPair(2048);
    const size = 6 * 1024 * 1024;
    const binaryData = new Uint8Array(size);
    binaryData.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff], 0);
    for (let i = 10; i < size; i++) {
      binaryData[i] = (i * 31 + (i >> 8)) & 0xff;
    }

    const pkg = await encryptDocumentHybrid({
      data: binaryData,
      fileName: "large_scan_protected.png",
      mimeType: "image/png",
      recipientPublicKeyPem: keys.publicKeyPem,
    });

    const decrypted = await decryptDocumentHybrid({
      packageInput: pkg,
      privateKeyPem: keys.privateKeyPem,
    });

    expect(decrypted.sizeBytes).toBe(size);
    let mismatchIndex = -1;
    for (let i = 0; i < size; i++) {
      if (decrypted.plaintext[i] !== binaryData[i]) {
        mismatchIndex = i;
        break;
      }
    }
    expect(mismatchIndex).toBe(-1);
  }, 30000);

  it("9: Ensures no private keys, AES keys, or plaintext are logged during crypto operations", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const keys = await generateRsaKeyPair(2048);
      const sentinelPlaintext = "SUPER_SECRET_SENTINEL_PLAINTEXT_991";
      const pkg = await encryptDocumentHybrid({
        data: new TextEncoder().encode(sentinelPlaintext),
        fileName: "sentinel.txt",
        mimeType: "text/plain",
        recipientPublicKeyPem: keys.publicKeyPem,
      });
      await decryptDocumentHybrid({
        packageInput: pkg,
        privateKeyPem: keys.privateKeyPem,
      });

      const allLogged = [
        ...logSpy.mock.calls.flat(),
        ...infoSpy.mock.calls.flat(),
        ...warnSpy.mock.calls.flat(),
      ].join(" ");
      expect(allLogged).not.toContain("BEGIN PRIVATE KEY");
      expect(allLogged).not.toContain(sentinelPlaintext);
    } finally {
      logSpy.mockRestore();
      infoSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
