import { getDownloadURL, uploadBytesResumable, type StorageReference } from "firebase/storage";
import { getDownloadURLBounded, uploadBytesBounded, STORAGE_UPLOAD_DEADLINE_MS, STORAGE_READ_DEADLINE_MS } from "./storageRetryBounds";

jest.mock("firebase/storage", () => ({ getDownloadURL: jest.fn(), uploadBytesResumable: jest.fn() }));
const reference = {} as StorageReference;

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

it("aborts a hung upload and rejects once even when transport reports success late", async () => {
  let finish!: (value: unknown) => void;
  const cancel = jest.fn();
  const task = Object.assign(new Promise(resolve => { finish = resolve; }), { cancel });
  (uploadBytesResumable as jest.Mock).mockReturnValue(task);
  const result = uploadBytesBounded(reference, new Uint8Array([1]));
  const assertion = expect(result).rejects.toMatchObject({ code: "storage/retry-limit-exceeded" });
  await jest.advanceTimersByTimeAsync(STORAGE_UPLOAD_DEADLINE_MS);
  await assertion;
  expect(cancel).toHaveBeenCalledTimes(1);
  finish({ ref: reference });
  await Promise.resolve();
  await expect(result).rejects.toThrow("Upload timed out");
  expect(jest.getTimerCount()).toBe(0);
});

it("preserves a successful upload and releases its deadline without cancellation", async () => {
  const value = { ref: reference, metadata: { size: 1 } }, cancel = jest.fn();
  (uploadBytesResumable as jest.Mock).mockReturnValue(Object.assign(Promise.resolve(value), { cancel }));
  await expect(uploadBytesBounded(reference, new Uint8Array([1]), { contentType: "image/png" })).resolves.toBe(value);
  await jest.advanceTimersByTimeAsync(STORAGE_UPLOAD_DEADLINE_MS);
  expect(cancel).not.toHaveBeenCalled();
  expect(jest.getTimerCount()).toBe(0);
});

it("bounds a hung URL read and does not repeat the request", async () => {
  (getDownloadURL as jest.Mock).mockReturnValue(new Promise(() => {}));
  const assertion = expect(getDownloadURLBounded(reference)).rejects.toThrow("Reading the uploaded file timed out");
  await jest.advanceTimersByTimeAsync(STORAGE_READ_DEADLINE_MS);
  await assertion;
  expect(getDownloadURL).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

it("preserves a permission rejection and releases the timer immediately", async () => {
  const error = Object.assign(new Error("Denied"), { code: "storage/unauthorized" });
  (uploadBytesResumable as jest.Mock).mockReturnValue(Object.assign(Promise.reject(error), { cancel: jest.fn() }));
  await expect(uploadBytesBounded(reference, new Uint8Array([1]))).rejects.toBe(error);
  expect(jest.getTimerCount()).toBe(0);
});
