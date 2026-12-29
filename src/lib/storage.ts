import type { BrandProfile, Campaign } from "../types/brand";

const DB_NAME = "brand_builder_studio_db";
const DB_VERSION = 1;
const STORE_KV = "studio_state";

const KEY_BRAND = "brand_profile";
const KEY_CAMPAIGNS = "campaigns";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, "readonly");
    const store = tx.objectStore(STORE_KV);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, "readwrite");
    const store = tx.objectStore(STORE_KV);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadSavedBrandProfile(): Promise<BrandProfile | null> {
  try {
    return await idbGet<BrandProfile>(KEY_BRAND);
  } catch {
    return null;
  }
}

export async function saveBrandProfile(profile: BrandProfile): Promise<void> {
  try {
    await idbSet(KEY_BRAND, profile);
  } catch {
    // Ignore storage quota / private-browsing failures silently
  }
}

export async function loadSavedCampaigns(): Promise<Campaign[] | null> {
  try {
    return await idbGet<Campaign[]>(KEY_CAMPAIGNS);
  } catch {
    return null;
  }
}

export async function saveCampaigns(campaigns: Campaign[]): Promise<void> {
  try {
    await idbSet(KEY_CAMPAIGNS, campaigns);
  } catch {
    // Ignore storage quota / private-browsing failures silently
  }
}
