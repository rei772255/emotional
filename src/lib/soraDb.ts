import type { StampAsset } from "@/types/sora";

const DB_NAME = "sora-creative-db";
const DB_VERSION = 1;
const STORE_CUSTOM_STAMPS = "custom_stamps";

function openSoraDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);

		request.onupgradeneeded = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(STORE_CUSTOM_STAMPS)) {
				db.createObjectStore(STORE_CUSTOM_STAMPS, { keyPath: "id" });
			}
		};

		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
	});
}

export async function loadCustomStampsFromDb(): Promise<StampAsset[]> {
	const db = await openSoraDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(STORE_CUSTOM_STAMPS, "readonly");
		const store = tx.objectStore(STORE_CUSTOM_STAMPS);
		const req = store.getAll();
		req.onsuccess = () => {
			const items = (req.result as StampAsset[]).sort(
				(a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)
			);
			resolve(items);
		};
		req.onerror = () => reject(req.error ?? new Error("Failed to load custom stamps"));
	});
}

export async function saveCustomStampToDb(stamp: StampAsset): Promise<void> {
	const db = await openSoraDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(STORE_CUSTOM_STAMPS, "readwrite");
		tx.objectStore(STORE_CUSTOM_STAMPS).put(stamp);
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error ?? new Error("Failed to save custom stamp"));
	});
}

export async function deleteCustomStampFromDb(stampId: string): Promise<void> {
	const db = await openSoraDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(STORE_CUSTOM_STAMPS, "readwrite");
		tx.objectStore(STORE_CUSTOM_STAMPS).delete(stampId);
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error ?? new Error("Failed to delete custom stamp"));
	});
}
