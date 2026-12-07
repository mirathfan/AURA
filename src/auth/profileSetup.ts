// Firebase publishes authentication before account/profile writes finish.
// Keep routing gated until the calling registration/sign-in operation settles.
let pending = 0;
const listeners = new Set<() => void>();
export const isProfileSetupPending = () => pending > 0;
export function subscribeProfileSetup(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export async function withProfileSetup<T>(operation: () => Promise<T>): Promise<T> {
  pending++;
  listeners.forEach(listener => listener());
  try {
    return await operation();
  } finally {
    pending--;
    listeners.forEach(listener => listener());
  }
}
