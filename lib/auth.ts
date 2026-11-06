export const CMS_COOKIE_NAME = "cms_session";

export function getAdminCredentials() {
  const isDev = process.env.NODE_ENV !== "production";
  const user = process.env.ADMIN_USER || (isDev ? "tibor" : "");
  const pass = process.env.ADMIN_PASSWORD || (isDev ? "acid" : "");
  return { user, pass };
}

function getAuthSecret() {
  const { user, pass } = getAdminCredentials();
  return process.env.CMS_AUTH_SECRET || `${user}:${pass}:cms_secret_salt`;
}

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function computeHmacSha256(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return bufferToHex(signature);
}

export async function createSessionToken(): Promise<string> {
  const { user } = getAdminCredentials();
  const secret = getAuthSecret();
  const timestamp = Date.now().toString();
  const signature = await computeHmacSha256(`${user}:${timestamp}`, secret);
  return `${timestamp}.${signature}`;
}

export async function verifySessionToken(token?: string | null): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [timestamp, signature] = parts;
  const { user } = getAdminCredentials();
  const secret = getAuthSecret();

  // Check timestamp validity first
  const age = Date.now() - parseInt(timestamp, 10);
  if (isNaN(age) || age < 0 || age > 7 * 24 * 60 * 60 * 1000) {
    return false;
  }

  const expectedSignature = await computeHmacSha256(`${user}:${timestamp}`, secret);

  if (signature.length !== expectedSignature.length) return false;

  // Constant-time comparison
  let mismatch = 0;
  for (let i = 0; i < signature.length; i++) {
    mismatch |= signature.charCodeAt(i) ^ expectedSignature.charCodeAt(i);
  }

  return mismatch === 0;
}

export function validateCredentials(user?: string | null, pass?: string | null): boolean {
  const admin = getAdminCredentials();
  if (!admin.user || !admin.pass) {
    return false;
  }

  const userMatch = user === admin.user;
  const passMatch = pass === admin.pass;

  return userMatch && passMatch;
}
