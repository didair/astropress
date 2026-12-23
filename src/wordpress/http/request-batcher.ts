export interface RequestBatcherOptions<Input, Output> {
  /** Resolves all inputs at once. Results must be in the same order as the inputs. */
  dispatch: (inputs: Input[]) => Promise<Output[]>;
  keyOf: (input: Input) => string;
  maxBatchSize?: number;
}

interface PendingRequest<Input, Output> {
  input: Input;
  resolve: (output: Output) => void;
  reject: (error: unknown) => void;
}

/**
 * Combines requests made at the same moment and answers repeated ones from memory.
 *
 * Create one per page request: results are kept for as long as the batcher lives.
 */
export class RequestBatcher<Input, Output> {
  private readonly results = new Map<string, Promise<Output>>();
  private queue: PendingRequest<Input, Output>[] = [];
  private readonly options: RequestBatcherOptions<Input, Output>;

  constructor(options: RequestBatcherOptions<Input, Output>) {
    this.options = options;
  }

  load(input: Input): Promise<Output> {
    const key = this.options.keyOf(input);
    const known = this.results.get(key);

    if (known) return known;

    const result = new Promise<Output>((resolve, reject) => {
      // setImmediate runs after all pending promise callbacks, so components that start
      // rendering together end up in the same batch without adding a waiting time.
      if (this.queue.length === 0) setImmediate(() => this.flush());
      this.queue.push({ input, resolve, reject });
    });

    this.results.set(key, result);
    // A failed read may be retried, for example by a component with its own fallback.
    result.catch(() => this.results.delete(key));
    return result;
  }

  has(input: Input): boolean {
    return this.results.has(this.options.keyOf(input));
  }

  prime(input: Input, output: Output): void {
    this.results.set(this.options.keyOf(input), Promise.resolve(output));
  }

  private flush(): void {
    const pending = this.queue;
    const size = this.options.maxBatchSize ?? pending.length;
    this.queue = [];

    for (let start = 0; start < pending.length; start += size) {
      void this.dispatch(pending.slice(start, start + size));
    }
  }

  private async dispatch(batch: PendingRequest<Input, Output>[]): Promise<void> {
    try {
      const outputs = await this.options.dispatch(batch.map(({ input }) => input));

      if (outputs.length !== batch.length) {
        throw new Error(`Expected ${batch.length} batched results from WordPress, received ${outputs.length}.`);
      }

      batch.forEach(({ resolve }, index) => resolve(outputs[index]!));
    } catch (error) {
      batch.forEach(({ reject }) => reject(error));
    }
  }
}
