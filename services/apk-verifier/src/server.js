import { createServer } from "node:http";
import { timingSafeEqual, randomUUID } from "node:crypto";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { verifyApk, validateExpectedIdentity } from "./verify.js";

const PORT = Number(process.env.PORT ?? 8788);
const TOKEN = process.env.APK_VERIFIER_TOKEN ?? "";
const MAX_BYTES = Number(process.env.APK_VERIFIER_MAX_BYTES ?? 536870912);
const TOKEN_BYTES = Buffer.from(TOKEN, "utf8");
const MAX_CONCURRENT = 2;
let activeVerifications = 0;
if (TOKEN.length < 32) throw new Error("APK_VERIFIER_TOKEN must contain at least 32 characters");
if (!Number.isSafeInteger(MAX_BYTES) || MAX_BYTES < 1048576 || MAX_BYTES > 2147483648) throw new Error("APK_VERIFIER_MAX_BYTES must be between 1 MiB and 2 GiB");

function authorized(request) {
  const header = request.headers.authorization ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7), "utf8");
  return supplied.length === TOKEN_BYTES.length && timingSafeEqual(supplied, TOKEN_BYTES);
}

function send(response, status, body, requestId) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-request-id": requestId, "x-content-type-options": "nosniff" });
  response.end(JSON.stringify({ ...body, requestId }));
}

async function receiveBody(request, destination) {
  let bytes = 0;
  const limiter = new Transform({
    transform(chunk, encoding, callback) {
      bytes += chunk.length;
      if (bytes > MAX_BYTES) return callback(Object.assign(new Error("APK_TOO_LARGE"), { statusCode: 413 }));
      callback(null, chunk);
    }
  });
  await pipeline(request, limiter, createWriteStream(destination, { flags: "wx", mode: 0o600 }));
  if (bytes === 0) throw Object.assign(new Error("APK_EMPTY"), { statusCode: 400 });
  return bytes;
}

const server = createServer(async (request, response) => {
  const requestId = randomUUID();
  if (request.method === "GET" && request.url === "/healthz") return send(response, 200, { data: { status: "ok" } }, requestId);
  if (request.method !== "POST" || request.url !== "/v1/verify") return send(response, 404, { error: { code: "NOT_FOUND" } }, requestId);
  if (!authorized(request)) return send(response, 401, { error: { code: "UNAUTHORIZED" } }, requestId);
  if (request.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/vnd.android.package-archive") return send(response, 415, { error: { code: "INVALID_CONTENT_TYPE" } }, requestId);
  const declaredLength = request.headers["content-length"] === undefined ? null : Number(request.headers["content-length"]);
  if (declaredLength !== null && (!Number.isSafeInteger(declaredLength) || declaredLength < 1 || declaredLength > MAX_BYTES)) return send(response, declaredLength > MAX_BYTES ? 413 : 400, { error: { code: declaredLength > MAX_BYTES ? "APK_TOO_LARGE" : "INVALID_CONTENT_LENGTH" } }, requestId);

  const expectedPackageName = request.headers["x-expected-package-name"];
  const expectedFingerprint = request.headers["x-expected-signing-certificate-sha256"];
  try {
    validateExpectedIdentity(expectedPackageName, expectedFingerprint);
  } catch (error) {
    request.resume();
    return send(response, 400, { error: { code: error.message } }, requestId);
  }

  if (activeVerifications >= MAX_CONCURRENT) {
    request.resume();
    return send(response, 429, { error: { code: "VERIFIER_BUSY" } }, requestId);
  }
  activeVerifications += 1;
  let directory;
  try {
    directory = await mkdtemp(join(tmpdir(), "dojo-apk-"));
    const filePath = join(directory, "upload.apk");
    const fileSizeBytes = await receiveBody(request, filePath);
    if ((await stat(filePath)).size !== fileSizeBytes) throw new Error("APK_SIZE_MISMATCH");
    const verified = await verifyApk(filePath, expectedPackageName, expectedFingerprint);
    send(response, 200, { data: { ...verified, fileSizeBytes } }, requestId);
  } catch (error) {
    const code = error instanceof Error ? error.message : "APK_VERIFICATION_FAILED";
    const status = error?.statusCode ?? (code === "APK_EMPTY" ? 400 : 422);
    send(response, status, { error: { code: status === 422 ? "APK_VERIFICATION_FAILED" : code, detail: code } }, requestId);
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
    activeVerifications -= 1;
  }
});

server.headersTimeout = 30000;
server.requestTimeout = 10 * 60 * 1000;
server.keepAliveTimeout = 5000;
server.listen(PORT, "0.0.0.0", () => process.stdout.write("APK verifier listening on " + PORT + "\n"));
function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
