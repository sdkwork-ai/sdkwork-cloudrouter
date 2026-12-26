/**
 * Lightweight reset notification for the lazily loaded IAM runtime.
 *
 * Entry-path session helpers must clear the IAM runtime when the session ends,
 * but importing `iam-runtime.ts` there would pull every app SDK into the
 * bootstrap chunk. The IAM runtime registers its reset callback when it loads;
 * before that there is no runtime state to clear.
 */
const listeners = new Set<() => void>();

export function registerCloudRouterIamRuntimeResetListener(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetCloudRouterIamRuntime(): void {
  for (const listener of listeners) {
    listener();
  }
}
