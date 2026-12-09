# Redis course: curriculum coverage

`task.md` lists Redis only as a course name (line 22) and a database topic (line 881), so this map
uses the course's own `objectives` and `applications` in `index.ts` as the curriculum and points
each one to the module and lesson that teaches it.

Format: `NN module-slug` → `lesson-slug` (subtopic, where useful).

## Modules and lessons

| # | Module | Lessons |
|---|---|---|
| 01 | `redis-foundations` | `redis-architecture`, `strings-keys-and-expiry`, `pipelining-transactions-and-lua` |
| 02 | `redis-data-structures` | `hashes-lists-and-sets`, `sorted-sets-bitmaps-hyperloglog-geo-json` |
| 03 | `redis-caching` | `maxmemory-and-eviction`, `caching-patterns` |
| 04 | `redis-coordination-and-messaging` | `rate-limiting`, `distributed-locks`, `pubsub-streams-and-queues` |
| 05 | `redis-persistence-and-scaling` | `persistence-rdb-and-aof`, `replication-and-sentinel`, `cluster-and-sharding` |
| 06 | `redis-in-production` | `redis-from-nodejs`, `memory-optimisation`, `security-and-operations` |

16 lessons in total.

## Course objectives

| Objective | Module | Lesson |
|---|---|---|
| Use strings, hashes, lists, sets, sorted sets and streams | 01, 02, 04 | `strings-keys-and-expiry` (strings, counters); `hashes-lists-and-sets`; `sorted-sets-bitmaps-hyperloglog-geo-json` (plus bitmaps, HyperLogLog, geo, JSON); streams in `pubsub-streams-and-queues` |
| Implement caching patterns and expiry strategies | 01, 03 | `strings-keys-and-expiry` (TTL, expiry internals); `maxmemory-and-eviction` (LRU/LFU/TTL policies); `caching-patterns` (cache-aside, read/write-through, write-behind, stampedes, invalidation) |
| Build rate limiters, locks and queues | 04 | `rate-limiting`; `distributed-locks` (SET NX PX, Redlock, fencing tokens); `pubsub-streams-and-queues` (consumer groups, BullMQ) |
| Understand persistence (RDB/AOF), replication and clustering | 05 | `persistence-rdb-and-aof`; `replication-and-sentinel`; `cluster-and-sharding` (hash slots, hash tags, MOVED/ASK, resharding, cluster failover) |
| Avoid common production pitfalls | 06 (and pitfalls sections throughout) | `redis-from-nodejs` (connections, timeouts, reconnection, pipelining, serialisation); `memory-optimisation` (encodings, big keys, fragmentation); `security-and-operations` (ACLs, TLS, exposure, KEYS/MONITOR, monitoring, SLOWLOG/LATENCY, upgrades) |

## Supporting topics

| Topic | Module | Lesson |
|---|---|---|
| Single-threaded event loop, I/O threads, RESP2/RESP3 | 01 | `redis-architecture` |
| Redis 7/8, Redis Stack, Valkey fork and licensing (BSD → RSALv2/SSPLv1 → AGPLv3 option) | 01 | `redis-architecture` (Redis 7, Redis 8, Redis Stack and Valkey); upgrade/licence notes in `security-and-operations` |
| Pipelining, MULTI/EXEC/WATCH, Lua and functions | 01 | `pipelining-transactions-and-lua`; client-side view in `redis-from-nodejs` |
| Eviction policies and maxmemory | 03 | `maxmemory-and-eviction` |
| Pub/Sub and sharded pub/sub | 04 | `pubsub-streams-and-queues`; cluster aspects in `cluster-and-sharding` |
| Sentinel, WAIT/WAITAOF, split brain | 05 | `replication-and-sentinel` |
| Choosing single instance vs Sentinel vs Cluster | 05 | `cluster-and-sharding` (Choosing a scaling strategy) |
| ACL users, protected mode, TLS, protected configs, CVE patching | 06 | `security-and-operations` |
| INFO metrics, alerting, SLOWLOG, latency monitor, client buffers | 06 | `security-and-operations` |
| Memory accounting, listpack/intset, bucketed hashes, UNLINK | 06 | `memory-optimisation` |

## Applications

| Application | Where it is taught |
|---|---|
| Application caching | 03 `caching-patterns`, `maxmemory-and-eviction` |
| Session storage | 01 `strings-keys-and-expiry`, 02 `hashes-lists-and-sets`; durability for sessions in 05 `persistence-rdb-and-aof` |
| Rate limiting | 04 `rate-limiting` |
| Leaderboards and counters | 01 `strings-keys-and-expiry` (INCR counters), 02 `sorted-sets-bitmaps-hyperloglog-geo-json` |
| Job queues | 02 `hashes-lists-and-sets` (list queues), 04 `pubsub-streams-and-queues` (streams, BullMQ) |

## Module assignments

| Module | Assignment |
|---|---|
| 01 | Build a tested mini key-value server |
| 02 | Design the Redis data model for a social app |
| 03 | Production-grade cache layer |
| 04 | Coordination toolkit for a multi-instance API |
| 05 | Durable, highly available Redis for a checkout service |
| 06 | Production-readiness review of a Redis-backed service |
