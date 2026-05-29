/**
 * IndexedDB bridge between /upload and /embed. The upload page writes the
 * normalized Dataset here; the embed page (same origin, same browser) reads it
 * back by id. No server, no long-term intent — session.ts emulates session-only
 * behavior on top of this store.
 */

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Dataset } from "../model/types";

const DB_NAME = "trend-importer";
const DB_VERSION = 1;
const DATASETS = "datasets";
const META = "meta";

interface TrendDB extends DBSchema {
  datasets: { key: string; value: Dataset };
  meta: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<TrendDB>> | null = null;

function db(): Promise<IDBPDatabase<TrendDB>> {
  if (!dbPromise) {
    dbPromise = openDB<TrendDB>(DB_NAME, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains(DATASETS)) {
          database.createObjectStore(DATASETS);
        }
        if (!database.objectStoreNames.contains(META)) {
          database.createObjectStore(META);
        }
      },
    });
  }
  return dbPromise;
}

export async function putDataset(ds: Dataset): Promise<void> {
  (await db()).put(DATASETS, ds, ds.id);
}

export async function getDataset(id: string): Promise<Dataset | undefined> {
  return (await db()).get(DATASETS, id);
}

export async function deleteDataset(id: string): Promise<void> {
  (await db()).delete(DATASETS, id);
}

export async function listDatasetIds(): Promise<string[]> {
  return (await db()).getAllKeys(DATASETS) as Promise<string[]>;
}

/** Delete every dataset except the given id (keeps storage bounded). */
export async function purgeExcept(keepId: string): Promise<void> {
  const database = await db();
  const keys = (await database.getAllKeys(DATASETS)) as string[];
  const tx = database.transaction(DATASETS, "readwrite");
  await Promise.all(
    keys.filter((k) => k !== keepId).map((k) => tx.store.delete(k)),
  );
  await tx.done;
}

export async function clearAll(): Promise<void> {
  (await db()).clear(DATASETS);
}

export async function getMeta(key: string): Promise<unknown> {
  return (await db()).get(META, key);
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  (await db()).put(META, value, key);
}
