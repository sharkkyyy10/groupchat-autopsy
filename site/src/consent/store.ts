import type { ByteStream } from "../parse/detect.ts";

/**
 * Keeps the export in IndexedDB, encrypted with AES-GCM, so a reload does not lose it. The page holds the key in
 * memory and sessionStorage only: once the tab is closed, what is left on disk cannot be read.
 */
const DB = "groupchat-autopsy";
const STORE = "export";
const CHUNK = 4 * 1024 * 1024;

interface Sealed {
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

function promise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function open(): Promise<IDBDatabase> {
  const request = indexedDB.open(DB, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  return promise(request);
}

async function use<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await promise(work(db.transaction(STORE, mode).objectStore(STORE)));
  } finally {
    db.close();
  }
}

const importKey = (raw: Uint8Array<ArrayBuffer>) =>
  crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);

/** Binds a chunk to its position, so chunks cannot be reordered or dropped unnoticed. */
const label = (index: number, last: boolean) => new TextEncoder().encode(`${index}${last ? " last" : ""}`);

export const forgetExport = (): Promise<undefined> => use("readwrite", (s) => s.clear());

export async function saveExport(stream: ByteStream, raw: Uint8Array<ArrayBuffer>): Promise<void> {
  await forgetExport();
  const key = await importKey(raw);
  let index = 0;
  const seal = async (bytes: Uint8Array<ArrayBuffer>, last: boolean) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: label(index, last) },
      key,
      bytes,
    );
    const sealed: Sealed = { iv, data };
    await use("readwrite", (s) => s.put(sealed, index));
    index++;
  };
  let buffer = new Uint8Array(CHUNK);
  let used = 0;
  const reader = stream.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    for (let at = 0; at < value.byteLength; ) {
      if (used === CHUNK) {
        await seal(buffer, false);
        buffer = new Uint8Array(CHUNK);
        used = 0;
      }
      const part = value.subarray(at, at + CHUNK - used);
      buffer.set(part, used);
      used += part.byteLength;
      at += part.byteLength;
    }
  }
  await seal(buffer.subarray(0, used), true);
}

/** The stored export as a stream, or null when there is none. A wrong key makes the stream fail. */
export async function openSaved(
  raw: Uint8Array<ArrayBuffer>,
): Promise<{ stream: ByteStream; size: number } | null> {
  const count = await use("readonly", (s) => s.count());
  if (count === 0) return null;
  const key = await importKey(raw);
  let index = 0;
  const stream: ByteStream = new ReadableStream({
    async pull(controller) {
      const sealed = (await use("readonly", (s) => s.get(index))) as Sealed;
      const additionalData = label(index, index === count - 1);
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: sealed.iv, additionalData },
        key,
        sealed.data,
      );
      controller.enqueue(new Uint8Array(plain));
      if (++index === count) controller.close();
    },
  });
  return { stream, size: count * CHUNK };
}
