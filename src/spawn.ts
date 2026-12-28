// Defined only by the single-file build, where there is no worker.js to load.
declare const WORKER_SOURCE: string | undefined;

export function startWorker(): Worker {
  if (typeof WORKER_SOURCE === 'string')
    return new Worker(URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' })));
  return new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
}
