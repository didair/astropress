export interface ContentCacheOptions {
  /** Seconds a value is served without question. */
  ttl: number;
  /** Seconds after `ttl` in which the old value is served while a new one is loaded. */
  staleFor: number;
  maxBytes: number;
  /** Changes whenever WordPress content changes. */
  readVersion: () => string;
  now?: () => number;
}

export interface RememberOptions<T> {
  /** Decides whether a loaded value may be shared with other visitors. */
  canShare: (value: T) => boolean;
  ttl?: number;
}

interface CacheEntry {
  text: string;
  size: number;
  freshUntil: number;
  staleUntil: number;
}

/**
 * Keeps what WordPress returned in memory, so visitors can be served without starting it.
 *
 * Everything is dropped as soon as the content version changes. Values are stored as JSON:
 * that gives them a known size, and callers can change what they receive without side effects.
 */
export class ContentCache {
  private readonly entries = new Map<string, CacheEntry>();
  /** Loads in progress. They resolve to undefined when the result may not be shared. */
  private readonly loading = new Map<string, Promise<string | undefined>>();
  private readonly options: ContentCacheOptions;
  private version: string;
  private size = 0;

  constructor(options: ContentCacheOptions) {
    this.options = options;
    this.version = options.readVersion();
  }

  /** Returns a stored value, also when it is due for a refresh. */
  get<T>(key: string): T | undefined {
    const entry = this.find(key);
    return entry && JSON.parse(entry.text) as T;
  }

  /** Returns the stored value, or loads it once for everyone who asks at the same time. */
  async remember<T>(key: string, load: () => Promise<T>, options: RememberOptions<T>): Promise<T> {
    const entry = this.find(key);

    if (entry) {
      if (entry.freshUntil < this.now() && !this.loading.has(key)) {
        this.load(key, load, options).catch((error) => {
          console.error(`Could not refresh cached WordPress content: ${error instanceof Error ? error.message : error}`);
        });
      }

      return JSON.parse(entry.text) as T;
    }

    const pending = this.loading.get(key);
    // Checked before any `await`, so requests arriving at the same moment do not all load.
    if (!pending) return this.load(key, load, options);

    const shared = await pending;
    return shared === undefined ? load() : JSON.parse(shared) as T;
  }

  private load<T>(key: string, load: () => Promise<T>, options: RememberOptions<T>): Promise<T> {
    const version = this.version;
    const result = load();
    const shared = result.then(
      (value) => (options.canShare(value) ? JSON.stringify(value) : undefined),
      () => undefined,
    );

    this.loading.set(key, shared);
    void shared.then((text) => {
      if (this.loading.get(key) === shared) this.loading.delete(key);

      // Content that changed during the load may be missing from the result.
      this.dropWhenChanged();
      if (text !== undefined && this.version === version) this.store(key, text, options.ttl ?? this.options.ttl);
    });

    return result;
  }

  private find(key: string): CacheEntry | undefined {
    this.dropWhenChanged();
    const entry = this.entries.get(key);

    if (!entry) return undefined;

    this.entries.delete(key);

    if (entry.staleUntil < this.now()) {
      this.size -= entry.size;
      return undefined;
    }

    // Moving the entry to the end keeps the least recently used one first.
    this.entries.set(key, entry);
    return entry;
  }

  private store(key: string, text: string, ttl: number): void {
    const size = (key.length + text.length) * 2;
    const freshUntil = this.now() + ttl * 1000;

    this.size += size - (this.entries.get(key)?.size ?? 0);
    this.entries.delete(key);
    this.entries.set(key, { text, size, freshUntil, staleUntil: freshUntil + this.options.staleFor * 1000 });

    for (const [oldestKey, oldest] of this.entries) {
      if (this.size <= this.options.maxBytes) break;
      this.entries.delete(oldestKey);
      this.size -= oldest.size;
    }
  }

  private dropWhenChanged(): void {
    const version = this.options.readVersion();

    if (version !== this.version) {
      this.version = version;
      this.entries.clear();
      this.loading.clear();
      this.size = 0;
    }
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }
}
