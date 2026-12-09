import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Design a video streaming platform                                */
/* -------------------------------------------------------------------------- */

const videoStreaming: Lesson = {
  slug: "design-video-streaming-platform",
  title: "Case Study: Design a Video Streaming Platform",
  level: "advanced",
  minutes: 60,
  summary: "Design a YouTube/Netflix-style platform: resumable uploads, a transcoding pipeline that produces a bitrate ladder, HLS/DASH segments delivered through CDNs, adaptive bitrate playback, and view counting at scale.",
  objectives: [
    "Estimate storage per rendition and CDN egress for a large video platform",
    "Design a resumable upload and transcoding pipeline as a DAG of jobs",
    "Explain HLS/DASH manifests, segments and adaptive bitrate (ABR) selection",
    "Plan CDN delivery, view counting and the main failure modes",
  ],
  keyConcepts: ["Resumable chunked upload", "Transcoding DAG", "Bitrate ladder", "HLS / DASH / CMAF", "Manifest and segments", "Adaptive bitrate (ABR)", "CDN and origin shield", "View counting"],

  what: `A **video streaming platform** lets creators upload videos and lets viewers watch them on any device and network, starting quickly and without buffering.

Two very different pipelines make that work:

- The **write path** (upload → validate → transcode → package → publish) is a batch pipeline. A single uploaded file becomes dozens of output files: several resolutions and bitrates (the **bitrate ladder**), each cut into short **segments** of 2–6 seconds, plus **manifests** (playlists) that describe them.
- The **read path** (play) is pure content delivery: the player downloads a manifest, then fetches segments over plain HTTP from a **CDN**, choosing a bitrate for each segment based on measured bandwidth and buffer level. This is **adaptive bitrate streaming** using **HLS** (Apple) or **MPEG-DASH**.

Recommendations, comments and monetisation are large systems of their own and are out of scope here.`,

  why: `Video is the most bandwidth-intensive thing most companies will ever serve. Video accounts for the majority of internet traffic, so the design is dominated by **egress cost and latency**, not by application logic.

- A naive design that streams one big MP4 from your servers fails on mobile networks (buffering), wastes bandwidth (sending 1080p to a phone on 3G) and costs a fortune in egress.
- Uploads of multi-gigabyte files over flaky connections must survive interruptions.
- Transcoding is CPU-heavy (minutes of compute per minute of video per rendition), so it must be parallelised and scheduled.
- Popularity is extremely skewed: a tiny fraction of videos gets most views, which makes caching at the edge extremely effective.`,

  how: `**Upload.** The client asks the API for an upload session and receives pre-signed URLs; it uploads the file **directly to object storage** in chunks (S3 multipart / resumable upload protocols such as tus). If the connection drops, it asks which chunks are missing and resumes. Completion publishes a \`VideoUploaded\` event.

**Transcoding pipeline (a DAG).** A workflow engine fans the work out:

1. Validate and probe the file (codec, duration, resolution); reject corrupt uploads.
2. Split the source into chunks (e.g. by GOP / every few seconds) so many workers can encode in parallel.
3. Encode every chunk into each rendition of the ladder (e.g. 240p … 1080p, plus 4K for high-resolution sources), in H.264 for compatibility and AV1/VP9/HEVC for efficiency on supporting devices.
4. Encode audio tracks; extract thumbnails; generate captions (optional).
5. **Package**: cut renditions into segments (CMAF fragmented MP4) and write HLS (\`.m3u8\`) and DASH (\`.mpd\`) manifests.
6. Publish: mark the video \`READY\` in the metadata DB; optionally pre-warm the CDN for expected-popular creators.

**Playback.** The player fetches the **master manifest** (listing renditions and their bandwidths), picks a starting rendition, then repeatedly downloads the next segment from the CDN. After each segment it measures throughput and buffer level and chooses the next segment's bitrate (**ABR**). Segments are immutable files with long cache lifetimes, so CDNs serve almost all traffic; the origin (object storage behind an **origin shield**) sees only cache misses.`,

  subtopics: [
    {
      title: "Requirements and estimates",
      body: `**Functional:** upload videos (up to several GB); process into streamable formats; watch on web/mobile/TV with seeking; show title, thumbnail, view count.

**Non-functional:**

| Requirement | Target |
|---|---|
| Playback start time | p90 < 2 s |
| Rebuffering | < 0.5% of watch time |
| Availability of playback | 99.99% (served from CDN) |
| Upload durability | Uploaded source never lost |
| Processing time | Typical video playable within minutes of upload |
| Cost | Minimise egress per hour watched |

**Out of scope:** recommendations, search ranking, comments, ads, live streaming (mention the differences).

**Estimates:** 100k uploads/day × 10 min average = 1M minutes of new video per day. A 5-rung ladder totalling ~10.4 Mbps stores ~78 MB per minute, so **~78 TB/day** of renditions (≈ 28 PB/year) plus originals. Viewing: 50M DAU × 40 min = 2B minutes/day; at an average delivered bitrate of 3 Mbps that is **~45 PB/day of egress**, an average of **~4.2 Tbps**, with evening peaks 2–3× higher. Only a CDN (with ISP-embedded caches) can serve this economically.`,
    },
    {
      title: "API design",
      body: `\`\`\`text
POST /videos                       {title, sizeBytes, contentType}
     -> { videoId, uploadId, chunkSize, uploadUrls[] }      (pre-signed, per chunk)
GET  /videos/{videoId}/upload      -> { receivedChunks[] }  (resume after a drop)
POST /videos/{videoId}/complete    -> 202 { status: "PROCESSING" }
GET  /videos/{videoId}             -> { title, status, durationSec, thumbnails, manifestUrl }
GET  https://cdn.example.com/v/{videoId}/master.m3u8        (manifest, short TTL)
GET  https://cdn.example.com/v/{videoId}/720p/seg_00042.m4s (segment, immutable)
POST /videos/{videoId}/views       {sessionId, watchedSec}  (batched beacons)
\`\`\`

The API servers never touch video bytes: uploads go straight to object storage with pre-signed URLs, and playback goes straight to the CDN. That keeps the application tier small and cheap.`,
    },
    {
      title: "Data model",
      body: `| Data | Store | Notes |
|---|---|---|
| Video metadata (\`video_id\`, owner, title, status, duration) | Sharded relational DB or wide-column store | Status: \`UPLOADING → PROCESSING → READY / FAILED\` |
| Renditions (\`video_id\`, rendition, codec, bitrate, path) | Same DB | Drives manifest generation |
| Source files and segments | Object storage (S3/GCS) | Segments immutable; lifecycle rules move old/cold renditions to cheaper tiers |
| Transcoding jobs | Workflow engine state + queue | Per chunk × rendition tasks, retries |
| View events | Kafka → stream processor → counters DB / warehouse | Aggregated, deduplicated |
| Thumbnails | Object storage + CDN | Many small files: high request rate |

Segment paths embed the video id and rendition, and are never overwritten (a re-encode gets a new version path), so they can be cached "forever" (\`Cache-Control: public, max-age=31536000, immutable\`).`,
    },
    {
      title: "High-level architecture",
      body: `\`\`\`text
WRITE PATH
Creator --> API (upload session) --> pre-signed URLs
Creator ==chunks==> Object storage (source) --VideoUploaded--> Workflow engine
                                       Workflow: probe -> split -> [encode chunk x rendition] x N workers
                                                 -> package (CMAF, HLS/DASH manifests) -> thumbnails
                                                 -> Object storage (renditions) -> Metadata DB: READY

READ PATH
Viewer --> API (metadata, manifest URL) --> Metadata cache/DB
Viewer ==segments==> CDN edge --miss--> Regional/origin shield cache --miss--> Object storage
Viewer --view beacons--> Ingest --> Kafka --> Stream aggregation --> View counters
\`\`\`

| Path | Bottleneck | Lever |
|---|---|---|
| Upload | Client network, big files | Chunked, resumable, direct-to-storage |
| Transcode | CPU/GPU time | Parallel chunks, spot instances, priority queues |
| Playback | Egress bandwidth | CDN, ISP caches, efficient codecs, ABR |
| Views | Write rate on hot counters | Batch and aggregate in a stream processor |`,
    },
    {
      title: "Deep dive: bitrate ladder, segments and ABR",
      body: `A typical H.264 **ladder** (bitrates vary by content; animation needs less than sports):

| Rendition | Resolution | Video bitrate |
|---|---|---|
| 240p | 426×240 | 0.4 Mbps |
| 360p | 640×360 | 0.8 Mbps |
| 480p | 854×480 | 1.4 Mbps |
| 720p | 1280×720 | 2.8 Mbps |
| 1080p | 1920×1080 | 5.0 Mbps |

Netflix popularised **per-title** (and per-shot) encoding: choosing the ladder per video by measuring quality (e.g. VMAF) so simple content uses fewer bits.

**Segments** are typically 2–6 s. Shorter segments let ABR react faster and reduce startup and live latency, but add request overhead and slightly worse compression (each segment starts with a keyframe). Modern deployments use **CMAF** (fragmented MP4) so one set of segments serves both HLS and DASH.

**ABR algorithms** combine two signals:

- **Throughput-based**: estimate bandwidth from recent segment downloads (a harmonic mean is robust to one fast outlier) and pick the highest bitrate below a safety fraction of it.
- **Buffer-based** (e.g. BOLA): when the buffer is low, choose low bitrates to avoid stalling; when it is high, take more risk.

Startup usually begins at a low or medium rendition to start fast, then climbs.`,
    },
    {
      title: "Deep dive: view counting, trade-offs and failure modes",
      body: `**View counting.** Writing \`UPDATE videos SET views = views + 1\` per view creates hot-row contention on viral videos (millions of views per hour on one row). Instead, players send batched beacons; a stream processor (Flink/Kafka Streams) deduplicates (same session/user within a window), filters short or bot views, and aggregates per video per minute; counters are written in batches. The displayed count is **eventually consistent** (it can lag by minutes), which is acceptable; for monetisation a separate audited pipeline recomputes exact numbers.

**Trade-offs:**

- **Pre-transcode every rendition** (fast playback, high storage) vs **transcode on demand** for the long tail of rarely watched videos (cheaper storage, slower first play). Large platforms encode popular content into more formats/codecs and keep the long tail lean.
- **Own CDN / ISP-embedded caches** (Netflix Open Connect) vs commercial CDNs: at petabytes per day, owning edge capacity can be cheaper.
- **Newer codecs** (AV1, HEVC) cut bitrate by ~30–50% vs H.264 but cost more encoding CPU and are not supported by all devices, so you store multiple codec ladders.

**Failure modes:**

| Failure | Effect | Mitigation |
|---|---|---|
| Upload interrupted | Partial file | Resumable chunks; abort incomplete multipart uploads after N days |
| Transcode worker crash | Video stuck in PROCESSING | Idempotent chunk tasks, retries, workflow timeouts, dead-letter |
| Corrupt or malicious source | Encoder failure / exploits | Probe and sandbox encoders; mark FAILED with reason |
| CDN PoP outage | Viewers in a region buffer | Multi-CDN / DNS steering; players retry another host |
| Viral video, cold cache | Origin overload | Origin shield, request collapsing, pre-warming |
| Manifest cached too long | New renditions not visible | Short TTL on manifests, immutable segments |`,
    },
  ],

  syntax: {
    body: "An HLS master playlist lists renditions; each media playlist lists segments. The player reads the master, picks a variant, then reads that variant's playlist:",
    code: {
      language: "text",
      code: `# master.m3u8
#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2"
360p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2"
720p/index.m3u8

# 720p/index.m3u8 (video on demand)
#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:6
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.000,
seg_00000.m4s
#EXTINF:6.000,
seg_00001.m4s
#EXT-X-ENDLIST`,
    },
  },

  examples: [
    {
      id: "video-estimates",
      title: "Storage per rendition and CDN egress",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const ladder = [
  { name: "240p", mbps: 0.4 },
  { name: "360p", mbps: 0.8 },
  { name: "480p", mbps: 1.4 },
  { name: "720p", mbps: 2.8 },
  { name: "1080p", mbps: 5.0 },
];

// Megabytes per minute of video = Mbps * 60 s / 8 bits per byte
let mbPerMinute = 0;
for (const r of ladder) {
  const mb = (r.mbps * 60) / 8;
  mbPerMinute += mb;
  console.log(r.name + ": " + mb.toFixed(1) + " MB/min");
}
console.log("whole ladder: " + mbPerMinute.toFixed(1) + " MB/min");

const minutesUploadedPerDay = 100000 * 10; // 100k uploads x 10 min
console.log("new renditions per day: " + (minutesUploadedPerDay * mbPerMinute / 1e6).toFixed(0) + " TB");

// Egress: 50M DAU x 40 min at an average of 3 Mbps
const bytesPerDay = 50e6 * 40 * 60 * (3e6 / 8);
console.log("egress per day: " + (bytesPerDay / 1e15).toFixed(0) + " PB");
console.log("average egress: " + ((bytesPerDay * 8) / 86400 / 1e12).toFixed(2) + " Tbps");`,
      expectedOutput: `240p: 3.0 MB/min
360p: 6.0 MB/min
480p: 10.5 MB/min
720p: 21.0 MB/min
1080p: 37.5 MB/min
whole ladder: 78.0 MB/min
new renditions per day: 78 TB
egress per day: 45 PB
average egress: 4.17 Tbps`,
      explanation: "The 1080p rendition alone is almost half the ladder's storage, which is why platforms skip high rungs for low-resolution sources and move cold renditions to cheaper storage tiers. Egress (45 PB/day) is ~600× the new storage per day: delivery, not storage, is the dominant cost, so CDN hit ratio and codec efficiency matter most.",
    },
    {
      id: "hls-manifests",
      title: "Generating HLS master and media playlists",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function masterPlaylist(ladder) {
  const lines = ["#EXTM3U"];
  for (const r of ladder) {
    lines.push("#EXT-X-STREAM-INF:BANDWIDTH=" + r.kbps * 1000 + ",RESOLUTION=" + r.resolution);
    lines.push(r.name + "/index.m3u8");
  }
  return lines.join("\\n");
}

function mediaPlaylist(durationSec, segmentSec) {
  const lines = ["#EXTM3U", "#EXT-X-VERSION:3", "#EXT-X-TARGETDURATION:" + segmentSec, "#EXT-X-MEDIA-SEQUENCE:0"];
  let i = 0;
  for (let t = 0; t < durationSec; t += segmentSec) {
    const length = Math.min(segmentSec, durationSec - t);
    lines.push("#EXTINF:" + length.toFixed(3) + ",");
    lines.push("seg" + i++ + ".ts");
  }
  lines.push("#EXT-X-ENDLIST");
  return lines.join("\\n");
}

console.log(masterPlaylist([
  { name: "360p", kbps: 800, resolution: "640x360" },
  { name: "720p", kbps: 2800, resolution: "1280x720" },
]));
console.log("---");
console.log(mediaPlaylist(15, 6));`,
      expectedOutput: `#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360
360p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720
720p/index.m3u8
---
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:0
#EXTINF:6.000,
seg0.ts
#EXTINF:6.000,
seg1.ts
#EXTINF:3.000,
seg2.ts
#EXT-X-ENDLIST`,
      explanation: "Manifests are just text files that point at segments. A 15 s video with 6 s segments yields two full segments and a 3 s tail. `#EXT-X-ENDLIST` marks video on demand; a live stream omits it and the player re-fetches the playlist as new segments appear. Current deployments typically use fMP4/CMAF segments (`.m4s` with `#EXT-X-MAP`) instead of MPEG-TS, so the same files serve HLS and DASH.",
    },
    {
      id: "abr-simulation",
      title: "Simulating adaptive bitrate playback",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const ladder = [400, 800, 1400, 2800, 5000]; // kbps
const SEGMENT_SEC = 4;

// Hybrid rule: protect the buffer first, then spend a fraction of bandwidth.
function pickBitrate(throughputKbps, bufferSec) {
  if (bufferSec < 8) return ladder[0];
  const budget = throughputKbps * (bufferSec < 16 ? 0.6 : 0.85);
  let choice = ladder[0];
  for (const b of ladder) if (b <= budget) choice = b;
  return choice;
}

const network = [6000, 6000, 6000, 6000, 1500, 1200, 1200, 4000, 8000, 8000];
let buffer = 0;
let stalls = 0;
network.forEach((kbps, i) => {
  const bitrate = pickBitrate(kbps, buffer);
  const downloadSec = (bitrate * SEGMENT_SEC) / kbps;
  buffer -= downloadSec;                   // playback drains while we download
  if (buffer < 0) {
    if (i > 0) stalls++;                   // the first segment is startup, not a stall
    buffer = 0;
  }
  buffer += SEGMENT_SEC;
  console.log("seg " + i + ": net " + kbps + " kbps -> " + bitrate + " kbps, buffer " + buffer.toFixed(1) + " s");
});
console.log("stalls:", stalls);`,
      expectedOutput: `seg 0: net 6000 kbps -> 400 kbps, buffer 4.0 s
seg 1: net 6000 kbps -> 400 kbps, buffer 7.7 s
seg 2: net 6000 kbps -> 400 kbps, buffer 11.5 s
seg 3: net 6000 kbps -> 2800 kbps, buffer 13.6 s
seg 4: net 1500 kbps -> 800 kbps, buffer 15.5 s
seg 5: net 1200 kbps -> 400 kbps, buffer 18.1 s
seg 6: net 1200 kbps -> 800 kbps, buffer 19.5 s
seg 7: net 4000 kbps -> 2800 kbps, buffer 20.7 s
seg 8: net 8000 kbps -> 5000 kbps, buffer 22.2 s
seg 9: net 8000 kbps -> 5000 kbps, buffer 23.7 s
stalls: 0`,
      explanation: "Playback starts at the lowest rung to start fast, climbs once the buffer is healthy, and steps down when bandwidth collapses to 1.2–1.5 Mbps, all without a single stall. The buffer acts as a shock absorber: the safety fraction is stricter when it is small. Production players (hls.js, Shaka, ExoPlayer, AVPlayer) use more refined estimators but the same two signals: throughput and buffer level.",
    },
    {
      id: "view-counter",
      title: "Real-world: deduplicated, batched view counting",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Beacons from players: a view counts if watched >= 30 s,
// at most once per (session, video). Counts are flushed in batches.
function createViewAggregator(flushEvery) {
  const seen = new Set();
  const pending = new Map();
  const db = new Map();
  let events = 0;
  let dbWrites = 0;

  function flush() {
    for (const [video, n] of pending) {
      db.set(video, (db.get(video) ?? 0) + n);
      dbWrites++;                    // one batched UPDATE per video
    }
    pending.clear();
  }

  return {
    record(sessionId, videoId, watchedSec) {
      events++;
      const key = sessionId + "|" + videoId;
      if (watchedSec >= 30 && !seen.has(key)) {
        seen.add(key);
        pending.set(videoId, (pending.get(videoId) ?? 0) + 1);
      }
      if (events % flushEvery === 0) flush();
    },
    stats() {
      flush();
      return { events, dbWrites, views: Object.fromEntries(db) };
    },
  };
}

const agg = createViewAggregator(1000);
for (let s = 0; s < 3000; s++) {
  agg.record("s" + s, "viral", 45);
  agg.record("s" + s, "viral", 90);          // duplicate beacon: same session
  if (s % 3 === 0) agg.record("s" + s, "niche", 10); // too short to count
}
console.log(agg.stats());`,
      expectedOutput: `{ events: 7000, dbWrites: 7, views: { viral: 3000 } }`,
      explanation: "7,000 beacons became 3,000 counted views and only 7 database writes: duplicates from the same session are dropped, short watches are filtered, and increments are batched per video. A naive design would issue 7,000 `UPDATE … SET views = views + 1` statements on one hot row. In production the dedupe set is windowed (e.g. per hour) in a stream processor, not an unbounded in-memory set.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Trace both pipelines on AWS: uploads go to S3 via pre-signed URLs; an S3 event starts a Step Functions / MediaConvert workflow; renditions land in S3; CloudFront (with Origin Shield) serves manifests and segments. Notice that no application server sits on the video byte path.",
  },

  internals: `### Why segments over HTTP won

Before HLS (2009) and DASH (2012), streaming used stateful protocols like RTMP that required special servers. Segmenting video into small files and serving them over ordinary HTTP meant every CDN, proxy and cache in the world could serve video, firewalls stopped being a problem, and the **client** gained control over quality selection. The trade-off is latency: classic HLS live streams lag 15–30 s; Low-Latency HLS and LL-DASH use partial segments and chunked transfer to get to 2–5 s.

### How parallel transcoding works

Encoding a 2-hour film at 1080p in one process can take hours. The pipeline splits the source at **keyframe (GOP) boundaries** into chunks of a few seconds to a minute, encodes chunks independently on many workers (often spot/preemptible instances, since tasks are idempotent and retryable), then concatenates the encoded chunks per rendition. A 10-minute upload with 5 renditions and 30 s chunks becomes 100 independent tasks.

### CDN mechanics for video

- Segments are **immutable**, so the cache key is just the URL and TTLs can be a year. Manifests for VOD can also be cached long; live manifests use TTLs of about one segment duration.
- An **origin shield** (a designated regional cache layer) collapses misses from hundreds of edge PoPs into one request to object storage.
- Popularity follows a power law: a small set of titles drives most traffic, so edge hit ratios above 95% are common. Netflix pre-positions content on Open Connect appliances inside ISPs during off-peak hours.

### Signed URLs and DRM

Private or paid content uses **signed URLs/cookies** (expiring tokens checked at the edge) and **DRM** (Widevine, FairPlay, PlayReady): segments are encrypted (CENC/CBCS) and the player obtains keys from a licence server after authorisation.

> [!NOTE]
> Codec support and recommended ladders change frequently. Apple's HLS Authoring Specification is the reference for current HLS bitrates, segment durations and codec recommendations.`,

  mistakes: [
    {
      title: "Proxying video bytes through application servers",
      explanation: "Routing uploads and playback through API servers turns a cheap metadata service into a massive bandwidth service and adds a failure point. Use pre-signed URLs for uploads and CDN URLs for playback.",
      wrong: { language: "javascript", code: `app.get("/videos/:id/stream", async (req, res) => {\n  const file = await s3.getObject({ Key: req.params.id + ".mp4" });\n  file.Body.pipe(res); // every byte flows through this server\n});` },
      right: { language: "javascript", code: `app.get("/videos/:id", async (req, res) => {\n  const video = await db.getVideo(req.params.id);\n  res.json({ manifestUrl: cdnSign("https://cdn.example.com/v/" + video.id + "/master.m3u8") });\n});` },
    },
    {
      title: "Serving a single high-bitrate file",
      explanation: "One 1080p MP4 forces mobile users to buffer and wastes bandwidth on small screens. Produce a ladder and let the player adapt per segment.",
    },
    {
      title: "Incrementing a view counter row per view",
      explanation: "Viral videos turn a single counter row into a write hotspot. Aggregate view events in a stream processor and write batched increments; accept minutes of lag in the displayed count.",
      wrong: { language: "sql", code: `UPDATE videos SET views = views + 1 WHERE id = $1; -- millions per hour on one row` },
      right: { language: "sql", code: `-- every minute, from the stream aggregator\nUPDATE video_stats SET views = views + $2 WHERE video_id = $1;` },
    },
    {
      title: "Long cache TTLs on mutable manifests",
      explanation: "If manifests are cached for days and you add a new rendition or fix a broken one, viewers keep the old version. Keep segments immutable with versioned paths and give manifests short TTLs (or version them too).",
    },
  ],

  bestPractices: [
    "Upload directly to object storage with resumable, chunked, pre-signed uploads.",
    "Model transcoding as a DAG of small idempotent tasks so it parallelises and survives worker loss.",
    "Produce a per-title bitrate ladder and package once with CMAF for both HLS and DASH.",
    "Make segments immutable with versioned paths and year-long cache headers; keep manifests short-lived.",
    "Serve everything through a CDN with an origin shield; consider multi-CDN for resilience.",
    "Count views via batched beacons and stream aggregation, not per-view database writes.",
    "Track quality-of-experience metrics: startup time, rebuffer ratio, average bitrate, playback failures.",
  ],

  interview: [
    {
      question: "Walk through what happens between a creator clicking Upload and a viewer pressing Play.",
      answer: "The client gets an upload session with pre-signed chunk URLs and uploads directly to object storage, resuming missed chunks after drops. Completion triggers a workflow: probe/validate, split at keyframes, encode chunks into each ladder rendition in parallel, package into CMAF segments with HLS/DASH manifests, generate thumbnails, then mark the video READY. The viewer's app fetches metadata and the manifest URL, downloads the master manifest from the CDN, and streams segments, picking a bitrate per segment via ABR.",
      level: "intermediate",
    },
    {
      question: "How does adaptive bitrate streaming decide which quality to fetch?",
      answer: "The player measures download throughput of recent segments and tracks how many seconds are buffered. Throughput-based rules pick the highest bitrate below a safety fraction of estimated bandwidth; buffer-based rules (like BOLA) pick lower bitrates when the buffer is low and higher when it is full. Hybrids combine both, start low for fast startup, and avoid oscillating by switching gradually.",
      level: "intermediate",
    },
    {
      question: "Estimate the CDN egress for 50M daily viewers watching 40 minutes at 3 Mbps.",
      answer: "50M × 40 min × 60 s = 1.2 × 10¹¹ seconds of video per day; × 3 Mbps = 3.6 × 10¹⁷ bits = 4.5 × 10¹⁶ bytes ≈ 45 PB/day. Averaged over 86,400 s that is ~4.2 Tbps, with evening peaks perhaps 2–3× higher. This is why delivery runs on CDNs/ISP caches and why codec efficiency directly reduces cost.",
      level: "advanced",
    },
    {
      question: "Would you pre-transcode every video into every format?",
      answer: "Not necessarily. Popularity is heavily skewed, so I would transcode every upload into a baseline ladder in a widely supported codec (H.264) for fast availability, then add efficient codecs (AV1/HEVC) and extra rungs for videos that become popular, since savings scale with views. For the long tail, on-demand or just-in-time packaging can cut storage. The trade-off is storage and compute cost against first-play latency and bandwidth cost.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "abr-choose-rendition",
      title: "Choose the next rendition (ABR)",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `chooseRendition(ladder, samplesKbps, bufferSec)` that returns the `name` of the rendition to download next.\n\n- `ladder` is an array of `{ name, kbps }` in **any order**.\n- Estimate bandwidth as the **harmonic mean** of the last 3 throughput samples (or all of them if fewer than 3).\n- Safety factor: `0.5` if `bufferSec < 10`, otherwise `0.8`.\n- Return the highest-bitrate rendition with `kbps <= estimate × safety`; if none fits, or there are no samples, return the lowest-bitrate rendition.",
      requirements: ["Harmonic mean of the last three samples", "Buffer-dependent safety factor", "Handle unsorted ladders and empty samples"],
      input: "chooseRendition(ladder, [4000, 4000, 4000], 20)",
      expectedOutput: "\"720p\"",
      starter: `function chooseRendition(ladder, samplesKbps, bufferSec) {
  return ladder[0].name;
}
`,
      hints: [
        "Sort a copy of the ladder ascending by kbps first.",
        "Harmonic mean of xs: `xs.length / xs.reduce((s, x) => s + 1 / x, 0)`. Take `samplesKbps.slice(-3)`.",
        "Loop over the sorted ladder, keeping the last rendition whose kbps fits the budget.",
      ],
      tests: [
        { description: "healthy buffer, 4 Mbps", call: "chooseRendition([{ name: '240p', kbps: 400 }, { name: '360p', kbps: 800 }, { name: '480p', kbps: 1400 }, { name: '720p', kbps: 2800 }, { name: '1080p', kbps: 5000 }], [4000, 4000, 4000], 20)", expected: "720p" },
        { description: "low buffer is more cautious", call: "chooseRendition([{ name: '240p', kbps: 400 }, { name: '360p', kbps: 800 }, { name: '480p', kbps: 1400 }, { name: '720p', kbps: 2800 }, { name: '1080p', kbps: 5000 }], [4000, 4000, 4000], 5)", expected: "480p" },
        { description: "one slow sample pulls the harmonic mean down", call: "chooseRendition([{ name: '240p', kbps: 400 }, { name: '360p', kbps: 800 }, { name: '480p', kbps: 1400 }, { name: '720p', kbps: 2800 }, { name: '1080p', kbps: 5000 }], [10000, 10000, 1000], 30)", expected: "480p" },
        { description: "only the last three samples matter", call: "chooseRendition([{ name: '240p', kbps: 400 }, { name: '360p', kbps: 800 }, { name: '480p', kbps: 1400 }, { name: '720p', kbps: 2800 }, { name: '1080p', kbps: 5000 }], [100, 8000, 8000, 8000], 30)", expected: "1080p" },
        { description: "no samples -> lowest", call: "chooseRendition([{ name: '720p', kbps: 2800 }, { name: '240p', kbps: 400 }], [], 30)", expected: "240p" },
        { description: "unsorted ladder", call: "chooseRendition([{ name: '1080p', kbps: 5000 }, { name: '480p', kbps: 1400 }, { name: '240p', kbps: 400 }, { name: '720p', kbps: 2800 }], [2000], 15)", expected: "480p", hidden: true },
      ],
      solution: `function chooseRendition(ladder, samplesKbps, bufferSec) {
  const sorted = [...ladder].sort((a, b) => a.kbps - b.kbps);
  const recent = samplesKbps.slice(-3);
  if (recent.length === 0) return sorted[0].name;
  const estimate = recent.length / recent.reduce((sum, x) => sum + 1 / x, 0);
  const budget = estimate * (bufferSec < 10 ? 0.5 : 0.8);
  let choice = sorted[0];
  for (const r of sorted) {
    if (r.kbps <= budget) choice = r;
  }
  return choice.name;
}`,
      explanation: "The harmonic mean is dominated by slow samples, which is the conservative choice for avoiding stalls: [10000, 10000, 1000] estimates 2.5 Mbps, while the arithmetic mean (7 Mbps) would pick 1080p and stall. Using only recent samples lets the player recover quickly when the network improves, and the buffer-dependent safety factor trades quality for stall protection when little video is buffered.",
    },
    {
      kind: "code",
      id: "resumable-upload",
      title: "Resume a chunked upload",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `missingChunks(totalBytes, chunkSize, receivedIndexes)` returning the chunks the client still has to upload, as `{ index, start, end }` objects (`end` exclusive) in index order. The last chunk may be shorter. `receivedIndexes` may contain duplicates.",
      requirements: ["Compute the number of chunks with Math.ceil", "Last chunk ends at totalBytes", "Skip already received chunks"],
      input: "missingChunks(10, 4, [0])",
      expectedOutput: "[ { index: 1, start: 4, end: 8 }, { index: 2, start: 8, end: 10 } ]",
      starter: `function missingChunks(totalBytes, chunkSize, receivedIndexes) {
  return [];
}
`,
      hints: [
        "There are `Math.ceil(totalBytes / chunkSize)` chunks.",
        "Chunk i covers `[i * chunkSize, Math.min((i + 1) * chunkSize, totalBytes))`.",
        "Put `receivedIndexes` in a Set for O(1) lookups.",
      ],
      tests: [
        { description: "two chunks missing", call: "missingChunks(10, 4, [0])", expected: [{ index: 1, start: 4, end: 8 }, { index: 2, start: 8, end: 10 }] },
        { description: "everything received (with duplicates)", call: "missingChunks(12, 4, [2, 0, 1, 1])", expected: [] },
        { description: "nothing received", call: "missingChunks(5, 5, [])", expected: [{ index: 0, start: 0, end: 5 }] },
        { description: "gap in the middle", call: "missingChunks(20, 5, [0, 3])", expected: [{ index: 1, start: 5, end: 10 }, { index: 2, start: 10, end: 15 }] },
        { description: "empty file", call: "missingChunks(0, 8, [])", expected: [], hidden: true },
      ],
      solution: `function missingChunks(totalBytes, chunkSize, receivedIndexes) {
  const received = new Set(receivedIndexes);
  const count = Math.ceil(totalBytes / chunkSize);
  const missing = [];
  for (let i = 0; i < count; i++) {
    if (!received.has(i)) {
      missing.push({ index: i, start: i * chunkSize, end: Math.min((i + 1) * chunkSize, totalBytes) });
    }
  }
  return missing;
}`,
      explanation: "This is the server half of a resumable upload: after a dropped connection, the client asks which parts exist and uploads only the rest. S3 multipart uploads (`ListParts`) and the tus protocol (`HEAD` returning `Upload-Offset`) expose the same idea. Chunks are typically 5–100 MB: large enough to limit request overhead, small enough that a retry is cheap.",
    },
    {
      kind: "self-check",
      id: "design-video-platform",
      title: "Design a video streaming platform",
      difficulty: "expert",
      language: "text",
      prompt: "Write a complete design for a video platform with 100k uploads/day (10 min average) and 50M daily viewers watching 40 minutes each. Cover requirements, estimates, APIs, data model, both pipelines, ABR, CDN strategy, view counting, trade-offs and failure modes.",
      requirements: ["Quantified NFRs (startup time, rebuffering)", "Storage and egress estimates", "Upload + transcoding DAG", "Manifest/segment delivery via CDN", "View counting", "Failure modes"],
      hints: [
        "Compute MB per minute for each rung of your ladder first.",
        "Keep application servers off the byte path in both directions.",
        "Ask what happens when a video goes viral one minute after publishing.",
      ],
      checklist: [
        "NFRs include startup time (e.g. p90 < 2 s) and rebuffer ratio targets",
        "Storage estimate per day from a ladder (~78 TB/day for a 10.4 Mbps ladder) and egress estimate (~45 PB/day, ~4 Tbps average)",
        "Uploads are chunked, resumable and go directly to object storage via pre-signed URLs",
        "Transcoding is a DAG of parallel, idempotent chunk × rendition tasks with retries",
        "Playback uses HLS/DASH manifests and segments served by a CDN with an origin shield",
        "Segments immutable with long TTLs; manifests short TTL or versioned",
        "ABR explained using throughput and buffer level",
        "View counts aggregated via stream processing (dedupe + batching), eventually consistent",
        "At least four failure modes with mitigations",
      ],
      solution: `Requirements: upload, process, play on all devices with seeking, view counts. NFRs: start p90 < 2 s, rebuffer < 0.5% of watch time, playback 99.99%, sources durable, playable within minutes. Out of scope: recommendations, comments, ads, live.
Estimates: 1M minutes/day uploaded x 78 MB/min = 78 TB/day renditions (~28 PB/yr) + sources; 50M x 40 min x 3 Mbps = 45 PB/day egress, ~4.2 Tbps avg.
APIs: POST /videos -> uploadId + pre-signed chunk URLs; GET /videos/{id}/upload -> received chunks; POST /videos/{id}/complete -> 202; GET /videos/{id} -> metadata + signed manifest URL; batched view beacons.
Data: metadata DB (video, renditions, status), object storage for sources/segments (lifecycle tiers), workflow state, Kafka for view events, counters store.
Write path: direct multipart upload -> event -> workflow: probe, split at GOPs, encode chunks per rendition (H.264 baseline + AV1/HEVC for popular), package CMAF + HLS/DASH manifests, thumbnails -> READY.
Read path: API returns manifest URL -> CDN edge -> origin shield -> object storage; segments immutable (max-age 1 year), manifests short TTL; multi-CDN with DNS steering; signed URLs/DRM for paid content.
ABR: player picks per segment from throughput estimate (harmonic mean) and buffer level; start low, climb.
Views: beacons -> Kafka -> stream dedupe per session/video window, filter < 30 s, aggregate per minute -> batched counter updates.
Failure modes: interrupted upload (resume), worker crash (idempotent retries, timeouts, DLQ), corrupt source (probe, sandbox, FAILED), CDN PoP outage (multi-CDN), viral cold cache (shield, collapsing, pre-warm), stale manifest (short TTL/versioning).`,
      explanation: "The rubric checks that the design is driven by the numbers (egress dominates), keeps bytes off application servers, parallelises transcoding safely, uses segment-based HTTP delivery with sensible caching, and treats view counts as an eventually consistent aggregate.",
    },
  ],

  quiz: [
    {
      id: "q-abr",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In adaptive bitrate streaming, who decides which quality is downloaded next?",
      options: ["The CDN edge server", "The origin server", "The player on the client device", "The transcoding service"],
      answer: 2,
      explanation: "The player measures its own throughput and buffer and requests the next segment from the rendition it chooses; servers just serve files.",
    },
    {
      id: "q-segments-cache",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which caching policy fits VOD segments stored at `/v/{videoId}/v3/720p/seg_00042.m4s`?",
      options: ["no-store", "max-age=5", "public, max-age=31536000, immutable", "private, no-cache"],
      answer: 2,
      explanation: "Segments never change at a given versioned path, so they can be cached for a year everywhere. Re-encodes get a new path (v4).",
    },
    {
      id: "q-egress",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many megabytes does one minute of a 2.8 Mbps rendition occupy?",
      options: ["2.8 MB", "16.8 MB", "21 MB", "168 MB"],
      answer: 2,
      explanation: "2.8 Mbit/s × 60 s = 168 Mbit; ÷ 8 = 21 MB.",
      optionNotes: [null, "That is 2.8 × 6; remember 60 seconds and 8 bits per byte.", null, "168 is megabits, not megabytes."],
    },
    {
      id: "q-views",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Displaying a view count that lags a few minutes behind reality is generally an acceptable trade-off.",
      answer: true,
      explanation: "View counts are an eventually consistent aggregate. Batching and deduplicating in a stream processor protects the database from hot-row writes; audited billing counts are computed separately.",
    },
    {
      id: "q-upload",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which choices make large uploads reliable and cheap? (Select all that apply)",
      options: ["Pre-signed URLs straight to object storage", "Chunked multipart upload with resume", "Streaming the file through the API server to validate it", "Aborting incomplete multipart uploads after a few days"],
      answers: [0, 1, 3],
      explanation: "Direct, chunked, resumable uploads keep API servers off the byte path; lifecycle rules clean up abandoned parts. Validation happens after upload in the processing pipeline.",
    },
    {
      id: "q-hls-end",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which HLS tag marks a playlist as complete (video on demand), so the player stops reloading it?",
      accepted: ["#EXT-X-ENDLIST", "EXT-X-ENDLIST"],
      explanation: "`#EXT-X-ENDLIST` signals no more segments will be added. Live playlists omit it and are refreshed periodically.",
    },
  ],

  recap: [
    "Write path: resumable direct upload → transcoding DAG → packaging (CMAF, HLS/DASH) → READY.",
    "A bitrate ladder (e.g. 240p–1080p) lets players adapt per segment; ~78 MB stored per minute for a 10.4 Mbps ladder.",
    "Egress dominates cost (tens of PB/day at scale): CDN, origin shield, efficient codecs.",
    "Segments are immutable with long TTLs; manifests are short-lived or versioned.",
    "ABR combines throughput estimates (harmonic mean) and buffer level.",
    "View counts are batched, deduplicated, eventually consistent aggregates.",
  ],

  flashcards: [
    { id: "fc-ladder", kind: "definition", front: "What is a bitrate ladder?", back: "The set of renditions (resolution + bitrate) a video is encoded into, e.g. 240p 0.4 Mbps … 1080p 5 Mbps." },
    { id: "fc-hls", kind: "concept", front: "How does HLS deliver video?", back: "A master playlist lists renditions; media playlists list 2–6 s segments; the player downloads segments over plain HTTP from a CDN." },
    { id: "fc-mb-min", kind: "syntax", front: "MB per minute for a bitrate in Mbps?", back: "`Mbps × 60 ÷ 8`. 5 Mbps → 37.5 MB/min." },
    { id: "fc-proxy", kind: "mistake", front: "Why not stream video through your API servers?", back: "They become a huge bandwidth bottleneck. Use pre-signed uploads and CDN delivery." },
    { id: "fc-harmonic", kind: "interview", front: "Why a harmonic mean for bandwidth estimates?", back: "It is dominated by slow samples, so it is conservative and resistant to one fast outlier, reducing stalls." },
  ],

  references: [
    { label: "Apple: HLS Authoring Specification", url: "https://developer.apple.com/documentation/http-live-streaming/hls-authoring-specification-for-apple-devices" },
    { label: "RFC 8216: HTTP Live Streaming", url: "https://datatracker.ietf.org/doc/html/rfc8216" },
    { label: "AWS: Amazon S3 multipart upload", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html" },
    { label: "Netflix Tech Blog: Per-Title Encode Optimization", url: "https://netflixtechblog.com/per-title-encode-optimization-7e99442b62a2" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Design a social media feed                                       */
/* -------------------------------------------------------------------------- */

const socialFeed: Lesson = {
  slug: "design-social-media-feed",
  title: "Case Study: Design a Social Media News Feed",
  level: "advanced",
  minutes: 60,
  summary: "Design a Twitter/Instagram-style home feed: the follow graph, fan-out-on-write vs fan-out-on-read, the hybrid approach for celebrities, capped feed caches, ranking and cursor pagination.",
  objectives: [
    "Estimate post, fan-out and feed-read load for a large social network",
    "Compare fan-out-on-write and fan-out-on-read and justify a hybrid",
    "Design the feed cache, ranking stage and cursor-based pagination",
    "Identify hot spots (celebrities), consistency trade-offs and failure modes",
  ],
  keyConcepts: ["Follow graph", "Fan-out-on-write (push)", "Fan-out-on-read (pull)", "Hybrid fan-out", "Feed cache (capped lists)", "Ranking", "Cursor pagination", "Celebrity / hot-key problem"],

  what: `A **news feed** is the personalised, continuously updated list of posts from the accounts a user follows (plus, on modern platforms, recommended content). Opening the app shows the newest or highest-ranked items first; scrolling loads more.

The core design question is **when** to assemble each user's feed:

- **Fan-out-on-write (push):** when someone posts, insert the post id into every follower's precomputed feed. Reads are a cheap lookup.
- **Fan-out-on-read (pull):** store posts only in the author's timeline; when a user opens the feed, fetch recent posts from everyone they follow and merge them.

Real systems use a **hybrid**: push for normal accounts, pull for accounts with millions of followers.`,

  why: `Feeds are read far more often than posts are written, read latency directly affects engagement, and the follow graph is extremely skewed: most users have hundreds of followers, a few have over 100 million.

- Pure pull makes every feed open query hundreds of timelines: expensive and slow at p99.
- Pure push makes one celebrity post trigger 100M writes, flooding queues and delaying everyone else's posts.
- Users expect new posts to appear within seconds and pagination to be stable while new posts arrive.

Getting the fan-out strategy right is the difference between a feed that loads in 100 ms and a system that falls over whenever a celebrity tweets.`,

  how: `**Write path.** \`POST /posts\` stores the post in the posts store (sharded by post id or author id) and appends its id to the **author's timeline**. A **fan-out service** consumes a \`PostCreated\` event, reads the author's follower list from the graph store in pages, and pushes \`(postId, authorId, timestamp)\` into each follower's **feed cache**: a Redis list or sorted set capped at a few hundred entries. Inactive followers can be skipped; their feeds are rebuilt on next login.

**Celebrity handling.** Authors above a follower threshold (e.g. 100k–1M) are **not fanned out**. Their posts stay in their own timeline only.

**Read path.** \`GET /feed\` reads the user's precomputed feed ids, fetches recent posts from the few celebrities they follow (pull), **merges** both by time (k-way merge), applies **ranking** (a scoring model on engagement signals, recency, relationship strength) to a candidate set, hydrates ids into full posts from a post cache, and returns a page plus a **cursor**.

**Pagination.** Cursor-based: the cursor encodes the position of the last returned item (e.g. \`(timestamp, postId)\`), so new posts arriving at the top do not shift pages and cause duplicates the way \`OFFSET\` does.`,

  subtopics: [
    {
      title: "Requirements and estimates",
      body: `**Functional:** create a post (text, media links); follow/unfollow; view a home feed of followed accounts' posts, newest/ranked first, with infinite scroll; view a user's own profile timeline.

**Non-functional:**

| Requirement | Target |
|---|---|
| Feed read latency | p99 < 200 ms |
| Post visibility | Followers see a new post within ~5 s (eventual consistency OK) |
| Availability | 99.99% for feed reads (stale feed is better than no feed) |
| Durability | Posts never lost |
| Scale | 300M DAU, accounts with 100M+ followers |

**Out of scope:** media processing (see the video case study), search, ads, direct messages, recommendation model training.

**Estimates:** 300M DAU × 0.5 posts/day = 150M posts/day ≈ **1,700 posts/s** (peak ~5k). Average 200 followers → fan-out ≈ **350k feed inserts/s** on average. Feed reads: 300M × 10 opens = 3B/day ≈ **35k reads/s** (peak ~100k). Feed cache: 300M users × 500 ids × ~16 bytes ≈ **2.4 TB** of Redis (sharded, replicated). Post bodies: 150M × 1 KB ≈ 150 GB/day.`,
    },
    {
      title: "API design",
      body: `\`\`\`text
POST /posts                   {text, mediaIds[]}  Idempotency-Key -> 201 { postId, createdAt }
POST /users/{id}/follow                                          -> 204
DELETE /users/{id}/follow                                        -> 204
GET  /feed?limit=20&cursor=<opaque>      -> { items: [post...], nextCursor }
GET  /users/{id}/posts?limit=20&cursor=  -> author timeline
\`\`\`

The cursor is **opaque** to clients (e.g. base64 of \`createdAt:postId\`, optionally signed) so the server can change its format later. Responses include hydrated posts (author name, avatar, counts) so the client needs one round trip.`,
    },
    {
      title: "Data model",
      body: `| Data | Store | Key / notes |
|---|---|---|
| Posts | Wide-column (Cassandra) or sharded SQL | \`post_id\` (time-sortable, e.g. Snowflake id) → body, author, created_at |
| Author timeline | Wide-column | partition \`author_id\`, clustering \`created_at DESC\` |
| Follow graph | Sharded SQL / graph store | \`followers(user_id, follower_id)\` and \`following(user_id, followee_id)\`: both directions stored |
| Home feed cache | Redis list / sorted set per user | \`feed:{userId}\` → last ~500 post ids, capped with \`LTRIM\` |
| Post cache | Redis / Memcached | \`post:{id}\` → hydrated post |
| Counters (likes, replies) | Sharded counters / stream aggregation | Eventually consistent |

**Time-sortable ids** (Snowflake: timestamp + machine + sequence) let you sort and paginate by id alone and avoid a separate timestamp index.`,
    },
    {
      title: "High-level architecture",
      body: `\`\`\`text
Client --> API gateway --+--> Post service --> Posts DB + author timeline
                         |          '--PostCreated--> Kafka --> Fan-out workers
                         |                                      | read followers (graph svc)
                         |                                      '--> LPUSH + LTRIM feed:{follower}  (skip celebrities, inactive users)
                         +--> Graph service --> Follow DB (+ cache)
                         '--> Feed service:
                                1. LRANGE feed:{user}           (pushed ids)
                                2. pull recent posts of followed celebrities
                                3. k-way merge -> candidates -> ranking service
                                4. hydrate from post cache -> page + cursor
\`\`\`

| Strategy | Write cost per post | Read cost per feed view | Best for |
|---|---|---|---|
| Push (fan-out-on-write) | O(followers) | O(1) list read | Normal accounts, read-heavy |
| Pull (fan-out-on-read) | O(1) | O(followees) queries + merge | Celebrities, inactive users |
| Hybrid | Push for most, pull for celebrities | 1 list read + a few pulls | Real social networks |`,
    },
    {
      title: "Deep dive: the celebrity problem and the hybrid model",
      body: `A user with 100M followers posting under pure push creates 100M feed writes. At 350k writes/s of total fan-out capacity, that single post takes ~5 minutes to reach everyone and delays all other fan-out work behind it.

Hybrid rules:

- Mark accounts above a follower threshold as **pull-only**; at read time, fetch their last N posts (heavily cached, since millions of readers request the same few posts: a perfect cache workload).
- Skip fan-out to **inactive** users (no login for 30 days); rebuild their feed from timelines on next login.
- Prioritise fan-out queues: small accounts and close friends first.

Twitter described this hybrid (precomputed home timelines in Redis plus merging high-follower accounts at read time) as the way it served hundreds of thousands of timeline reads per second.`,
    },
    {
      title: "Deep dive: ranking, pagination, consistency and failure modes",
      body: `**Ranking.** Chronological feeds are simple; ranked feeds take a few hundred candidates (pushed + pulled + recommended), compute features (author affinity, engagement so far, recency, content type), score them with a model and return the top items. Ranking runs within a latency budget (e.g. 50 ms) and falls back to chronological order if the ranker is slow.

**Pagination.** \`OFFSET 20\` breaks when new posts are inserted at the top: page 2 then repeats items from page 1. A cursor \`(createdAt, postId)\` asks for items strictly *older* than the last one seen, so it is stable and uses an index seek instead of skipping rows.

**Consistency.** Feeds are eventually consistent: a follower may see a post a few seconds late; an unfollow may take a moment to remove posts (filter at read time against the current follow set for correctness). Users should always see **their own** new post immediately (read-your-writes): insert it into their own feed synchronously or merge it client-side.

**Failure modes:**

| Failure | Effect | Mitigation |
|---|---|---|
| Fan-out backlog | Posts appear late | Autoscale workers, prioritise, skip inactive users |
| Redis feed shard lost | Some feeds empty | Replicas; rebuild from author timelines (pull) on miss |
| Celebrity post | Fan-out storm | Hybrid pull for high-follower accounts |
| Deleted post still in feeds | Shows deleted content | Filter at hydration (post cache returns tombstone) |
| Ranking service slow | Feed latency spike | Timeout and fall back to chronological |
| Hot post cache key | One cache node overloaded | Replicate hot keys, local in-process cache |`,
    },
  ],

  syntax: {
    body: "The core Redis operations for a capped, push-based feed cache:",
    code: {
      language: "bash",
      code: `# Fan-out worker: add a post id to a follower's feed and keep only the newest 500
LPUSH feed:user:42 post:9001
LTRIM feed:user:42 0 499

# Feed read: first page of 20 ids (newest first)
LRANGE feed:user:42 0 19

# Alternative with a sorted set scored by timestamp, enabling cursor reads
ZADD feed:user:42 1733650000123 post:9001
ZREVRANGEBYSCORE feed:user:42 (1733650000123 -inf LIMIT 0 20`,
    },
  },

  examples: [
    {
      id: "fanout-push-basic",
      title: "Fan-out-on-write into capped feeds",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const FEED_CAP = 3;
const followers = { alice: ["bob", "carol"], bob: ["carol"], carol: [] };
const feeds = new Map(); // userId -> array of post ids, newest first
let writes = 0;

function publish(author, postId) {
  for (const follower of followers[author]) {
    const feed = feeds.get(follower) ?? [];
    feed.unshift(postId);           // LPUSH
    feed.length = Math.min(feed.length, FEED_CAP); // LTRIM 0 cap-1
    feeds.set(follower, feed);
    writes++;
  }
}

publish("alice", "p1");
publish("bob", "p2");
publish("alice", "p3");
publish("alice", "p4");

console.log("carol's feed:", feeds.get("carol"));
console.log("bob's feed:", feeds.get("bob"));
console.log("feed writes:", writes);`,
      expectedOutput: `carol's feed: [ 'p4', 'p3', 'p2' ]
bob's feed: [ 'p4', 'p3', 'p1' ]
feed writes: 7`,
      explanation: "Each post is copied (as an id) into every follower's list, newest first, and the list is trimmed so memory per user is bounded. Reads become a single list lookup. Carol's oldest item `p1` was trimmed: deeper scrolling falls back to slower timeline queries, which is acceptable because few users scroll that far.",
    },
    {
      id: "fanout-cost",
      title: "Push vs pull: where does the work go?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function dailyCost({ postsPerDay, avgFollowers, feedReadsPerDay, avgFollowees }) {
  return {
    push: { writes: postsPerDay * (1 + avgFollowers), reads: feedReadsPerDay },
    pull: { writes: postsPerDay, reads: feedReadsPerDay * avgFollowees },
  };
}

const perSec = (n) => Math.round(n / 86400);
const c = dailyCost({ postsPerDay: 150e6, avgFollowers: 200, feedReadsPerDay: 3e9, avgFollowees: 200 });

console.log("push: " + perSec(c.push.writes) + " writes/s, " + perSec(c.push.reads) + " reads/s");
console.log("pull: " + perSec(c.pull.writes) + " writes/s, " + perSec(c.pull.reads) + " reads/s");

// One celebrity post under push:
const celebrityFollowers = 100e6;
const fanoutCapacityPerSec = 350000;
console.log("celebrity post fan-out time: " + Math.round(celebrityFollowers / fanoutCapacityPerSec) + " s");`,
      expectedOutput: `push: 348958 writes/s, 34722 reads/s
pull: 1736 writes/s, 6944444 reads/s
celebrity post fan-out time: 286 s`,
      explanation: "With 20× more feed reads than posts and 200 followees each, pull would need ~7M timeline queries per second, while push needs ~350k cheap list inserts and one read per feed view: push wins for typical users. But one 100M-follower post would occupy the entire fan-out fleet for nearly five minutes, which is why celebrities are pulled at read time.",
    },
    {
      id: "hybrid-merge",
      title: "Hybrid feed: merge pushed ids with pulled celebrity posts",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Precomputed (pushed) feed for user 42: newest first
const pushed = [
  { id: "p90", author: "friend1", ts: 1090 },
  { id: "p70", author: "friend2", ts: 1070 },
  { id: "p50", author: "friend1", ts: 1050 },
];
// Celebrities the user follows are pulled at read time (heavily cached)
const celebrityTimelines = {
  popstar: [{ id: "c95", author: "popstar", ts: 1095 }, { id: "c60", author: "popstar", ts: 1060 }],
  athlete: [{ id: "c80", author: "athlete", ts: 1080 }],
};

function buildFeed(pushedIds, followedCelebrities, limit) {
  const pulled = followedCelebrities.flatMap((name) => celebrityTimelines[name] ?? []);
  return [...pushedIds, ...pulled]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, limit)
    .map((p) => p.id + "@" + p.author);
}

console.log(buildFeed(pushed, ["popstar", "athlete"], 5));`,
      expectedOutput: `[ 'c95@popstar', 'p90@friend1', 'c80@athlete', 'p70@friend2', 'c60@popstar' ]`,
      explanation: "The pushed list is ready instantly; the few celebrity timelines are fetched from a cache shared by millions of readers and merged in. For a handful of sorted sources a concat-and-sort is fine; with many sources a k-way merge with a heap (exercise below) avoids sorting everything. Ranking would then re-order these candidates.",
    },
    {
      id: "cursor-vs-offset",
      title: "Real-world: why cursors beat OFFSET for feeds",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `let posts = [9, 8, 7, 6, 5, 4, 3, 2, 1]; // post ids, newest first

const byOffset = (offset, limit) => posts.slice(offset, offset + limit);
const byCursor = (cursor, limit) =>
  posts.filter((id) => cursor === null || id < cursor).slice(0, limit);

// Page 1 with both methods
const offsetPage1 = byOffset(0, 3);
const cursorPage1 = byCursor(null, 3);
console.log("page 1:", offsetPage1, cursorPage1);

// Two new posts arrive before the user scrolls
posts = [11, 10, ...posts];

console.log("offset page 2:", byOffset(3, 3));
console.log("cursor page 2:", byCursor(cursorPage1[cursorPage1.length - 1], 3));`,
      expectedOutput: `page 1: [ 9, 8, 7 ] [ 9, 8, 7 ]
offset page 2: [ 8, 7, 6 ]
cursor page 2: [ 6, 5, 4 ]`,
      explanation: "With OFFSET, the two new posts push everything down, so page 2 repeats 8 and 7. The cursor says \"items older than 7\", which is stable no matter what is inserted at the top. In SQL the cursor becomes `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`, an index seek rather than scanning and discarding OFFSET rows.",
    },
  ],

  visualization: {
    id: "sd-message-queue",
    caption: "Fan-out-on-write is a queue workload: each new post becomes a message that workers expand into follower feed inserts. Increase the producer rate to simulate a celebrity post and watch the backlog grow, then add consumers to see how the lag drains.",
  },

  internals: `### Why Redis lists (or sorted sets) for feeds

A feed cache entry is just a list of ~500 small ids. \`LPUSH\` + \`LTRIM\` are O(1)-ish operations (LTRIM is O(removed elements)), memory per user is bounded, and \`LRANGE 0 19\` returns the first page in microseconds. Sorted sets cost more memory but allow score-based cursors (\`ZREVRANGEBYSCORE\`) and deduplication. Feeds are a **cache**, not the source of truth: if a shard is lost, feeds are rebuilt from author timelines.

### Fan-out workers

Fan-out is implemented as a pipeline: \`PostCreated\` → Kafka (partitioned by author) → workers that page through the follower list (e.g. 5,000 ids per page) and issue pipelined Redis writes grouped by shard. Work is idempotent (inserting the same post id twice is prevented with a sorted set or deduplicated on read), so redelivery after a crash is safe.

### Snowflake ids

Twitter's Snowflake id is 64 bits: 41 bits of milliseconds since a custom epoch, 10 bits of machine id and 12 bits of per-millisecond sequence. Ids are unique without coordination and roughly time-ordered, so "newest first" is "largest id first", and cursors can be just the last id.

### Ranking pipeline

Ranked feeds are usually two-stage: **candidate generation** (pushed ids, pulled celebrities, recommendations: a few hundred to a few thousand items) followed by **ranking** (a learned model scoring each candidate) and **re-ranking/filters** (diversity, deduplication, blocked users, deleted posts). Features come from a low-latency feature store. The whole pipeline has a strict latency budget and degrades gracefully to chronological ordering.

> [!NOTE]
> Exact thresholds (what counts as a "celebrity", how many ids to cache) are tuning parameters. Derive them from your own follower distribution and fan-out capacity rather than copying numbers.`,

  mistakes: [
    {
      title: "Pure fan-out-on-write for every account",
      explanation: "Celebrity posts generate tens of millions of writes, delaying every other post's delivery and wasting work on inactive followers. Use a hybrid: pull for high-follower accounts, skip inactive users.",
    },
    {
      title: "OFFSET pagination on a live feed",
      explanation: "New items shift every subsequent page, causing duplicates (or gaps after deletions), and large offsets scan and discard rows.",
      wrong: { language: "sql", code: `SELECT * FROM posts WHERE author_id = ANY($1)\nORDER BY created_at DESC LIMIT 20 OFFSET 40;` },
      right: { language: "sql", code: `SELECT * FROM posts WHERE author_id = ANY($1)\n  AND (created_at, id) < ($2, $3)\nORDER BY created_at DESC, id DESC LIMIT 20;` },
    },
    {
      title: "Storing full post bodies in every follower's feed",
      explanation: "Copying the whole post multiplies storage by the follower count and makes edits/deletes impossible to propagate. Store ids in feeds and hydrate from a post cache at read time.",
      wrong: { language: "javascript", code: `await redis.lPush("feed:" + followerId, JSON.stringify(fullPost));` },
      right: { language: "javascript", code: `await redis.lPush("feed:" + followerId, post.id);\n// read path: ids -> MGET post:{id} from the post cache` },
    },
    {
      title: "Forgetting read-your-writes for the author",
      explanation: "If the author's own post only reaches their feed via the asynchronous fan-out, they may refresh and not see it, and post again. Insert it into the author's view synchronously or merge it in on the client.",
    },
  ],

  bestPractices: [
    "Use fan-out-on-write for typical accounts and fan-out-on-read for celebrities; skip inactive followers.",
    "Keep feed caches as capped lists of ids; hydrate posts from a shared post cache.",
    "Treat feed caches as rebuildable caches, with author timelines as the source of truth.",
    "Paginate with opaque cursors based on (timestamp, id) or time-sortable ids, never OFFSET.",
    "Make fan-out work idempotent and queue-based so retries and backlogs are safe.",
    "Give ranking a strict latency budget and fall back to chronological order.",
    "Filter deleted posts, blocks and unfollows at read time for correctness.",
  ],

  interview: [
    {
      question: "Fan-out-on-write or fan-out-on-read: which would you choose for a Twitter-like feed?",
      answer: "A hybrid. For most users, push post ids into followers' cached feeds because reads vastly outnumber writes and push makes reads a single list lookup. For accounts with very many followers, skip fan-out and pull their recent posts at read time, merging them with the precomputed feed; those posts are cached because millions of readers want the same few items. I would also skip fan-out to inactive users and rebuild their feeds on login.",
      level: "intermediate",
    },
    {
      question: "Estimate the fan-out write rate for 150M posts/day with 200 average followers.",
      answer: "150M ÷ 86,400 ≈ 1,736 posts/s; × 200 followers ≈ 347k feed inserts per second on average, with peaks perhaps 3× higher. That is why fan-out runs as a horizontally scaled queue consumer writing to a sharded Redis cluster, and why skewed accounts must be excluded.",
      level: "intermediate",
    },
    {
      question: "How do you paginate a feed that changes while the user scrolls?",
      answer: "Use a cursor that encodes the last item's sort key, e.g. (created_at, post_id) or a Snowflake id, and fetch items strictly older than it. New posts at the top do not shift later pages, so there are no duplicates, and the database uses an index seek rather than scanning OFFSET rows. The cursor is opaque to clients so its format can evolve.",
      level: "intermediate",
    },
    {
      question: "A post is deleted. How do you make sure it disappears from millions of precomputed feeds?",
      answer: "Do not try to delete it from every feed synchronously. Feeds store only ids; at hydration, the post cache/DB returns a tombstone for deleted posts and the feed service filters them out. Optionally a background job removes the id from feeds lazily. For legal takedowns the tombstone check provides immediate effect.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "fanout-cost-calculator",
      title: "Fan-out cost calculator",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `fanoutCost({ postsPerDay, avgFollowers, feedReadsPerDay, avgFollowees })` returning:\n\n```text\n{\n  push: { writes, reads },   // writes = posts × (1 + avgFollowers), reads = feedReadsPerDay\n  pull: { writes, reads },   // writes = posts, reads = feedReadsPerDay × avgFollowees\n  cheaper: \"push\" | \"pull\"  // by total writes + reads; ties go to \"push\"\n}\n```",
      requirements: ["Count the author's own timeline write in push", "Compare total operations", "Ties choose push"],
      input: "fanoutCost({ postsPerDay: 150e6, avgFollowers: 200, feedReadsPerDay: 3e9, avgFollowees: 200 })",
      expectedOutput: "cheaper: 'push'",
      starter: `function fanoutCost({ postsPerDay, avgFollowers, feedReadsPerDay, avgFollowees }) {
  return { push: {}, pull: {}, cheaper: "pull" };
}
`,
      hints: [
        "Push stores the post once plus once per follower: `postsPerDay * (1 + avgFollowers)`.",
        "Pull reads every followee's timeline on each feed view: `feedReadsPerDay * avgFollowees`.",
        "Compare `push.writes + push.reads <= pull.writes + pull.reads`.",
      ],
      tests: [
        { description: "typical social network favours push", call: "fanoutCost({ postsPerDay: 150e6, avgFollowers: 200, feedReadsPerDay: 3e9, avgFollowees: 200 })", expected: { push: { writes: 30150000000, reads: 3000000000 }, pull: { writes: 150000000, reads: 600000000000 }, cheaper: "push" } },
        { description: "celebrity-like author with rare reads favours pull", call: "fanoutCost({ postsPerDay: 1000, avgFollowers: 1000000, feedReadsPerDay: 10, avgFollowees: 5 })", expected: { push: { writes: 1000001000, reads: 10 }, pull: { writes: 1000, reads: 50 }, cheaper: "pull" } },
        { description: "tie goes to push", call: "fanoutCost({ postsPerDay: 1, avgFollowers: 1, feedReadsPerDay: 1, avgFollowees: 2 }).cheaper", expected: "push", hidden: true },
      ],
      solution: `function fanoutCost({ postsPerDay, avgFollowers, feedReadsPerDay, avgFollowees }) {
  const push = { writes: postsPerDay * (1 + avgFollowers), reads: feedReadsPerDay };
  const pull = { writes: postsPerDay, reads: feedReadsPerDay * avgFollowees };
  const cheaper = push.writes + push.reads <= pull.writes + pull.reads ? "push" : "pull";
  return { push, pull, cheaper };
}`,
      explanation: "The calculator makes the trade-off concrete: push moves work to write time (proportional to followers), pull moves it to read time (proportional to followees × reads). Read-heavy networks favour push; authors with huge audiences relative to how often those audiences read favour pull, which is the reasoning behind the hybrid model. Real costs also weigh latency (push reads are faster) and wasted work on inactive users.",
    },
    {
      kind: "code",
      id: "merge-timelines",
      title: "K-way merge of followee timelines",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `mergeTimelines(timelines, limit)` for fan-out-on-read. `timelines` is an array of arrays of posts `{ id, ts }`, each already sorted **newest first** (ts descending). Return the ids of the newest `limit` posts across all timelines, newest first; for equal `ts`, the larger `id` comes first. Do not concatenate-and-sort everything: advance one pointer per timeline (a k-way merge).",
      requirements: ["One pointer per timeline", "Stop after `limit` items", "Tie-break by id descending"],
      input: "mergeTimelines([[{ id: 9, ts: 90 }, { id: 5, ts: 50 }], [{ id: 8, ts: 80 }]], 2)",
      expectedOutput: "[ 9, 8 ]",
      starter: `function mergeTimelines(timelines, limit) {
  const result = [];
  return result;
}
`,
      hints: [
        "Keep `const pos = timelines.map(() => 0)`.",
        "Each step, scan the heads `timelines[i][pos[i]]` and pick the newest (largest ts, then largest id).",
        "Push the winner's id, advance that timeline's pointer, and stop when `limit` is reached or all heads are exhausted. A min-heap makes each step O(log k) for large k.",
      ],
      tests: [
        { description: "basic merge", call: "mergeTimelines([[{ id: 9, ts: 90 }, { id: 5, ts: 50 }], [{ id: 8, ts: 80 }]], 2)", expected: [9, 8] },
        { description: "three timelines interleave", call: "mergeTimelines([[{ id: 10, ts: 100 }, { id: 4, ts: 40 }], [{ id: 7, ts: 70 }, { id: 6, ts: 60 }], [{ id: 9, ts: 90 }, { id: 1, ts: 10 }]], 5)", expected: [10, 9, 7, 6, 4] },
        { description: "limit larger than total, with empty timelines", call: "mergeTimelines([[], [{ id: 3, ts: 30 }], [{ id: 2, ts: 20 }]], 10)", expected: [3, 2] },
        { description: "equal timestamps tie-break by id", call: "mergeTimelines([[{ id: 5, ts: 50 }], [{ id: 6, ts: 50 }], [{ id: 4, ts: 50 }]], 3)", expected: [6, 5, 4], hidden: true },
      ],
      solution: `function mergeTimelines(timelines, limit) {
  const pos = timelines.map(() => 0);
  const result = [];
  while (result.length < limit) {
    let best = -1;
    for (let i = 0; i < timelines.length; i++) {
      const head = timelines[i][pos[i]];
      if (!head) continue;
      const cur = best === -1 ? null : timelines[best][pos[best]];
      if (!cur || head.ts > cur.ts || (head.ts === cur.ts && head.id > cur.id)) best = i;
    }
    if (best === -1) break; // every timeline exhausted
    result.push(timelines[best][pos[best]].id);
    pos[best]++;
  }
  return result;
}`,
      explanation: "Because each timeline is already sorted, the newest remaining post overall is always one of the k heads. The merge touches only `limit` items (plus k comparisons per step) instead of sorting every post from every followee. With hundreds of followees, replacing the linear head scan with a heap reduces each step to O(log k). This is exactly what a fan-out-on-read feed service does at request time.",
    },
    {
      kind: "code",
      id: "cursor-pagination",
      title: "Cursor pagination over a feed",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `paginate(posts, limit, cursor)` where `posts` is an array of `{ id, ts }` sorted newest first by `(ts desc, id desc)`. `cursor` is `null` for the first page or a string `\"<ts>:<id>\"`. Return `{ items, nextCursor }`: `items` are the ids of the next `limit` posts **strictly after** the cursor position (older: smaller ts, or equal ts and smaller id). `nextCursor` is `\"<ts>:<id>\"` of the last returned item, or `null` if no posts remain after it.",
      requirements: ["Parse the cursor into numbers", "Compare by (ts, id) tuple", "Return null nextCursor on the last page"],
      input: "paginate(posts, 2, null)",
      expectedOutput: "{ items: [ 9, 8 ], nextCursor: '90:8' }",
      starter: `function paginate(posts, limit, cursor) {
  return { items: [], nextCursor: null };
}
`,
      hints: [
        "Parse with `const [cTs, cId] = cursor.split(\":\").map(Number)`.",
        "A post is after the cursor if `p.ts < cTs || (p.ts === cTs && p.id < cId)`.",
        "Take `limit` items from the filtered list; if more remained after them, build the cursor from the last item.",
      ],
      tests: [
        { description: "first page", call: "paginate([{ id: 9, ts: 90 }, { id: 8, ts: 90 }, { id: 7, ts: 80 }, { id: 6, ts: 70 }, { id: 5, ts: 60 }], 2, null)", expected: { items: [9, 8], nextCursor: "90:8" } },
        { description: "second page respects equal timestamps", call: "paginate([{ id: 9, ts: 90 }, { id: 8, ts: 90 }, { id: 7, ts: 80 }, { id: 6, ts: 70 }, { id: 5, ts: 60 }], 2, '90:8')", expected: { items: [7, 6], nextCursor: "70:6" } },
        { description: "last page has null cursor", call: "paginate([{ id: 9, ts: 90 }, { id: 8, ts: 90 }, { id: 7, ts: 80 }, { id: 6, ts: 70 }, { id: 5, ts: 60 }], 2, '70:6')", expected: { items: [5], nextCursor: null } },
        { description: "stable when newer posts are inserted at the top", call: "paginate([{ id: 12, ts: 120 }, { id: 11, ts: 110 }, { id: 9, ts: 90 }, { id: 8, ts: 90 }, { id: 7, ts: 80 }], 2, '90:8')", expected: { items: [7], nextCursor: null } },
        { description: "exact page boundary", call: "paginate([{ id: 3, ts: 30 }, { id: 2, ts: 20 }], 2, null)", expected: { items: [3, 2], nextCursor: null }, hidden: true },
      ],
      solution: `function paginate(posts, limit, cursor) {
  let remaining = posts;
  if (cursor !== null) {
    const [cTs, cId] = cursor.split(":").map(Number);
    remaining = posts.filter((p) => p.ts < cTs || (p.ts === cTs && p.id < cId));
  }
  const page = remaining.slice(0, limit);
  const hasMore = remaining.length > limit;
  const last = page[page.length - 1];
  return {
    items: page.map((p) => p.id),
    nextCursor: hasMore && last ? last.ts + ":" + last.id : null,
  };
}`,
      explanation: "The (ts, id) tuple gives a strict total order even when posts share a timestamp, so no item is skipped or repeated. Because the cursor is a position, not a count, posts inserted at the top never shift later pages. In production the cursor is base64-encoded (and possibly signed) to keep it opaque, and the filter becomes an indexed `WHERE (ts, id) < (?, ?)` query.",
    },
    {
      kind: "self-check",
      id: "design-news-feed",
      title: "Design a social media news feed",
      difficulty: "expert",
      language: "text",
      prompt: "Write a complete design for a home feed serving 300M DAU, 150M posts/day, 200 average followers and accounts with up to 100M followers. Cover requirements, estimates, APIs, data model, architecture, fan-out strategy, ranking, pagination, consistency and failure modes.",
      requirements: ["Quantified NFRs", "Fan-out and read estimates", "Hybrid fan-out justified with numbers", "Feed cache design", "Cursor pagination", "Failure modes"],
      hints: [
        "Compute push writes/s and pull reads/s and compare.",
        "How long would one 100M-follower post take to fan out at your write capacity?",
        "What is the source of truth if the feed cache disappears?",
      ],
      checklist: [
        "Estimates: ~1.7k posts/s, ~350k fan-out inserts/s, ~35k feed reads/s, ~2.4 TB feed cache",
        "Hybrid fan-out: push for normal accounts, pull for high-follower accounts, skip inactive users",
        "Feed cache is a capped list/sorted set of ids per user, rebuilt from timelines on loss",
        "Posts hydrated from a post cache; deletes handled by tombstones at read time",
        "Cursor pagination with (timestamp, id) or time-sortable ids; no OFFSET",
        "Ranking stage with latency budget and chronological fallback",
        "Read-your-writes for the author's own posts",
        "At least four failure modes with mitigations",
      ],
      solution: `Requirements: post, follow/unfollow, home feed (ranked or chronological) with infinite scroll, profile timeline. NFRs: feed p99 < 200 ms, post visible to followers < 5 s, 99.99% feed availability, posts durable.
Estimates: 150M posts/day = 1.7k/s; x200 followers = 350k inserts/s; 3B feed reads/day = 35k/s (peak ~100k); feed cache 300M x 500 ids x 16 B = 2.4 TB Redis.
APIs: POST /posts (Idempotency-Key), POST/DELETE /users/{id}/follow, GET /feed?limit&cursor -> {items, nextCursor}, GET /users/{id}/posts.
Data: posts (Cassandra, Snowflake ids), author timelines (partition author_id), follow graph both directions (sharded SQL + cache), feed:{user} capped Redis lists, post cache.
Architecture: post service -> Kafka PostCreated -> fan-out workers (page followers, pipelined LPUSH+LTRIM per shard, skip celebrities and inactive users) ; feed service: LRANGE ids + pull celebrity timelines (cached) -> k-way merge -> ranking (50 ms budget, fallback chronological) -> hydrate -> page + opaque cursor.
Hybrid justification: pull would need ~7M timeline reads/s; pure push makes a 100M-follower post take ~5 min of all fan-out capacity.
Consistency: eventual for followers; author's own post inserted synchronously; unfollows/blocks/deletes filtered at read time.
Failure modes: fan-out backlog (autoscale, priorities), Redis shard loss (replicas, rebuild from timelines), celebrity storm (pull), ranking slowness (fallback), hot post key (replicated/local cache), duplicate fan-out after retry (idempotent inserts/dedupe on read).`,
      explanation: "A strong answer quantifies both strategies to justify the hybrid, treats the feed as a rebuildable cache of ids, paginates with cursors and plans for the skewed follow graph. Interviewers also look for read-your-writes and how deletes propagate.",
    },
  ],

  quiz: [
    {
      id: "q-push-read",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In fan-out-on-write, what does a feed read usually cost?",
      options: ["One query per followee", "A single lookup of the user's precomputed feed list", "A full table scan", "A request to every follower"],
      answer: 1,
      explanation: "The work was done at write time; the read is one list lookup (plus hydration).",
    },
    {
      id: "q-celebrity",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A user with 80M followers posts. Fan-out capacity is 400k inserts/s. Under pure push, roughly how long until all followers have the post (ignoring other traffic)?",
      options: ["2 seconds", "20 seconds", "200 seconds", "2,000 seconds"],
      answer: 2,
      explanation: "80,000,000 ÷ 400,000 = 200 s, while all other fan-out work waits. Hence pull-at-read for celebrities.",
    },
    {
      id: "q-offset-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report seeing the same posts again on page 2 after new posts arrive. The API uses `LIMIT 20 OFFSET 20`. Fix?",
      options: ["Increase the page size", "Cache page 1 longer", "Use a cursor on (created_at, id) and fetch strictly older items", "Sort ascending"],
      answer: 2,
      explanation: "OFFSET counts rows from the current top, which moves as posts arrive. A cursor anchors to the last item seen.",
    },
    {
      id: "q-ids-only",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Feed caches should store full post bodies for each follower to avoid a hydration lookup.",
      answer: false,
      explanation: "Storing ids keeps memory bounded and lets edits and deletes take effect via the shared post cache.",
    },
    {
      id: "q-hybrid",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which techniques belong in a hybrid feed design? (Select all that apply)",
      options: ["Push post ids to followers of normal accounts", "Pull recent posts of high-follower accounts at read time", "Skip fan-out to users inactive for 30+ days", "Fan out full posts synchronously inside the POST /posts request"],
      answers: [0, 1, 2],
      explanation: "Fan-out is asynchronous (queue-based); doing it inside the request would make posting slow and fragile.",
    },
    {
      id: "q-snowflake",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Twitter's 64-bit, roughly time-ordered, coordination-free id scheme is called ____.",
      accepted: ["Snowflake", "snowflake", "Snowflake id", "snowflake ids"],
      explanation: "Snowflake ids combine a millisecond timestamp, a machine id and a sequence number, so sorting by id approximates sorting by time.",
    },
  ],

  recap: [
    "Feeds are read-heavy: ~35k reads/s vs ~1.7k posts/s at 300M DAU, but fan-out multiplies writes to ~350k/s.",
    "Push (fan-out-on-write) makes reads cheap; pull (fan-out-on-read) makes writes cheap; use a hybrid.",
    "Celebrities are pulled at read time; inactive users are skipped and rebuilt on login.",
    "Feed caches hold capped lists of ids; posts are hydrated from a shared cache; the cache is rebuildable.",
    "K-way merge combines sorted timelines efficiently; ranking reorders candidates within a latency budget.",
    "Cursor pagination on (timestamp, id) is stable; OFFSET duplicates items on live feeds.",
  ],

  flashcards: [
    { id: "fc-push-pull", kind: "definition", front: "Fan-out-on-write vs fan-out-on-read?", back: "Write: copy post ids into followers' feeds at post time (cheap reads). Read: merge followees' timelines at read time (cheap writes)." },
    { id: "fc-celeb", kind: "interview", front: "How do you handle accounts with 100M followers?", back: "Do not fan out their posts; pull their recent posts at read time from a heavily cached timeline and merge." },
    { id: "fc-ltrim", kind: "syntax", front: "Redis commands to push and cap a feed at 500?", back: "`LPUSH feed:u post:id` then `LTRIM feed:u 0 499`." },
    { id: "fc-offset", kind: "mistake", front: "Why not OFFSET for feed pagination?", back: "New posts shift rows, causing duplicates; large offsets scan and discard rows. Use a (ts, id) cursor." },
    { id: "fc-kmerge", kind: "concept", front: "Why k-way merge for pull feeds?", back: "Each timeline is sorted, so the next newest post is always among the k heads; you only touch `limit` items." },
  ],

  references: [
    { label: "Redis: LTRIM (capped lists)", url: "https://redis.io/docs/latest/commands/ltrim/" },
    { label: "X/Twitter Engineering: Announcing Snowflake", url: "https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake" },
    { label: "PostgreSQL: Row constructor comparison", url: "https://www.postgresql.org/docs/current/functions-comparisons.html#ROW-WISE-COMPARISON" },
    { label: "Apache Cassandra: Data modeling", url: "https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/index.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const caseStudiesMedia: Module = {
  slug: "case-studies-media",
  title: "Case Studies III: Video Streaming and Social Feeds",
  level: "advanced",
  introduction: `Two read-dominated case studies at internet scale. The video platform is shaped by bandwidth: petabytes of daily egress, a transcoding pipeline that turns one upload into dozens of segment files, and players that adapt quality segment by segment. The social feed is shaped by a skewed follow graph: precomputing feeds is cheap for most users but catastrophic for celebrities, so the design blends push and pull. Both follow the full interview structure with estimates, APIs, data models, architecture, deep dives, trade-offs and failure modes.`,
  objectives: [
    "Size bandwidth- and storage-heavy systems and let the numbers choose CDN and caching strategies",
    "Design asynchronous pipelines (transcoding, fan-out) as idempotent, queue-driven work",
    "Choose between precomputation (push) and on-demand computation (pull) using cost estimates",
    "Implement core algorithms: ABR selection, resumable uploads, k-way merge and cursor pagination",
  ],
  lessons: [videoStreaming, socialFeed],
  quiz: [
    {
      id: "m11-precompute",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Pre-transcoding every rendition and fan-out-on-write share which trade-off?",
      options: ["Both trade consistency for availability", "Both spend work and storage at write time to make reads fast and cheap", "Both require strong consistency", "Both eliminate the need for caching"],
      answer: 1,
      explanation: "Each precomputes results before anyone asks, which pays off when reads vastly outnumber writes, and wastes work on content nobody reads (long-tail videos, inactive followers).",
    },
    {
      id: "m11-cdn",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In a video platform, the CDN typically serves the vast majority of segment requests, with the origin seeing only cache misses.",
      answer: true,
      explanation: "Immutable segments and skewed popularity give very high edge hit ratios; an origin shield further collapses misses.",
    },
    {
      id: "m11-hot",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are hot-spot problems in these designs, and handled by aggregation or pulling instead of per-event writes? (Select all that apply)",
      options: ["View counts on a viral video", "Fan-out of a celebrity's post", "Uploading a single 2 GB file", "A rendition segment requested by millions (served from CDN)"],
      answers: [0, 1],
      explanation: "View counts are batched in a stream processor; celebrity posts are pulled at read time. A single upload is not a hot spot, and popular segments are a caching win rather than a write problem.",
    },
    {
      id: "m11-egress",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "10M viewers watch 60 minutes each per day at 2 Mbps. What is the daily egress?",
      options: ["~0.9 PB", "~9 PB", "~90 PB", "~900 TB per hour"],
      answer: 1,
      explanation: "10M × 3,600 s × 2 Mbit/s = 7.2 × 10¹⁶ bits = 9 × 10¹⁵ bytes ≈ 9 PB per day.",
    },
    {
      id: "m11-cursor",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which pagination approach keeps pages stable when new items are inserted at the top?",
      options: ["OFFSET/LIMIT", "Cursor based on the last item's (timestamp, id)", "Random sampling", "Page numbers cached on the client"],
      answer: 1,
      explanation: "A cursor anchors to a position in the ordering rather than a row count.",
    },
  ],
  assignment: {
    title: "Short-video app (TikTok-style) design",
    brief: "Combine both case studies: design a short-video app with 100M DAU where users upload 15–60 s clips and scroll a personalised feed of videos from followed creators plus recommendations.",
    requirements: [
      "Estimates: uploads/day, storage per day across a bitrate ladder, egress per day, feed reads/s",
      "Upload + transcoding pipeline with resumable uploads and a DAG of idempotent tasks",
      "Feed design using a hybrid fan-out strategy with cursor pagination and a prefetch strategy for the next videos",
      "Implement in JavaScript: an ABR rendition chooser and a k-way merge of followed creators' timelines with cursor pagination",
      "Failure-mode table covering both the video and the feed paths",
    ],
    acceptanceCriteria: [
      "Every storage/delivery decision is justified by an estimate",
      "No application server sits on the upload or playback byte path",
      "Celebrity creators do not trigger synchronous mass fan-out",
      "The JavaScript functions pass tests for unsorted ladders, empty timelines and stable pagination",
    ],
    stretchGoals: ["Model how prefetching the next 3 videos at low bitrate affects startup time and wasted egress when users swipe away"],
  },
  summary: [
    "Video platforms are bandwidth systems: estimate egress first, then design CDN, codecs and ABR around it.",
    "Transcoding and feed fan-out are asynchronous, queue-driven, idempotent pipelines.",
    "Precompute (push, pre-transcode) for the popular majority; compute on demand (pull, lazy packaging) for the extremes.",
    "Cursor pagination, capped id caches and batched counters keep read paths fast under constant change.",
  ],
};

export default caseStudiesMedia;
