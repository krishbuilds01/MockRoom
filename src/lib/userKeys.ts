import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { getDb } from "@/lib/db";

export type KeyProvider = "gemini" | "openrouter";

export const KEY_PROVIDERS: KeyProvider[] = ["gemini", "openrouter"];

export function isKeyProvider(value: unknown): value is KeyProvider {
  return value === "gemini" || value === "openrouter";
}

export function validKeyShape(provider: KeyProvider, key: string): boolean {
  if (provider === "gemini") return key.startsWith("AIza") && key.length >= 30 && key.length <= 80;
  return key.startsWith("sk-or-") && key.length >= 30 && key.length <= 120;
}

// Keys are encrypted with a key derived from AUTH_SECRET, which the app
// already requires for sign-in, so no extra env var is needed.
function encKey(): Buffer | null {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) return null;
  return createHash("sha256").update(secret).digest();
}

export function keyStorageReady(): boolean {
  return !!encKey() && !!getDb();
}

function encrypt(plain: string): string | null {
  const key = encKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

function decrypt(stored: string): string | null {
  const key = encKey();
  if (!key) return null;
  const parts = stored.split(":");
  if (parts.length !== 3) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(parts[0], "base64"));
    decipher.setAuthTag(Buffer.from(parts[1], "base64"));
    return Buffer.concat([decipher.update(Buffer.from(parts[2], "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export async function saveUserKey(userId: string, provider: KeyProvider, plainKey: string): Promise<boolean> {
  const db = getDb();
  const enc = encrypt(plainKey);
  if (!db || !enc) return false;
  const { error } = await db
    .from("user_keys")
    .upsert({ user_id: userId, provider, key_enc: enc, updated_at: new Date().toISOString() }, { onConflict: "user_id,provider" });
  return !error;
}

export async function deleteUserKey(userId: string, provider: KeyProvider): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  const { error } = await db.from("user_keys").delete().eq("user_id", userId).eq("provider", provider);
  return !error;
}

export async function getUserKey(userId: string | undefined, provider: KeyProvider): Promise<string | null> {
  if (!userId) return null;
  const db = getDb();
  if (!db) return null;
  const { data, error } = await db.from("user_keys").select("key_enc").eq("user_id", userId).eq("provider", provider).maybeSingle();
  if (error || !data?.key_enc) return null;
  return decrypt(data.key_enc as string);
}

// Masked status for the settings UI: whether a key is set, and its last 4
// characters. The full key never leaves the server after it is saved.
export async function getUserKeyStatus(
  userId: string,
): Promise<Record<KeyProvider, { set: boolean; last4: string | null }>> {
  const status: Record<KeyProvider, { set: boolean; last4: string | null }> = {
    gemini: { set: false, last4: null },
    openrouter: { set: false, last4: null },
  };
  const db = getDb();
  if (!db) return status;
  const { data, error } = await db.from("user_keys").select("provider, key_enc").eq("user_id", userId);
  if (error || !data) return status;
  for (const row of data) {
    if (!isKeyProvider(row.provider)) continue;
    const plain = decrypt(row.key_enc as string);
    if (plain) status[row.provider] = { set: true, last4: plain.slice(-4) };
  }
  return status;
}

// Resolution order everywhere: the signed-in user's own key first, then the
// app's env key, then null (callers fall back to local templates / Edge TTS).
export async function resolveGeminiKey(userId: string | undefined): Promise<string | null> {
  return (await getUserKey(userId, "gemini")) || process.env.GEMINI_API_KEY || null;
}

export async function resolveOpenRouterKey(userId: string | undefined): Promise<string | null> {
  return (await getUserKey(userId, "openrouter")) || process.env.OPENROUTER_API_KEY || null;
}
