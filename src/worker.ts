import { search, type Options, type Result, type Start } from './engine.ts';
import { recorder } from './explore.ts';

self.onmessage = (e: MessageEvent<{ start: Start; opt: Options; ms: number }>) => {
  const { start, opt, ms } = e.data;
  try {
    const seen = recorder();
    const progressed = (progress: number, best: Result) =>
      self.postMessage({
        type: 'progress',
        progress,
        missing: best.missing,
        missingEpisodes: best.missingEpisodes,
        christmas: best.christmas,
      });
    const { result, tried } = search(start, opt, ms, 1, progressed, seen.add);
    self.postMessage({ type: 'done', result, tried, views: seen.finish(result) });
  } catch (err) {
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
