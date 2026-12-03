import { createHash, createHmac } from "node:crypto";

export type RumixR2Storage = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

type R2Method = "GET" | "HEAD" | "PUT" | "DELETE";

export function getRumixR2Storage(): RumixR2Storage | null {
  const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
  const bucket = process.env.CLOUDFLARE_R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function encodeRfc3986(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => "%" + char.charCodeAt(0).toString(16).toUpperCase());
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function hmac(key: string | Buffer, value: string) {
  return createHmac("sha256", key).update(value, "utf8").digest();
}

export function createRumixR2PresignedUrl(
  storage: RumixR2Storage,
  method: R2Method,
  objectKey: string,
  expiresInSeconds: number,
  contentType?: string,
  now = new Date(),
) {
  const host = storage.accountId + ".r2.cloudflarestorage.com";
  const endpoint = "https://" + host;
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const scope = dateStamp + "/auto/s3/aws4_request";
  const credential = storage.accessKeyId + "/" + scope;
  const canonicalUri = "/" + encodeRfc3986(storage.bucket) + "/" + objectKey.split("/").map(encodeRfc3986).join("/");
  const signedHeaders = contentType ? "content-type;host" : "host";
  const canonicalHeaders = contentType
    ? "content-type:" + contentType.trim().toLowerCase() + "\nhost:" + host + "\n"
    : "host:" + host + "\n";
  const query: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", credential],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresInSeconds)],
    ["X-Amz-SignedHeaders", signedHeaders],
  ];
  const canonicalQuery = query
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => encodeRfc3986(key) + "=" + encodeRfc3986(value))
    .join("&");
  const canonicalRequest = [method, canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const kDate = hmac("AWS4" + storage.secretAccessKey, dateStamp);
  const kRegion = hmac(kDate, "auto");
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = hmac(kSigning, stringToSign).toString("hex");
  return endpoint + canonicalUri + "?" + canonicalQuery + "&X-Amz-Signature=" + signature;
}

export function createRumixUploadUrl(storage: RumixR2Storage, objectKey: string, contentType: string) {
  return createRumixR2PresignedUrl(storage, "PUT", objectKey, 300, contentType);
}

export function createRumixReadUrl(storage: RumixR2Storage, objectKey: string) {
  return createRumixR2PresignedUrl(storage, "GET", objectKey, 60);
}

export async function headRumixObject(storage: RumixR2Storage, objectKey: string) {
  const url = createRumixR2PresignedUrl(storage, "HEAD", objectKey, 60);
  const response = await fetch(url, { method: "HEAD", cache: "no-store" });
  if (!response.ok) throw new Error("Cloudflare R2 non ha restituito i metadati del file.");
  return {
    ContentType: response.headers.get("content-type") ?? "",
    ContentLength: Number(response.headers.get("content-length") ?? 0),
  };
}

export async function deleteRumixObject(storage: RumixR2Storage, objectKey: string) {
  const url = createRumixR2PresignedUrl(storage, "DELETE", objectKey, 60);
  const response = await fetch(url, { method: "DELETE", cache: "no-store" });
  if (!response.ok) throw new Error("Non è stato possibile eliminare il vecchio file audio da R2.");
}
