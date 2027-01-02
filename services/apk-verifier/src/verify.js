import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const PACKAGE_PATTERN = /^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z][A-Za-z0-9_]*)+$/;
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/;

export function validateExpectedIdentity(packageName, fingerprint) {
  if (typeof packageName !== "string" || !PACKAGE_PATTERN.test(packageName)) throw new Error("INVALID_EXPECTED_PACKAGE_NAME");
  if (typeof fingerprint !== "string" || !FINGERPRINT_PATTERN.test(fingerprint)) throw new Error("INVALID_EXPECTED_CERTIFICATE_FINGERPRINT");
}

export function parseAaptBadging(output) {
  const line = output.split(/\r?\n/).find((item) => item.startsWith("package: "));
  if (!line) throw new Error("APK_PACKAGE_METADATA_MISSING");
  const name = line.match(/(?:^|\s)name='([^']+)'/);
  const versionCode = line.match(/(?:^|\s)versionCode='([0-9]+)'/);
  const versionName = line.match(/(?:^|\s)versionName='([^']*)'/);
  if (!name || !versionCode || !versionName || !PACKAGE_PATTERN.test(name[1])) throw new Error("APK_PACKAGE_METADATA_INVALID");
  const code = BigInt(versionCode[1]);
  if (code <= 0n || code > 9223372036854775807n) throw new Error("APK_VERSION_CODE_INVALID");
  if (!versionName[1] || versionName[1].length > 40) throw new Error("APK_VERSION_NAME_INVALID");
  return { packageName: name[1], version: versionName[1], versionCode: versionCode[1] };
}

export function parseSignerFingerprints(output) {
  const matches = [...output.matchAll(/Signer #\d+ certificate SHA-256 digest:\s*([a-fA-F0-9]{64})/g)];
  if (matches.length !== 1) throw new Error("APK_SIGNER_COUNT_UNSUPPORTED");
  return matches[0][1].toLowerCase();
}

export async function sha256File(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

export async function verifyApk(filePath, expectedPackageName, expectedFingerprint) {
  validateExpectedIdentity(expectedPackageName, expectedFingerprint);
  let signerOutput;
  try {
    const result = await execFileAsync("apksigner", ["verify", "--verbose", "--print-certs", filePath], { timeout: 45000, maxBuffer: 1024 * 1024, windowsHide: true });
    signerOutput = result.stdout;
  } catch {
    throw new Error("APK_SIGNATURE_VERIFICATION_FAILED");
  }
  const signingCertificateSha256 = parseSignerFingerprints(signerOutput);
  if (signingCertificateSha256 !== expectedFingerprint) throw new Error("APK_SIGNING_CERTIFICATE_MISMATCH");

  let badging;
  try {
    const result = await execFileAsync("aapt", ["dump", "badging", filePath], { timeout: 30000, maxBuffer: 1024 * 1024, windowsHide: true });
    badging = result.stdout;
  } catch {
    throw new Error("APK_MANIFEST_VERIFICATION_FAILED");
  }
  const metadata = parseAaptBadging(badging);
  if (metadata.packageName !== expectedPackageName) throw new Error("APK_PACKAGE_NAME_MISMATCH");
  return { ...metadata, sha256: await sha256File(filePath), signingCertificateSha256, validationStatus: "verified" };
}
