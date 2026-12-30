import { search, type Options, type Start } from './engine.ts';
self.onmessage = (e: MessageEvent<{ start: Start; opt: Options; ms: number }>) => {
  const { start, opt, ms } = e.data;
  try {
    const { result, tried } = search(start, opt, ms, 1, (progress, best) =>
      self.postMessage({
        type: 'progress',
        progress,
        missing: best.missing,
        missingEpisodes: best.missingEpisodes,
        christmas: best.christmas,
      }),
    );
    self.postMessage({ type: 'done', result, tried });
  } catch (err) {
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
