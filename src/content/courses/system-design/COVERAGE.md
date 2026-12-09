# System Design: curriculum coverage

Every bullet from the System Design curriculum (task.md, Course 11) mapped to the
module → lesson (→ subtopic) where it is taught.

## Concepts

| Curriculum bullet | Module | Lesson (subtopic) | Status |
|---|---|---|---|
| What is system design? | 01 foundations | what-is-system-design | ✅ |
| Functional requirements | 01 foundations | what-is-system-design (Functional requirements) | ✅ |
| Non-functional requirements | 01 foundations | what-is-system-design (Non-functional requirements; SLIs, SLOs and SLAs) | ✅ |
| Scalability | 02 scaling-and-availability | scalability-horizontal-vs-vertical | ✅ |
| Availability | 02 scaling-and-availability | availability-and-reliability | ✅ |
| Reliability | 02 scaling-and-availability | availability-and-reliability | ✅ |
| Latency | 01 foundations | latency-and-throughput (percentiles, tail latency, latency numbers) | ✅ |
| Throughput | 01 foundations | latency-and-throughput (Little's law, utilisation) | ✅ |
| CAP theorem | 05 distributed-systems | cap-theorem-and-consistency | ✅ |
| Consistency | 05 distributed-systems | cap-theorem-and-consistency (consistency models, conflict resolution) | ✅ |
| Load balancing | 02 scaling-and-availability | load-balancing | ✅ |
| Horizontal vs vertical scaling | 02 scaling-and-availability | scalability-horizontal-vs-vertical | ✅ |
| Caching | 03 caching-and-cdn | caching | ✅ |
| CDN | 03 caching-and-cdn | cdn | ✅ |
| Database scaling | 04 data-at-scale | database-scaling-and-replication | ✅ |
| Replication | 04 data-at-scale | database-scaling-and-replication (leader-follower, multi-leader, leaderless, quorums) | ✅ |
| Sharding | 04 data-at-scale | sharding-and-partitioning | ✅ |
| Partitioning | 04 data-at-scale | sharding-and-partitioning (vertical/horizontal partitioning, PostgreSQL partitioning) | ✅ |
| Message queues | 06 messaging-and-events | message-queues-and-idempotency | ✅ |
| Event-driven architecture | 06 messaging-and-events | event-driven-architecture | ✅ |
| Microservices | 07 service-architecture | monoliths-vs-microservices | ✅ |
| Monoliths | 07 service-architecture | monoliths-vs-microservices | ✅ |
| API gateways | 07 service-architecture | api-gateways-and-rate-limiting | ✅ |
| Rate limiting | 07 service-architecture | api-gateways-and-rate-limiting (token bucket, leaky bucket, fixed/sliding windows) | ✅ |
| Distributed systems | 05 distributed-systems | distributed-systems-fundamentals | ✅ |
| Consistent hashing | 04 data-at-scale | consistent-hashing | ✅ |
| Idempotency | 06 messaging-and-events | message-queues-and-idempotency (idempotent consumers, idempotency keys); also 10 design-e-commerce-platform (idempotent payments) | ✅ |
| Observability | 08 reliability-and-observability | observability-logging-metrics-tracing | ✅ |
| Logging | 08 reliability-and-observability | observability-logging-metrics-tracing (structured logging) | ✅ |
| Metrics | 08 reliability-and-observability | observability-logging-metrics-tracing (metric types, RED/USE) | ✅ |
| Tracing | 08 reliability-and-observability | observability-logging-metrics-tracing (distributed tracing, context propagation) | ✅ |
| Fault tolerance | 08 reliability-and-observability | fault-tolerance-and-disaster-recovery (timeouts, retries, circuit breakers, bulkheads) | ✅ |
| Disaster recovery | 08 reliability-and-observability | fault-tolerance-and-disaster-recovery (RPO/RTO, backups, DR strategies) | ✅ |

## Practical system design exercises

| Case study | Module | Lesson | Status |
|---|---|---|---|
| URL shortener | 09 case-studies-core | design-url-shortener | ✅ |
| Chat application | 09 case-studies-core | design-chat-application | ✅ |
| Notification system | 09 case-studies-core | design-notification-system | ✅ |
| E-commerce application | 10 case-studies-commerce | design-e-commerce-platform | ✅ |
| Ride booking platform | 10 case-studies-commerce | design-ride-booking-platform | ✅ |
| Video streaming platform | 11 case-studies-media | design-video-streaming-platform | ✅ |
| Social media feed | 11 case-studies-media | design-social-media-feed | ✅ |

## Requested simulations and exercises

| Simulation / algorithm | Lesson |
|---|---|
| Capacity estimation calculator | what-is-system-design |
| Percentile latency (p50/p95/p99), Little's law | latency-and-throughput |
| Round-robin / least-connections / weighted load balancers | load-balancing |
| Availability math (nines, serial vs parallel) | availability-and-reliability |
| LRU / LFU cache, write-through vs write-back | caching |
| Quorum reads/writes (R + W > N) | database-scaling-and-replication |
| Sharding key distribution | sharding-and-partitioning |
| Consistent hashing ring with virtual nodes (key movement) | consistent-hashing |
| At-least-once queue + idempotent consumer | message-queues-and-idempotency |
| Token-bucket and sliding-window rate limiters | api-gateways-and-rate-limiting |
| Circuit breaker, retry with exponential backoff + jitter | fault-tolerance-and-disaster-recovery |
| Base62 ID encoding | design-url-shortener |
| Idempotent payment handler | design-e-commerce-platform |
| Geohash neighbour lookup | design-ride-booking-platform |
| Fan-out-on-write vs fan-out-on-read cost calculator | design-social-media-feed |

## Visualizations used

sd-load-balancer (load-balancing), sd-caching (caching), sd-consistent-hashing
(consistent-hashing), sd-cap-theorem (cap-theorem-and-consistency),
sd-message-queue (message-queues-and-idempotency, design-notification-system),
sd-rate-limiter (api-gateways-and-rate-limiting), aws-architecture (case studies).
