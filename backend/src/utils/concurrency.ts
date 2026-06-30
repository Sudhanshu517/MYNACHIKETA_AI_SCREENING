// Runs async tasks with a maximum concurrency limit.
// This prevents overwhelming external APIs (Gemini, resume downloads)
// when processing large batches of candidates.
export async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  task: (item: T) => Promise<void>
): Promise<void> {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (item !== undefined) {
        await task(item);
      }
    }
  });

  await Promise.all(workers);
}
