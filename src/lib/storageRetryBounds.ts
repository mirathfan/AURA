import {
  getDownloadURL,
  uploadBytesResumable,
  type FirebaseStorage,
  type StorageReference,
  type UploadMetadata,
  type UploadResult,
} from "firebase/storage";

export const STORAGE_UPLOAD_DEADLINE_MS = 60_000;
export const STORAGE_READ_DEADLINE_MS = 20_000;

export function configureStorageRetryBounds(storage: FirebaseStorage) {
  storage.maxUploadRetryTime = 30_000;
  storage.maxOperationRetryTime = 15_000;
}

function deadline<T>(promise: PromiseLike<T>, milliseconds: number, action: string, cancel?: () => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      // The SDK retry timer does not abort a socket awaiting its first response.
      // Request cancellation as well as releasing the caller. Bytes already
      // accepted by the server may remain; callers must not confirm a timed-out save.
      try { cancel?.(); } catch { /* The original deadline remains authoritative. */ }
      reject(Object.assign(new Error(`${action} timed out. Check your connection and try again.`), {
        code: "storage/retry-limit-exceeded",
      }));
    }, milliseconds);
    promise.then(
      value => { clearTimeout(timer); resolve(value); },
      error => { clearTimeout(timer); reject(error); },
    );
  });
}

export function uploadBytesBounded(
  reference: StorageReference,
  data: Blob | Uint8Array | ArrayBuffer,
  metadata?: UploadMetadata,
): Promise<UploadResult> {
  const task = uploadBytesResumable(reference, data, metadata);
  const completion = new Promise<UploadResult>((resolve, reject) => { task.then(resolve, reject); });
  return deadline(completion, STORAGE_UPLOAD_DEADLINE_MS, "Upload", () => { task.cancel(); });
}

export function getDownloadURLBounded(reference: StorageReference): Promise<string> {
  // Firebase exposes no cancellation handle for this read. Ignore late results;
  // this operation cannot create or modify an object, and adds no app-level retry.
  return deadline(getDownloadURL(reference), STORAGE_READ_DEADLINE_MS, "Reading the uploaded file");
}
