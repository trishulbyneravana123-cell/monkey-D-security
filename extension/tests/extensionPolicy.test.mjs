import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Policy = require("../lib/fieldPolicy.js");

const EXT_DIR = path.resolve("extension");

test("Manifest V3 uses minimal permissions and valid local-only host permissions", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf8")
  );
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.ok(!manifest.permissions.includes("history"));
  assert.ok(!manifest.permissions.includes("tabs"));
  assert.ok(!manifest.permissions.includes("cookies"));
  assert.deepEqual(manifest.host_permissions, [
    "http://127.0.0.1:8000/*",
    "http://localhost:8000/*",
  ]);

  // Verify referenced files exist
  assert.ok(fs.existsSync(path.join(EXT_DIR, manifest.background.service_worker)));
  assert.ok(fs.existsSync(path.join(EXT_DIR, manifest.action.default_popup)));
  for (const iconPath of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(EXT_DIR, iconPath)));
  }
  for (const jsFile of manifest.content_scripts[0].js) {
    assert.ok(fs.existsSync(path.join(EXT_DIR, jsFile)));
  }
});

test("Field guard accepts standard text inputs & textareas and rejects password/CC/OTP fields", () => {
  const makeEl = (props) => ({
    tagName: "INPUT",
    type: "text",
    disabled: false,
    readOnly: false,
    isContentEditable: false,
    name: "",
    id: "",
    placeholder: "",
    dataset: {},
    getAttribute(attr) {
      return this[attr] || "";
    },
    ...props,
  });

  // Supported
  assert.equal(Policy.isSupportedField(makeEl({ tagName: "TEXTAREA", id: "prompt" })), true);
  assert.equal(Policy.isSupportedField(makeEl({ type: "text", name: "message" })), true);
  assert.equal(Policy.isSupportedField(makeEl({ type: "email", name: "recipient" })), true);
  assert.equal(Policy.isSupportedField(makeEl({ tagName: "DIV", isContentEditable: true })), true);

  // Excluded sensitive or unsupported fields
  assert.equal(Policy.isSupportedField(makeEl({ type: "password" })), false);
  assert.equal(Policy.isSupportedField(makeEl({ type: "hidden" })), false);
  assert.equal(Policy.isSupportedField(makeEl({ autocomplete: "current-password" })), false);
  assert.equal(Policy.isSupportedField(makeEl({ autocomplete: "cc-number" })), false);
  assert.equal(Policy.isSupportedField(makeEl({ name: "user_cvv" })), false);
  assert.equal(Policy.isSupportedField(makeEl({ id: "otp_code" })), false);
  assert.equal(Policy.isSupportedField(makeEl({ readOnly: true })), false);
  assert.equal(Policy.isSupportedField(makeEl({ disabled: true })), false);
  assert.equal(
    Policy.isSupportedField(makeEl({ dataset: { privacyxIgnore: "true" } })),
    false
  );
});

test("Local backend URL validator blocks external destinations", () => {
  assert.equal(Policy.isLocalBackendUrl("http://127.0.0.1:8000"), true);
  assert.equal(Policy.isLocalBackendUrl("http://localhost:8000"), true);
  assert.equal(Policy.isLocalBackendUrl("https://evil.example.com"), false);
  assert.equal(Policy.isLocalBackendUrl("http://192.168.1.50:8000"), false);
});

test("Explicit consent field helper extracts and updates text cleanly", () => {
  const textarea = { tagName: "TEXTAREA", value: "Email alice@example.com" };
  assert.equal(Policy.extractFieldText(textarea), "Email alice@example.com");
  Policy.setFieldTextWithConsent(textarea, "Email [REDACTED:EMAIL_ADDRESS]");
  assert.equal(textarea.value, "Email [REDACTED:EMAIL_ADDRESS]");
});
