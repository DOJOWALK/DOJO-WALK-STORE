import test from "node:test";
import assert from "node:assert/strict";
import { parseAaptBadging, parseSignerFingerprints, validateExpectedIdentity } from "../src/verify.js";

test("parses package name and version metadata from aapt", () => {
  const parsed = parseAaptBadging("package: name='com.dojo.walk' versionCode='42' versionName='1.2.3'\nsdkVersion:'23'\n");
  assert.deepEqual(parsed, { packageName: "com.dojo.walk", version: "1.2.3", versionCode: "42" });
});

test("rejects missing or invalid APK manifest metadata", () => {
  assert.throws(() => parseAaptBadging("application-label:'DOJO WALK'"), /APK_PACKAGE_METADATA_MISSING/);
  assert.throws(() => parseAaptBadging("package: name='bad package' versionCode='0' versionName='1.0'"), /APK_PACKAGE_METADATA_INVALID/);
  assert.throws(() => parseAaptBadging("package: name='com.dojo.walk' versionCode='0' versionName='1.0'"), /APK_VERSION_CODE_INVALID/);
});

test("accepts exactly one signing certificate fingerprint", () => {
  const fingerprint = "a".repeat(64);
  assert.equal(parseSignerFingerprints("Signer #1 certificate SHA-256 digest: " + fingerprint + "\n"), fingerprint);
});

test("rejects missing or multiple signing certificates", () => {
  const fingerprint = "a".repeat(64);
  assert.throws(() => parseSignerFingerprints("Verified using v2 scheme"), /APK_SIGNER_COUNT_UNSUPPORTED/);
  assert.throws(() => parseSignerFingerprints("Signer #1 certificate SHA-256 digest: " + fingerprint + "\nSigner #2 certificate SHA-256 digest: " + fingerprint + "\n"), /APK_SIGNER_COUNT_UNSUPPORTED/);
});

test("validates the expected package and certificate identity", () => {
  assert.doesNotThrow(() => validateExpectedIdentity("com.dojo.walk", "b".repeat(64)));
  assert.throws(() => validateExpectedIdentity("invalid", "b".repeat(64)), /INVALID_EXPECTED_PACKAGE_NAME/);
  assert.throws(() => validateExpectedIdentity("com.dojo.walk", "not-a-fingerprint"), /INVALID_EXPECTED_CERTIFICATE_FINGERPRINT/);
});
