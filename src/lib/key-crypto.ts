/**
 * Client-side, at-rest encryption for the user's Anthropic API key.
 *
 * Threat model & guarantees:
 * - The raw key is NEVER written to localStorage. Only AES-256-GCM ciphertext is.
 * - The AES key lives in IndexedDB as a NON-EXTRACTABLE CryptoKey. The browser
 *   will not let any script export its raw bytes — so even an XSS payload can
 *   encrypt/decrypt only while the page is open, it cannot exfiltrate the key
 *   material itself.
 * - "Forget key" deletes both the ciphertext and the CryptoKey, making the
 *   stored value unrecoverable.
 * - In transit the key rides a normal HTTPS (TLS) request header to our own
 *   route, which uses it in-memory for a single request and never persists or
 *   logs it. See the API routes.
 */

const DB_NAME = "agent-showdown";
const STORE = "crypto";
const CRYPTO_KEY_ID = "anthropic-key-aes";

const LS_CIPHERTEXT = "as.akey.ct";
const LS_IV = "as.akey.iv";
const LS_META = "as.akey.meta";

export type KeyMeta = { last4: string; savedAt: number };

function isBrowser() {
  return typeof window !== "undefined" && !!window.crypto?.subtle;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGet<T>(key: string): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const r = tx.objectStore(STORE).get(key);
        r.onsuccess = () => resolve(r.result as T | undefined);
        r.onerror = () => reject(r.error);
      }),
  );
}

function idbSet(key: string, value: unknown): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

function idbDelete(key: string): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

async function getOrCreateCryptoKey(): Promise<CryptoKey> {
  const existing = await idbGet<CryptoKey>(CRYPTO_KEY_ID);
  if (existing) return existing;
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    /* extractable */ false,
    ["encrypt", "decrypt"],
  );
  await idbSet(CRYPTO_KEY_ID, key);
  return key;
}

function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function getKeyMeta(): KeyMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LS_META);
    return raw ? (JSON.parse(raw) as KeyMeta) : null;
  } catch {
    return null;
  }
}

export async function saveApiKey(plain: string): Promise<KeyMeta> {
  if (!isBrowser()) throw new Error("crypto unavailable");
  const trimmed = plain.trim();
  if (!trimmed) throw new Error("empty key");

  const key = await getOrCreateCryptoKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(trimmed),
  );

  localStorage.setItem(LS_CIPHERTEXT, toB64(ct));
  localStorage.setItem(LS_IV, toB64(iv));
  const meta: KeyMeta = {
    last4: trimmed.slice(-4),
    savedAt: Date.now(),
  };
  localStorage.setItem(LS_META, JSON.stringify(meta));
  return meta;
}

export async function loadApiKey(): Promise<string | null> {
  if (!isBrowser()) return null;
  const ctB64 = localStorage.getItem(LS_CIPHERTEXT);
  const ivB64 = localStorage.getItem(LS_IV);
  if (!ctB64 || !ivB64) return null;
  try {
    const key = await getOrCreateCryptoKey();
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(ivB64) },
      key,
      fromB64(ctB64),
    );
    return new TextDecoder().decode(plain);
  } catch {
    // Key was rotated / cleared, or storage tampered with — treat as no key.
    return null;
  }
}

export async function clearApiKey(): Promise<void> {
  if (typeof window === "undefined") return;
  localStorage.removeItem(LS_CIPHERTEXT);
  localStorage.removeItem(LS_IV);
  localStorage.removeItem(LS_META);
  try {
    await idbDelete(CRYPTO_KEY_ID);
  } catch {
    /* ignore */
  }
}
