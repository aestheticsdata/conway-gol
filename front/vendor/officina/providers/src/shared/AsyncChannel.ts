// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
// A one-reader async queue: the worker's messages are pushed in as they arrive, the gateway's
// consumer pulls them with `for await`. Ends cleanly or with an error.
export class AsyncChannel<T> implements AsyncIterable<T> {
  private readonly items: T[] = [];
  private readonly waiters: ((result: IteratorResult<T>) => void)[] = [];
  private readonly failures: ((error: unknown) => void)[] = [];
  private ended = false;
  private error: unknown;

  public push(item: T) {
    const waiter = this.waiters.shift();
    this.failures.shift();
    if (waiter) waiter({ value: item, done: false });
    else this.items.push(item);
  }

  public end() {
    this.ended = true;
    this.flush();
  }

  public fail(error: unknown) {
    this.error = error ?? new Error("channel failed");
    this.ended = true;
    this.flush();
  }

  public [Symbol.asyncIterator](): AsyncIterator<T> {
    return { next: () => this.next() };
  }

  private next(): Promise<IteratorResult<T>> {
    const item = this.items.shift();
    if (item !== undefined) return Promise.resolve({ value: item, done: false });
    if (this.error) return Promise.reject(this.error);
    if (this.ended) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve, reject) => {
      this.waiters.push(resolve);
      this.failures.push(reject);
    });
  }

  private flush() {
    while (this.waiters.length > 0) {
      const resolve = this.waiters.shift();
      const reject = this.failures.shift();
      if (this.error) reject?.(this.error);
      else resolve?.({ value: undefined, done: true });
    }
  }
}
