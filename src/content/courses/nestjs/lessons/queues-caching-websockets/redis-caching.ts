import type { Lesson } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: Caching with Redis                                                 */
/* -------------------------------------------------------------------------- */

const redisCaching: Lesson = {
  slug: "redis-caching",
  title: "Caching with Redis: cache-manager, Cache-Aside and Invalidation",
  level: "advanced",
  minutes: 50,
  summary: "Cache expensive reads with `@nestjs/cache-manager` backed by Redis through Keyv, apply cache-aside manually, invalidate correctly, protect against stampedes, and use Redis directly for rate limits, locks and pub/sub.",
  objectives: [
    "Configure `@nestjs/cache-manager` with cache-manager v6+ and a Redis store via `@keyv/redis`, using millisecond TTLs",
    "Use `CacheInterceptor`, `@CacheKey` and `@CacheTTL` and explain why only GET responses are cached and why per-user data must not be auto-cached",
    "Implement cache-aside with `CACHE_MANAGER` and pick an invalidation strategy (TTL, explicit delete, versioned keys)",
    "Prevent cache stampedes with single-flight loading and jittered TTLs",
    "Expose an ioredis client as a custom provider for rate limits, distributed locks (`SET NX PX`) and pub/sub",
  ],
  keyConcepts: ["Cache-aside", "TTL (milliseconds)", "cache-manager v6", "Keyv store", "@keyv/redis createKeyv", "CacheInterceptor", "@CacheKey / @CacheTTL", "CACHE_MANAGER", "Invalidation", "Versioned keys", "Cache stampede", "Single-flight", "TTL jitter", "SET NX PX lock", "Pub/sub"],

  what: `A **cache** stores the result of an expensive operation (a database query, a call to a pricing service) so later requests can reuse it. **Redis** is an in-memory data store shared by all instances of your API, which makes it the usual choice for a cache in a horizontally scaled service.

NestJS provides **\`@nestjs/cache-manager\`**, a thin module around the **cache-manager** library:

- \`CacheModule.register()\` / \`registerAsync()\` creates a cache and exposes it under the \`CACHE_MANAGER\` token, which you inject as \`Cache\` and use via \`get\`, \`set\`, \`del\`, \`wrap\`, \`clear\`.
- \`CacheInterceptor\` caches **GET** responses automatically, keyed by URL; \`@CacheKey()\` and \`@CacheTTL()\` override key and lifetime per handler.

> [!NOTE]
> **Changed in NestJS 11.** \`@nestjs/cache-manager\` v3 uses **cache-manager v6+**, which stores data through **Keyv** adapters. Old store packages such as \`cache-manager-redis-store\` and \`cache-manager-redis-yet\` no longer apply; configure \`stores: [createKeyv('redis://...')]\` from **\`@keyv/redis\`** instead. TTLs are in **milliseconds** (since cache-manager v5; v4 used seconds), and \`reset()\` was renamed \`clear()\`.`,

  why: `The product catalogue of the shop is read thousands of times per minute and changes a few times per day. Each \`GET /products/:id\` runs several joins (variants, stock, price rules). Without a cache:

- PostgreSQL CPU and connection pool usage grow linearly with traffic; a marketing email can saturate the database.
- Latency is bounded by the slowest query, not by network time.
- Expensive aggregate endpoints (bestsellers, category counts) recompute the same answer for every visitor.

A Redis cache answers repeated reads in well under a millisecond inside the data centre, shared by every API replica. The hard parts are the ones this lesson focuses on: **what** to cache (never one user's data under a shared key), **for how long**, how to **invalidate** when data changes, and what happens when a hot key expires and a thousand requests miss at once (a **stampede**).`,

  how: `**Cache-aside (lazy loading)** is the default pattern:

1. Compute a key from the inputs: \`product:42\`.
2. \`GET\` it from the cache. On a **hit**, return it.
3. On a **miss**, load from the database, \`SET\` it with a TTL, return it.
4. On writes, update the database, then **delete** (or overwrite) the key.

With \`@nestjs/cache-manager\`, \`cache.get(key)\` asks each configured Keyv store in order (a fast in-memory layer first, Redis second is a common two-tier setup); \`cache.set(key, value, ttlMs)\` writes to all stores. Keyv serialises values (JSON-like, so \`Date\` becomes a string and class instances lose their prototype) and \`@keyv/redis\` stores them with Redis \`SET key value PX ttl\`, so Redis itself expires the entry. Keys are namespaced by Keyv (\`keyv:product:42\` by default) to avoid collisions.

\`CacheInterceptor\` works at the HTTP layer: for a GET request it derives a key (the request URL by default, or \`@CacheKey\`), returns the cached body without calling the handler on a hit, and on a miss lets the handler run and stores its result with \`@CacheTTL\` or the module default.`,

  subtopics: [
    {
      title: "Configuring CacheModule with Redis (NestJS 11)",
      body: `Register the module globally with \`registerAsync\` so it can read configuration. \`stores\` is an array of Keyv instances, queried in order. A common setup is an in-process LRU (\`CacheableMemory\` from \`cacheable\`) in front of Redis: hot keys are served from memory, everything else from Redis. Keep the in-memory TTL short, because other replicas cannot invalidate your process memory.

The \`ttl\` option is the default lifetime in **milliseconds**. \`ttl: 60\` means 60 ms, a classic upgrade bug from cache-manager v4, where it meant 60 seconds.`,
      code: {
        language: "typescript",
        filename: "src/app.module.ts",
        code: `import { CacheModule } from "@nestjs/cache-manager";
import { createKeyv } from "@keyv/redis";
import { Keyv } from "keyv";
import { CacheableMemory } from "cacheable";

@Module({
  imports: [
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ttl: 60_000,                                                    // default: 60 s, in ms
        stores: [
          new Keyv({ store: new CacheableMemory({ ttl: 5_000, lruSize: 5_000 }) }),   // L1: per process
          createKeyv(config.getOrThrow<string>("REDIS_CACHE_URL")),                // L2: shared Redis
        ],
      }),
    }),
  ],
})
export class AppModule {}`,
      },
    },
    {
      title: "CacheInterceptor, @CacheKey and @CacheTTL",
      body: `Apply \`CacheInterceptor\` to a controller (\`@UseInterceptors(CacheInterceptor)\`) or globally (\`{ provide: APP_INTERCEPTOR, useClass: CacheInterceptor }\`). Rules to know:

- Only **GET** requests are cached; other methods pass through untouched.
- The default key is the request URL **including the query string**, so \`/products?page=1\` and \`/products?page=2\` are separate entries.
- \`@CacheTTL(30_000)\` sets the TTL (ms) for a handler; \`@CacheKey('bestsellers')\` uses a fixed key.
- Handlers using \`@Res()\` directly are not cached (the interceptor never sees the body).
- Override \`trackBy(context)\` in a subclass to customise the key, or return \`undefined\` to skip caching for a request.

> [!WARNING]
> The default key ignores the \`Authorization\` header and cookies. If \`GET /me/orders\` is auto-cached, the first user's orders are served to **everyone** who calls that URL for the next minute. Never put \`CacheInterceptor\` on user-specific endpoints unless \`trackBy\` includes the user id; prefer caching per-user data manually, or not at all.`,
      code: {
        language: "typescript",
        filename: "src/products/products.controller.ts",
        code: `@Controller("products")
@UseInterceptors(CacheInterceptor)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()                                    // key: "/products?category=keyboards&page=1"
  @CacheTTL(30_000)
  list(@Query() query: ListProductsDto) {
    return this.products.list(query);
  }

  @Get("bestsellers")
  @CacheKey("products:bestsellers")         // one entry for everybody
  @CacheTTL(5 * 60_000)
  bestsellers() {
    return this.products.bestsellers();
  }
}

// Customising the key: skip caching for authenticated requests
@Injectable()
export class PublicCacheInterceptor extends CacheInterceptor {
  protected trackBy(context: ExecutionContext): string | undefined {
    const req = context.switchToHttp().getRequest();
    if (req.headers.authorization) return undefined;      // never share per-user responses
    return super.trackBy(context);
  }
}`,
      },
    },
    {
      title: "Manual cache-aside with CACHE_MANAGER",
      body: `Interceptors cache HTTP responses; most real caching happens in **services**, where you control the key, can cache domain objects used by several endpoints, and can invalidate on writes. Inject \`CACHE_MANAGER\` and use \`get\`/\`set\`/\`del\`, or \`wrap(key, loader, ttl)\` which implements get-or-load in one call.

A miss resolves to an empty value (\`undefined\`, or \`null\` depending on the cache-manager/Keyv version), so test with \`!= null\` rather than a truthiness check (a cached \`0\` or \`""\` is a hit). If "not found" is itself worth caching (to stop repeated lookups for missing ids), wrap it: \`{ notFound: true }\`.`,
      code: {
        language: "typescript",
        filename: "src/products/products.service.ts",
        code: `import { CACHE_MANAGER } from "@nestjs/cache-manager";
import type { Cache } from "cache-manager";

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async findOne(id: string): Promise<ProductDto> {
    const key = \`product:\${id}\`;
    const cached = await this.cache.get<ProductDto>(key);
    if (cached != null) return cached;

    const product = await this.prisma.product.findUnique({ where: { id }, include: { variants: true } });
    if (!product) throw new NotFoundException();
    const dto = toProductDto(product);
    await this.cache.set(key, dto, 10 * 60_000);
    return dto;
  }

  async updatePrice(id: string, priceCents: number) {
    await this.prisma.product.update({ where: { id }, data: { priceCents } });
    await this.cache.del(\`product:\${id}\`);          // invalidate after the write commits
  }
}`,
      },
    },
    {
      title: "Invalidation strategies",
      body: `"There are only two hard things in Computer Science: cache invalidation and naming things." The options, from simplest to most precise:

| Strategy | How | Good for | Trade-off |
|---|---|---|---|
| **TTL only** | Entries expire after N ms | Data where some staleness is fine (bestsellers, counts) | Stale for up to the TTL |
| **Explicit delete** | \`del(key)\` after a write | Single entities (\`product:42\`) | You must know every key affected |
| **Write-through** | \`set(key, newValue)\` after a write | Hot entities read right after update | Race conditions between concurrent writers |
| **Versioned keys** | Embed a version: \`products:v17:list:page=1\`; bump \`v\` on any change | Lists/queries with unknown key sets | Old entries linger until TTL expires |

Always delete **after** the database transaction commits; deleting before allows a concurrent reader to re-cache the old value. Even then a small race remains (a reader loads the old row, the writer commits and deletes, the reader writes the stale value), which is why every cached entry should also have a TTL as a safety net. Avoid \`KEYS pattern*\` to find keys to delete: it blocks Redis while scanning the whole keyspace.`,
      code: {
        language: "typescript",
        filename: "src/products/catalog-cache.service.ts",
        code: `@Injectable()
export class CatalogCache {
  constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {}

  private async version(): Promise<number> {
    return (await this.cache.get<number>("catalog:version")) ?? 1;
  }

  async listKey(query: ListProductsDto) {
    return \`catalog:v\${await this.version()}:list:\${query.category ?? "all"}:\${query.page}\`;
  }

  // Called after any product write: every list key changes at once
  async invalidateLists() {
    await this.cache.set("catalog:version", (await this.version()) + 1, 0);   // ttl 0 = no expiry
  }
}`,
      },
    },
    {
      title: "Cache stampedes: single-flight and jitter",
      body: `A **stampede** (thundering herd, dog-piling) happens when a hot key expires and many concurrent requests all miss, all run the expensive query, and all write the same value. The database sees a spike exactly when the cache should be protecting it. Defences:

- **Single-flight (request coalescing)**: within one process, the first miss starts the load and stores the promise; concurrent misses for the same key await that promise. Across replicas, combine with a short Redis lock so only one instance recomputes while others serve the stale value or wait briefly.
- **TTL jitter**: entries written at the same time (after a deploy, a cache flush, a bulk import) expire at the same time. Add randomness, e.g. \`ttl * (0.9 + Math.random() * 0.2)\`, to spread expiries.
- **Early refresh**: refresh a value in the background when it is close to expiry (cache-manager v6's \`wrap\` supports a \`refreshThreshold\`), so readers keep getting the old value instead of missing.`,
      code: {
        language: "typescript",
        filename: "src/common/cache/single-flight.ts",
        code: `@Injectable()
export class CachedLoader {
  private readonly inFlight = new Map<string, Promise<unknown>>();
  constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {}

  async getOrLoad<T>(key: string, load: () => Promise<T>, ttlMs: number): Promise<T> {
    const hit = await this.cache.get<T>(key);
    if (hit != null) return hit;

    const pending = this.inFlight.get(key) as Promise<T> | undefined;
    if (pending) return pending;                                   // join the running load

    const promise = (async () => {
      const value = await load();
      const jittered = Math.round(ttlMs * (0.9 + Math.random() * 0.2));
      await this.cache.set(key, value, jittered);
      return value;
    })().finally(() => this.inFlight.delete(key));

    this.inFlight.set(key, promise);
    return promise;
  }
}`,
      },
    },
    {
      title: "Using Redis directly: a custom ioredis provider",
      body: `cache-manager is a key/value abstraction. For anything else Redis offers (atomic counters, sorted sets, Lua scripts, pub/sub) inject a real client. Register **ioredis** (or \`redis\`/node-redis) as a custom provider with a token, and close it on shutdown:

- **Rate limiting**: \`INCR rate:{ip}:{minute}\` + \`PEXPIRE\` in a \`MULTI\`, reject above the limit. (\`@nestjs/throttler\` can store its counters in Redis through a community storage adapter so limits are shared between replicas.)
- **Distributed locks**: \`SET lock:key <random token> NX PX 30000\` returns \`OK\` only for one caller. Release with a Lua script that deletes only if the value is still your token, so you never delete a lock another instance acquired after yours expired.
- **Pub/sub**: \`PUBLISH channel msg\` / \`SUBSCRIBE channel\`. A subscribed connection cannot run other commands, so use \`redis.duplicate()\` for subscribers. Messages are fire-and-forget: offline subscribers miss them (use Redis Streams or a queue when delivery matters).`,
      code: {
        language: "typescript",
        filename: "src/redis/redis.module.ts",
        code: `import Redis from "ioredis";

export const REDIS = Symbol("REDIS");

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new Redis(config.getOrThrow<string>("REDIS_URL"), { lazyConnect: false }),
    },
  ],
  exports: [REDIS],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}
  async onApplicationShutdown() {
    await this.redis.quit();
  }
}`,
      },
    },
  ],

  syntax: {
    body: "The cache API surface in NestJS 11 (all TTLs in milliseconds).",
    code: {
      language: "typescript",
      code: `// Module
CacheModule.registerAsync({ isGlobal: true, useFactory: () => ({ ttl: 60_000, stores: [createKeyv("redis://localhost:6379")] }) });

// Automatic response caching (GET only)
@UseInterceptors(CacheInterceptor)       // or APP_INTERCEPTOR
@CacheKey("products:bestsellers")         // fixed key
@CacheTTL(30_000)                         // per-handler TTL in ms

// Manual
constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {}
await this.cache.get<T>(key);             // value, or empty on a miss
await this.cache.set(key, value, ttlMs);  // ttlMs optional, 0 = no expiry
await this.cache.del(key);
await this.cache.wrap(key, () => loadFromDb(), ttlMs);   // get-or-load
await this.cache.clear();                 // was reset() before cache-manager v6

// Redis primitives through ioredis
await redis.set(\`lock:\${name}\`, token, "PX", 30_000, "NX");   // "OK" | null
await redis.multi().incr(key).pexpire(key, 60_000).exec();`,
    },
  },

  examples: [
    {
      id: "cache-aside-ttl",
      title: "Cache-aside with TTL and explicit invalidation (injected clock)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny TTL cache. The clock is injected so expiry is deterministic.
function createCache(clock) {
  const store = new Map();
  return {
    get(key) {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= clock.now) {      // Redis does this for you with PX
        store.delete(key);
        return undefined;
      }
      return entry.value;
    },
    set(key, value, ttlMs) {
      store.set(key, { value, expiresAt: clock.now + ttlMs });
    },
    del(key) {
      store.delete(key);
    },
  };
}

const clock = { now: 0 };
const cache = createCache(clock);
let dbQueries = 0;
const db = {
  async findProduct(id) {
    dbQueries++;
    return { id, name: "Mechanical keyboard", priceCents: 8999 };
  },
};

async function getProduct(id) {
  const key = "product:" + id;
  const hit = cache.get(key);
  if (hit !== undefined) return "cache";
  const product = await db.findProduct(id);
  cache.set(key, product, 60000);              // 60 s, in milliseconds
  return "db";
}

console.log(await getProduct("p1"));   // t = 0 s: miss
clock.now = 30000;
console.log(await getProduct("p1"));   // t = 30 s: hit
clock.now = 60000;
console.log(await getProduct("p1"));   // t = 60 s: expired -> miss
cache.del("product:p1");              // price updated -> invalidate
console.log(await getProduct("p1"));
console.log("db queries:", dbQueries);`,
      expectedOutput: `db
cache
db
db
db queries: 3`,
      explanation: "The read path checks the cache, falls back to the database and populates the cache. Expiry (TTL) bounds staleness automatically; `del` after a write removes stale data immediately. The clock is a parameter so the behaviour is testable without waiting, the same reason you inject time in real services.",
    },
    {
      id: "single-flight",
      title: "Single-flight: 100 concurrent misses, one database query",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function singleFlight() {
  const inFlight = new Map();
  return function run(key, fn) {
    if (inFlight.has(key)) return inFlight.get(key);         // join the running call
    const promise = Promise.resolve()
      .then(fn)
      .finally(() => inFlight.delete(key));                  // forget it once settled
    inFlight.set(key, promise);
    return promise;
  };
}

let dbQueries = 0;
async function loadBestsellers() {
  dbQueries++;
  await new Promise((resolve) => setTimeout(resolve, 10));   // slow aggregate query
  return ["p1", "p7", "p3"];
}

const sf = singleFlight();
// The cached entry just expired and 100 requests arrive at once
const results = await Promise.all(
  Array.from({ length: 100 }, () => sf("bestsellers", loadBestsellers)),
);
console.log("queries with single-flight:", dbQueries);
console.log(results[0], results[99] === results[0]);

await sf("bestsellers", loadBestsellers);
console.log("next miss after settle:", dbQueries);`,
      expectedOutput: `queries with single-flight: 1
[ 'p1', 'p7', 'p3' ] true
next miss after settle: 2`,
      explanation: "All 100 callers receive the same promise, so the database runs the aggregate once instead of 100 times, and every caller gets the identical array. The entry is removed in `finally`, so failures are not remembered and a later miss loads again. This protects one process; with ten replicas you can still get ten queries, which is acceptable or can be reduced further with a short Redis lock.",
    },
    {
      id: "products-service-cache",
      title: "Product service with cache-aside, versioned list keys and invalidation",
      level: "advanced",
      language: "typescript",
      filename: "src/products/products.service.ts",
      code: `@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    private readonly loader: CachedLoader,               // single-flight + jitter (see subtopic)
  ) {}

  findOne(id: string) {
    return this.loader.getOrLoad(\`product:\${id}\`, async () => {
      const p = await this.prisma.product.findUnique({ where: { id } });
      return p ? toProductDto(p) : { notFound: true };   // negative caching, short TTL below
    }, 10 * 60_000);
  }

  async list(query: ListProductsDto) {
    const version = (await this.cache.get<number>("catalog:version")) ?? 1;
    const key = \`catalog:v\${version}:list:\${query.category ?? "all"}:\${query.page}:\${query.pageSize}\`;
    return this.loader.getOrLoad(key, () => this.queryList(query), 2 * 60_000);
  }

  async update(id: string, dto: UpdateProductDto) {
    const product = await this.prisma.product.update({ where: { id }, data: dto });
    // After commit: drop the entity, and make every list key obsolete at once
    await Promise.all([
      this.cache.del(\`product:\${id}\`),
      this.bumpCatalogVersion(),
    ]);
    return toProductDto(product);
  }

  private async bumpCatalogVersion() {
    const v = (await this.cache.get<number>("catalog:version")) ?? 1;
    await this.cache.set("catalog:version", v + 1, 0);
  }
}`,
      explanation: "Entities use explicit deletion because their key is known. Lists depend on many query parameters, so instead of hunting keys the service bumps a version number embedded in every list key; old entries become unreachable and expire through their TTL. In a write-heavy system the read-modify-write of the version is racy; there you would use Redis `INCR` through the ioredis provider instead.",
    },
    {
      id: "redis-primitives",
      title: "Real-world: rate limiting and a distributed lock with ioredis",
      level: "real-world",
      language: "typescript",
      filename: "src/redis/redis-primitives.service.ts",
      code: `import { randomUUID } from "node:crypto";

const RELEASE_SCRIPT = \`
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
end
return 0\`;

@Injectable()
export class RedisPrimitives {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  /** Fixed-window limiter: max N requests per window per key. */
  async allow(key: string, limit: number, windowMs: number): Promise<boolean> {
    const bucket = Math.floor(Date.now() / windowMs);
    const redisKey = \`rate:\${key}:\${bucket}\`;
    const [[, count]] = (await this.redis.multi().incr(redisKey).pexpire(redisKey, windowMs).exec()) as [[null, number]];
    return count <= limit;
  }

  /** Run fn only if this instance acquires the lock (others skip). */
  async withLock<T>(name: string, ttlMs: number, fn: () => Promise<T>): Promise<T | null> {
    const token = randomUUID();
    const acquired = await this.redis.set(\`lock:\${name}\`, token, "PX", ttlMs, "NX");
    if (acquired !== "OK") return null;                 // someone else holds it
    try {
      return await fn();
    } finally {
      await this.redis.eval(RELEASE_SCRIPT, 1, \`lock:\${name}\`, token);   // delete only our own lock
    }
  }
}

// Usage: a cron that must run on one replica only
@Cron(CronExpression.EVERY_5_MINUTES)
async reconcilePayments() {
  await this.redisPrimitives.withLock("reconcile-payments", 4 * 60_000, () => this.payments.reconcile());
}`,
      explanation: "`SET ... NX PX` is atomic: only one client creates the key, and the TTL guarantees the lock disappears if the holder crashes. The random token plus the Lua compare-and-delete prevents releasing a lock that expired and was taken by another instance. This is a *best-effort* lock suitable for avoiding duplicate work; for correctness-critical mutual exclusion also use fencing (e.g. a database condition), because a paused process can outlive its TTL.",
    },
  ],

  visualization: {
    id: "redis-cache-aside",
    caption: "Step through a read that misses (application → Redis miss → database → write back to Redis) and one that hits. Then perform a write and observe why the key must be deleted or overwritten: otherwise the next read returns the stale value until the TTL expires.",
  },

  internals: `### Layers inside \`@nestjs/cache-manager\`

\`CacheModule\` builds a cache-manager instance with \`createCache({ stores, ttl, ... })\` and registers it under \`CACHE_MANAGER\`. cache-manager v6 is built on **Keyv**: each store is a \`Keyv\` instance wrapping an adapter (\`@keyv/redis\`, in-memory \`CacheableMemory\`, \`@keyv/valkey\`...). On \`get\`, stores are checked in order and the first hit is returned. On \`set\`, all stores are written. Keyv serialises values (via JSON-compatible serialisation) and prefixes keys with a namespace, so in \`redis-cli\` you see keys like \`keyv:product:42\`.

### What \`CacheInterceptor\` does per request

1. \`trackBy(context)\` returns a key: \`@CacheKey\` metadata if present; otherwise, if the request is an HTTP GET, \`httpAdapter.getRequestUrl(request)\` (path + query); otherwise \`undefined\` → no caching.
2. \`await cache.get(key)\`: on a hit, it returns \`of(value)\` and the handler **never runs** (so guards still run, because they come before interceptors, but your service does not).
3. On a miss it pipes the handler's observable through \`tap\` to \`cache.set(key, response, ttl)\` where \`ttl\` comes from \`@CacheTTL\` metadata or the module default. Cache errors are logged, not thrown, so a Redis outage degrades to "no cache" instead of failing requests.

### Redis expiry and memory

Redis removes expired keys lazily (when accessed) and with a periodic active sampling cycle, so memory is reclaimed gradually. When \`maxmemory\` is reached, the eviction policy decides what to drop. For a **cache** instance use \`allkeys-lru\` or \`allkeys-lfu\`; this is the opposite of the queue instance from the previous lesson, which must use \`noeviction\`. That difference is the strongest reason to run cache and queue data on separate Redis instances.`,

  mistakes: [
    {
      title: "Treating TTLs as seconds",
      explanation: "Since cache-manager v5 (and therefore in NestJS 10+ and 11), TTLs are in milliseconds. Code ported from older tutorials caches for 60 ms instead of 60 s and the cache looks like it does not work.",
      wrong: { language: "typescript", code: `await this.cache.set("product:42", dto, 600);   // 0.6 seconds` },
      right: { language: "typescript", code: `await this.cache.set("product:42", dto, 10 * 60_000);   // 10 minutes` },
    },
    {
      title: "Auto-caching per-user endpoints",
      explanation: "`CacheInterceptor` keys on the URL only. A globally registered interceptor caches `GET /me/orders` for whoever calls first and serves it to everyone else: a data leak. Exclude user-specific routes, override `trackBy`, or cache manually with the user id in the key.",
      wrong: {
        language: "typescript",
        code: `{ provide: APP_INTERCEPTOR, useClass: CacheInterceptor }   // global

@Get("me/orders")
myOrders(@CurrentUser() user: AuthUser) { return this.orders.forUser(user.id); }`,
      },
      right: {
        language: "typescript",
        code: `@Get("me/orders")
myOrders(@CurrentUser() user: AuthUser) {
  return this.loader.getOrLoad(\`orders:user:\${user.id}:recent\`, () => this.orders.forUser(user.id), 15_000);
}`,
      },
    },
    {
      title: "Invalidating before the write commits",
      explanation: "Deleting the key and then updating the database lets a concurrent read re-populate the cache with the old row in between. Delete after the transaction commits (and keep a TTL as a safety net for the remaining race).",
      wrong: {
        language: "typescript",
        code: `await this.cache.del(\`product:\${id}\`);
await this.prisma.product.update({ where: { id }, data });   // a reader may cache the old row now`,
      },
      right: {
        language: "typescript",
        code: `await this.prisma.product.update({ where: { id }, data });
await this.cache.del(\`product:\${id}\`);`,
      },
    },
    {
      title: "Using KEYS to invalidate by pattern",
      explanation: "`KEYS product:*` is O(N) over the whole keyspace and blocks Redis (single-threaded command execution) while it runs, stalling every client. Use versioned keys, Redis sets that track related keys, or `SCAN` in background maintenance tasks only.",
    },
    {
      title: "Caching values that do not survive serialisation",
      explanation: "Values go through serialisation into Redis. Prisma `Decimal`, `Date`, `BigInt`, `Map` and class instances with methods come back as strings, plain objects or fail to serialise. Cache plain DTOs with explicit types (amounts in integer cents, dates as ISO strings).",
    },
  ],

  bestPractices: [
    "Cache read-heavy, expensive, rarely changing data; measure the hit ratio and remove caches that do not pay off.",
    "Put a TTL on every entry, even ones you invalidate explicitly, and add jitter to TTLs of keys written in bulk.",
    "Invalidate after the database write commits; use versioned keys for lists and query results.",
    "Never auto-cache user-specific responses; include the user or tenant id in keys you build manually.",
    "Protect hot keys from stampedes with single-flight loading (and a Redis lock across replicas when the load is very expensive).",
    "Use clear, namespaced keys (`product:42`, `catalog:v17:list:...`) and cache plain serialisable DTOs.",
    "Treat the cache as optional: a Redis outage should degrade to slower responses, not errors.",
    "Run cache Redis (`allkeys-lru`) separately from queue Redis (`noeviction`).",
  ],

  interview: [
    {
      question: "Explain the cache-aside pattern and its main consistency risk.",
      answer: "The application reads from the cache, falls back to the database on a miss and writes the result into the cache with a TTL; on writes it updates the database and deletes the key. The risk is serving stale data: between a write and the invalidation, or due to a race where a slow reader loads an old row and writes it to the cache after the writer's delete. Mitigations are deleting after commit, short TTLs as a safety net, versioned keys, and for critical data not caching at all or caching with change-data-capture-driven invalidation.",
      level: "intermediate",
    },
    {
      question: "What changed in caching for NestJS 11?",
      answer: "`@nestjs/cache-manager` v3 targets cache-manager v6+, which uses Keyv as its storage abstraction. Instead of store packages like `cache-manager-redis-store`, you pass `stores: [createKeyv(redisUrl)]` from `@keyv/redis` (multiple stores form tiers). TTLs remain in milliseconds (the seconds→milliseconds change happened in cache-manager v5), `reset()` became `clear()`, and the API is promise-based throughout.",
      level: "intermediate",
    },
    {
      question: "What is a cache stampede and how do you prevent it?",
      answer: "When a popular key expires, many concurrent requests miss simultaneously and all recompute the value, overloading the database. Prevent it with single-flight/request coalescing (one load per key per process, others await it), a distributed lock so one instance recomputes, early/background refresh before expiry, serving stale-while-revalidate, and jittered TTLs so many keys do not expire at the same instant.",
      level: "advanced",
    },
    {
      question: "How do you implement a distributed lock with Redis, and what are its limits?",
      answer: "`SET lock:name <unique token> NX PX <ttl>` acquires atomically only if the key is absent, with automatic expiry if the holder dies. Release with a Lua script that deletes only if the stored token matches yours. Limits: if the holder pauses (GC, network partition) longer than the TTL, another client acquires the lock and both run; a single Redis primary can lose the lock on failover. Use it to avoid duplicate work, and for correctness add fencing tokens or database-level constraints.",
      level: "advanced",
    },
    {
      question: "Why is `CacheInterceptor` dangerous on authenticated endpoints?",
      answer: "Its default key is just the request URL. Two users requesting `/me/profile` share one key, so the first response is served to everyone until the TTL expires. Either exclude such routes, override `trackBy` to include the user id (or return `undefined` to skip), or cache per-user data explicitly in the service.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "catalog-cache",
      title: "Cache-aside with TTL and versioned invalidation",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createCatalogCache(clock, load)` that caches product lists per category. `clock.now` is the current time in ms; `load(category)` is an async database query.\n\nReturn an object with:\n- `list(category)`: async; returns the cached list if present and not expired, otherwise calls `load(category)`, caches the result for **60000 ms** and returns it. An entry written at time `t` is valid while `clock.now < t + 60000`.\n- `invalidateAll()`: makes every cached list obsolete at once by bumping a version number that is part of each key (`\"catalog:v\" + version + \":\" + category`).",
      requirements: [
        "Keys include a version number and the category",
        "TTL of 60000 ms using the injected clock",
        "`invalidateAll` must not iterate over or delete keys",
        "Different categories are cached independently",
      ],
      input: `const clock = { now: 0 };
const c = createCatalogCache(clock, async (cat) => [cat + "-1"]);
await c.list("kb"); await c.list("kb");`,
      expectedOutput: "`load` is called once; both calls return `[\"kb-1\"]`.",
      starter: `function createCatalogCache(clock, load) {
  const store = new Map();
  return {
    async list(category) {
      return load(category);
    },
    invalidateAll() {},
  };
}
`,
      hints: [
        "Keep `let version = 1` and build the key from it on every call.",
        "Store `{ value, expiresAt: clock.now + 60000 }` and treat `clock.now >= expiresAt` as a miss.",
        "`invalidateAll` only needs `version++`: old keys are simply never read again.",
      ],
      tests: [
        { description: "second read is a hit", call: `(async () => { const clock = { now: 0 }; let n = 0; const c = createCatalogCache(clock, async (cat) => { n++; return [cat + "-1"]; }); await c.list("kb"); const r = await c.list("kb"); return [r, n]; })()`, expected: [["kb-1"], 1] },
        { description: "still valid just before the TTL", call: `(async () => { const clock = { now: 0 }; let n = 0; const c = createCatalogCache(clock, async () => { n++; return []; }); await c.list("kb"); clock.now = 59999; await c.list("kb"); return n; })()`, expected: 1 },
        { description: "expired at the TTL", call: `(async () => { const clock = { now: 0 }; let n = 0; const c = createCatalogCache(clock, async () => { n++; return []; }); await c.list("kb"); clock.now = 60000; await c.list("kb"); return n; })()`, expected: 2 },
        { description: "invalidateAll forces reloads for every category", call: `(async () => { const clock = { now: 0 }; let n = 0; const c = createCatalogCache(clock, async () => { n++; return []; }); await c.list("kb"); await c.list("mice"); c.invalidateAll(); await c.list("kb"); await c.list("mice"); await c.list("kb"); return n; })()`, expected: 4 },
        { description: "categories are cached separately", call: `(async () => { const clock = { now: 0 }; const c = createCatalogCache(clock, async (cat) => [cat]); const a = await c.list("kb"); const b = await c.list("mice"); return [a, b]; })()`, expected: [["kb"], ["mice"]], hidden: true },
      ],
      solution: `function createCatalogCache(clock, load) {
  const store = new Map();
  let version = 1;
  return {
    async list(category) {
      const key = "catalog:v" + version + ":" + category;
      const entry = store.get(key);
      if (entry && clock.now < entry.expiresAt) return entry.value;
      const value = await load(category);
      store.set(key, { value, expiresAt: clock.now + 60000 });
      return value;
    },
    invalidateAll() {
      version++;
    },
  };
}`,
      explanation: "This is cache-aside with two invalidation mechanisms: the TTL bounds staleness, and the version embedded in the key invalidates an unknown set of keys in O(1). In Redis the version would itself be a key incremented with `INCR`, and the orphaned old entries are cleaned up by their TTL (or by LRU eviction).",
    },
    {
      kind: "code",
      id: "coalescing-loader",
      title: "A stampede-proof loader: cache-aside plus single-flight",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createLoader(clock, load, ttlMs)` returning `{ get(key) }`. `get` is async and:\n\n- returns a cached value if it is still valid (`clock.now < expiresAt`);\n- otherwise calls `load(key)`, caches the result for `ttlMs` (relative to `clock.now` when the load **finishes**), and returns it;\n- if several `get(key)` calls miss concurrently, only **one** `load(key)` runs and all callers receive its result;\n- if `load` rejects, all concurrent callers receive the rejection, nothing is cached, and the next `get` tries again.",
      requirements: [
        "Cache hits never call `load`",
        "Concurrent misses for the same key share one load",
        "Different keys load independently",
        "Errors are propagated and not cached",
      ],
      input: `await Promise.all([loader.get("p1"), loader.get("p1"), loader.get("p1")])`,
      expectedOutput: "Three identical results from a single `load(\"p1\")` call.",
      starter: `function createLoader(clock, load, ttlMs) {
  const cache = new Map();
  return {
    async get(key) {
      const entry = cache.get(key);
      if (entry && clock.now < entry.expiresAt) return entry.value;
      const value = await load(key);
      cache.set(key, { value, expiresAt: clock.now + ttlMs });
      return value;
    },
  };
}
`,
      hints: [
        "The starter is correct cache-aside but every concurrent miss calls `load`. Add a second map for in-flight promises.",
        "Before calling `load`, check the in-flight map and return the existing promise if there is one.",
        "Create the promise so that it writes the cache on success, and remove the in-flight entry in `.finally()` for both success and failure.",
      ],
      tests: [
        { description: "concurrent misses share one load", call: `(async () => { const clock = { now: 0 }; let n = 0; const l = createLoader(clock, async (k) => { n++; await new Promise((r) => setTimeout(r, 5)); return k + "!"; }, 1000); const r = await Promise.all([l.get("p1"), l.get("p1"), l.get("p1")]); return [r, n]; })()`, expected: [["p1!", "p1!", "p1!"], 1] },
        { description: "hits after loading", call: `(async () => { const clock = { now: 0 }; let n = 0; const l = createLoader(clock, async () => ++n, 1000); await l.get("a"); clock.now = 999; return [await l.get("a"), n]; })()`, expected: [1, 1] },
        { description: "reloads after expiry", call: `(async () => { const clock = { now: 0 }; let n = 0; const l = createLoader(clock, async () => ++n, 1000); await l.get("a"); clock.now = 1000; return await l.get("a"); })()`, expected: 2 },
        { description: "errors reach every waiter and are not cached", call: `(async () => { const clock = { now: 0 }; let n = 0; const l = createLoader(clock, async () => { n++; await new Promise((r) => setTimeout(r, 5)); if (n === 1) throw new Error("db down"); return "ok"; }, 1000); const r = await Promise.allSettled([l.get("k"), l.get("k")]); const after = await l.get("k"); return [r.map((x) => x.status), after, n]; })()`, expected: [["rejected", "rejected"], "ok", 2] },
        { description: "different keys load independently", call: `(async () => { const clock = { now: 0 }; let n = 0; const l = createLoader(clock, async (k) => { n++; return k; }, 1000); await Promise.all([l.get("a"), l.get("b"), l.get("a")]); return n; })()`, expected: 2, hidden: true },
      ],
      solution: `function createLoader(clock, load, ttlMs) {
  const cache = new Map();
  const inFlight = new Map();
  return {
    async get(key) {
      const entry = cache.get(key);
      if (entry && clock.now < entry.expiresAt) return entry.value;
      if (inFlight.has(key)) return inFlight.get(key);
      const promise = Promise.resolve()
        .then(() => load(key))
        .then((value) => {
          cache.set(key, { value, expiresAt: clock.now + ttlMs });
          return value;
        })
        .finally(() => inFlight.delete(key));
      inFlight.set(key, promise);
      return promise;
    },
  };
}`,
      explanation: "The in-flight map turns N concurrent misses into one load, which is exactly what protects the database when a hot key expires. Removing the entry in `finally` ensures a failed load is not memoised and a later request retries. In a Nest service the `cache` map is Redis via `CACHE_MANAGER`, while the in-flight map stays in process memory because promises cannot be shared between processes.",
    },
  ],

  quiz: [
    {
      id: "q-ttl-units",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "In NestJS 11 with `@nestjs/cache-manager`, how long does `await cache.set('k', v, 300)` keep the entry?",
      options: ["300 seconds", "300 milliseconds", "300 minutes", "Forever"],
      answer: 1,
      optionNotes: ["That was the cache-manager v4 behaviour.", null, null, "Only `0` (or no default TTL) means no expiry."],
      explanation: "TTLs are in milliseconds since cache-manager v5. Use `5 * 60_000` for five minutes.",
    },
    {
      id: "q-interceptor-methods",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`CacheInterceptor` caches the responses of POST and PUT requests as well as GET requests.",
      answer: false,
      explanation: "Only GET requests are cached (unless `@CacheKey` is set explicitly). Mutations must never be served from a cache.",
    },
    {
      id: "q-user-leak",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After adding `CacheInterceptor` globally, customers report seeing someone else's orders on the \"My orders\" page. Why?",
      code: {
        language: "typescript",
        code: `@Get("me/orders")
myOrders(@CurrentUser() user: AuthUser) {
  return this.orders.findForUser(user.id);
}`,
      },
      options: [
        "The guard runs after the interceptor",
        "The cache key is the URL `/me/orders`, identical for every user",
        "Redis is not thread-safe",
        "`@CurrentUser()` is evaluated once at startup",
      ],
      answer: 1,
      optionNotes: ["Guards run before interceptors; authentication still happens.", null, "Redis executes commands sequentially; this is a keying bug.", "Param decorators are evaluated per request."],
      explanation: "The default `trackBy` uses only the URL. The first user's response is cached and served to everyone. Exclude per-user routes or include the user id in the key.",
    },
    {
      id: "q-stampede-defences",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which techniques reduce cache stampedes? (Select all that apply)",
      options: ["Single-flight / request coalescing", "Adding random jitter to TTLs", "Lowering all TTLs to 1 second", "Refreshing hot keys before they expire"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Shorter TTLs cause more frequent misses and more stampedes.", null],
      explanation: "Coalescing collapses concurrent misses, jitter spreads expiries over time, and early refresh avoids the miss entirely.",
    },
    {
      id: "q-lock-command",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the Redis command that acquires a lock for 30 seconds only if nobody holds it: `SET lock:report <token> ___ 30000 NX`",
      accepted: ["PX"],
      explanation: "`PX` sets the expiry in milliseconds (`EX` would be seconds) and `NX` sets the key only if it does not exist. Together they acquire an expiring lock atomically.",
    },
    {
      id: "q-invalidation-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "`GET /products` is cached per combination of category, page, page size and sort. When any product changes, all these lists may be wrong. What is the most practical invalidation strategy?",
      options: [
        "Run `KEYS catalog:*` and delete the results",
        "Embed a catalogue version in every list key and increment it on change",
        "Disable the TTL so entries never expire",
        "Cache only page 1",
      ],
      answer: 1,
      optionNotes: ["`KEYS` blocks Redis while scanning the whole keyspace.", null, "Without a TTL stale entries live forever.", "Does not solve staleness for page 1."],
      explanation: "Versioned keys invalidate an unknown number of keys in O(1); old entries expire via their TTL.",
    },
  ],

  recap: [
    "NestJS 11: `@nestjs/cache-manager` + cache-manager v6 + Keyv stores (`createKeyv` from `@keyv/redis`); TTLs in milliseconds.",
    "`CacheInterceptor` caches GET responses by URL; `@CacheKey`/`@CacheTTL` customise; never auto-cache per-user data.",
    "Cache-aside: get → miss → load → set with TTL; invalidate after commit with `del`, or use versioned keys for lists.",
    "Stampedes: single-flight, jittered TTLs, early refresh, locks across replicas.",
    "Use ioredis directly (custom provider) for counters, `SET NX PX` locks and pub/sub; keep cache and queue Redis separate.",
  ],

  flashcards: [
    { id: "fc-rc-store", kind: "syntax", front: "Redis store for `CacheModule` in NestJS 11?", back: "`stores: [createKeyv('redis://host:6379')]` with `createKeyv` from `@keyv/redis`." },
    { id: "fc-rc-ttl", kind: "mistake", front: "Unit of cache-manager TTLs since v5?", back: "Milliseconds. `ttl: 60` is 60 ms, not a minute." },
    { id: "fc-rc-aside", kind: "definition", front: "Cache-aside?", back: "The application checks the cache, loads from the source on a miss, writes the result to the cache, and invalidates on writes." },
    { id: "fc-rc-stampede", kind: "concept", front: "Cache stampede?", back: "Many concurrent misses on an expired hot key all hitting the database. Fix with single-flight, jitter, early refresh, locks." },
    { id: "fc-rc-lock", kind: "syntax", front: "Acquire a Redis lock?", back: "`SET lock:name token NX PX 30000`; release with a Lua compare-and-delete on the token." },
    { id: "fc-rc-version", kind: "concept", front: "Versioned keys?", back: "Embed a version in keys (`catalog:v17:...`); incrementing it invalidates every related key at once." },
  ],

  references: [
    { label: "NestJS: Caching", url: "https://docs.nestjs.com/techniques/caching" },
    { label: "NestJS 11 migration guide (cache-manager v6)", url: "https://docs.nestjs.com/migration-guide" },
    { label: "cache-manager (cacheable monorepo)", url: "https://github.com/jaredwray/cacheable/tree/main/packages/cache-manager" },
    { label: "Keyv: @keyv/redis", url: "https://keyv.org/docs/storage-adapters/redis" },
    { label: "Redis: SET command (NX, PX)", url: "https://redis.io/docs/latest/commands/set/" },
    { label: "Redis: Distributed locks", url: "https://redis.io/docs/latest/develop/use/patterns/distributed-locks/" },
  ],
};

export default redisCaching;
