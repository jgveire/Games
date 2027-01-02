// Keeps pictures that take long to paint in the browser, so they only have to be painted once.
// Storage can be unavailable, full or emptied by the browser; the pictures are then painted again.

/** Changes when the code that paints the landscapes does; see vite.config.ts. Empty while developing: nothing is kept then. */
declare const PICTURES_VERSION: string;

const STORE = 'pictures';
const QUALITY = 0.95;
/** Some browsers never answer; the game should not wait for that. */
const OPEN_TIMEOUT_MS = 1500;

let opened: Promise<IDBDatabase | undefined> | undefined;

const keyOf = (name: string): string => `${PICTURES_VERSION} ${name}`;

function open(): Promise<IDBDatabase | undefined> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(undefined), OPEN_TIMEOUT_MS);
    const request = indexedDB.open('star-patrol', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => resolve(undefined);
    request.onsuccess = () => {
      removeOld(request.result);
      resolve(request.result);
    };
  });
}

/** The pictures of earlier versions of the game are never used again. */
function removeOld(database: IDBDatabase): void {
  const store = database.transaction(STORE, 'readwrite').objectStore(STORE);
  const request = store.getAllKeys();
  request.onsuccess = () => {
    for (const key of request.result) if (!String(key).startsWith(keyOf(''))) store.delete(key);
  };
}

async function load(name: string): Promise<HTMLCanvasElement | undefined> {
  const database = await (opened ??= open());
  if (!database) return undefined;
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = database.transaction(STORE).objectStore(STORE).get(keyOf(name));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  if (!blob) return undefined;
  const image = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  image.close();
  return canvas;
}

async function save(name: string, canvas: HTMLCanvasElement): Promise<void> {
  const database = await opened;
  // A browser that can't make WebP makes a PNG instead, which is only larger.
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', QUALITY));
  if (database && blob) database.transaction(STORE, 'readwrite').objectStore(STORE).put(blob, keyOf(name));
}

/** The kept picture, or else a new one, which is kept for the next time. */
export async function remember(name: string, paint: () => HTMLCanvasElement): Promise<HTMLCanvasElement> {
  if (!PICTURES_VERSION) return paint();
  const kept = await load(name).catch(() => undefined);
  if (kept) return kept;
  const canvas = paint();
  // Not waited for, and when it fails the game goes on.
  save(name, canvas).catch(() => {});
  return canvas;
}
