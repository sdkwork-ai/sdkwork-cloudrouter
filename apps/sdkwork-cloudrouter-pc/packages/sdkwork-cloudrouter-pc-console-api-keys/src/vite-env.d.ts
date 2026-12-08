/**
 * Vite worker imports used by the monaco code editor.
 *
 * The package does not depend on Vite's type packages, so it declares the
 * `?worker` module shape locally (the same shape `vite/client` publishes):
 * importing a worker URL yields its constructor.
 */
declare module "*?worker" {
  const workerConstructor: {
    new (options?: { name?: string }): Worker;
  };
  export default workerConstructor;
}
