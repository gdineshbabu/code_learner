import type { Lesson } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Incident response, on-call and blameless postmortems                        */
/* -------------------------------------------------------------------------- */

const incidentResponse: Lesson = {
  slug: "incident-response",
  title: "Incident Response, On-Call and Blameless Postmortems",
  level: "intermediate",
  minutes: 40,
  summary: "Run incidents in a calm, structured way: sustainable on-call, severity levels, clear roles (incident commander, operations, communications), mitigation before root cause, runbooks, and blameless postmortems that produce real improvements.",
  objectives: [
    "Design a sustainable on-call rotation with escalation policies",
    "Classify incidents by severity and declare them early",
    "Assign incident roles and explain why the incident commander does not debug",
    "Prioritise mitigation (rollback, failover, feature flag off) over root-cause analysis",
    "Measure detection, acknowledgement, mitigation and resolution times and write a blameless postmortem",
  ],
  keyConcepts: ["On-call rotation", "Escalation policy", "Severity levels", "Incident commander", "Communications lead", "Mitigation first", "Runbooks", "Status page", "MTTA / MTTR", "Blameless postmortem", "Action items"],

  what: `An **incident** is an unplanned event that degrades or threatens a service users depend on, serious enough to need a coordinated response rather than a normal ticket. **Incident response** is the process that takes an incident from detection to recovery and learning:

1. **Detect**: an alert (ideally an SLO burn-rate alert), a customer report or an engineer notices.
2. **Triage and declare**: assign a severity and open an incident channel.
3. **Mobilise**: page the right people and assign roles.
4. **Mitigate**: stop the user impact as fast as possible.
5. **Resolve**: fix the underlying problem properly.
6. **Learn**: a **blameless postmortem** with tracked action items.

**On-call** is the rotation of engineers who respond to pages outside normal working patterns, supported by **runbooks**: written procedures for known alerts.`,

  why: `Every production system fails eventually; what differs between organisations is how long users suffer and whether the same failure repeats.

Without a process, incidents turn chaotic: ten people debug the same thing in parallel, nobody updates customers, two engineers roll back conflicting changes, and the knowledge gained disappears into a chat log. Unstructured response stretches a 10-minute problem into a 3-hour outage.

A defined process (roles, severity levels, communication cadence, postmortems) shortens time to mitigation, keeps stakeholders informed, protects responders from burnout and, through blameless learning, reduces how often incidents happen at all.`,

  how: `Most organisations adapt the **Incident Command System**, used by emergency services and described in Google's SRE book:

- An **incident commander (IC)** owns the incident: sets priorities, assigns work, decides. The IC coordinates and **does not debug**.
- An **operations lead** (and helpers) investigates and changes production. Only this group touches systems, avoiding conflicting changes.
- A **communications lead** posts regular internal and external updates (status page, support, executives) on a fixed cadence.
- A **scribe** keeps a timestamped timeline in the incident channel or document.

For small incidents one person may hold several roles; the point is that each role is explicitly held by someone. Handoffs are explicit ("I am handing IC to Priya, confirm?").

The guiding rule is **mitigate first**: roll back the last deploy, fail over to another region, disable a feature flag, shed load or scale out. Root cause analysis comes after users are safe.`,

  subtopics: [
    {
      title: "Sustainable on-call and escalation",
      body: `A healthy rotation has:

- **Enough people**: at least 6 to 8 engineers per rotation (or two sites "follow the sun") so each person is on call about one week in six or more.
- **A primary and a secondary**: if the primary does not acknowledge within a set time (often 5 minutes), the page escalates to the secondary, then to a manager.
- **Bounded load**: Google SRE aims for no more than about **two incidents per 12-hour shift**, so each one can be handled and followed up properly.
- **Actionable pages only**: every page needs a human action and has a runbook. Pages that are routinely ignored are deleted or downgraded.
- **Compensation and handover**: time off or pay for out-of-hours work, and a handover note at the end of each shift.`,
      code: {
        language: "yaml",
        code: `# Escalation policy (PagerDuty/Opsgenie style, expressed as data)
name: checkout-primary
rules:
  - delay_minutes: 0
    targets: [schedule: checkout-primary]
  - delay_minutes: 5          # not acknowledged in 5 minutes -> escalate
    targets: [schedule: checkout-secondary]
  - delay_minutes: 15
    targets: [user: engineering-manager-payments]
repeat: 2                     # cycle through the rules twice before giving up`,
      },
    },
    {
      title: "Severity levels and declaring early",
      body: `Severity sets the response: who is paged, how often to communicate, whether executives are informed.

| Severity | Typical definition | Response |
|---|---|---|
| SEV1 | Critical: large share of users cannot use the core product, data loss, or a security breach | All hands, IC + comms lead, status page, updates every 30 min |
| SEV2 | Major: significant degradation or a key feature down for some users | On-call team, IC, status page, updates hourly |
| SEV3 | Minor: limited impact, workaround exists | On-call handles during working hours |
| SEV4 | Cosmetic or internal-only issue | Normal ticket |

**Declare early and adjust later.** Downgrading a SEV2 to a SEV3 costs little; discovering an hour in that a "small glitch" was a SEV1 costs a lot. Many teams let anyone declare an incident with a chat command.`,
    },
    {
      title: "Mitigation before root cause",
      body: `Common mitigations, roughly from fastest to slowest:

1. **Disable a feature flag** or kill switch.
2. **Roll back** the most recent deploy or config change (most incidents follow a change).
3. **Fail over** traffic to a healthy region or replica.
4. **Shed or rate-limit** load; scale out.
5. **Block** an abusive client or bad input.

Ask "what changed?" first: deploys, config pushes, feature flag flips, certificate expiry, dependency incidents, traffic spikes. Roll back even if you are not sure the change is responsible; a rollback that does not help still rules out a hypothesis.`,
    },
    {
      title: "Runbooks and communication",
      body: `A **runbook** (or playbook) is linked from each alert and tells a tired engineer at 3 a.m. what the alert means, how to confirm impact, which dashboards to open and which safe actions to try. Good runbooks are short, tested during game days, and increasingly automated ("click to run the failover script").

**Communication** follows a template and cadence so stakeholders stop interrupting responders:`,
      code: {
        language: "text",
        code: `[SEV2] Checkout errors - update #3 - 14:45 UTC
Impact: ~12% of checkout attempts fail with a 502 in eu-west-1. Other regions unaffected.
Current status: Mitigating. Rolled back release 2026.03.04-2 at 14:31; error rate falling.
Next steps: Confirm recovery, then investigate the connection pool change.
IC: Priya S.  Ops: Marco T.  Comms: Lena K.
Next update: 15:15 UTC or sooner if status changes.`,
      },
    },
    {
      title: "Blameless postmortems",
      body: `A **postmortem** (post-incident review) is written for every significant incident (e.g. every SEV1/SEV2 or any incident consuming > 20% of an error budget). **Blameless** means it focuses on how the system and process allowed a reasonable person to make a mistake, not on who made it. People who fear blame hide information, and hidden information means the same failure repeats.

A typical structure:

- **Summary** and **impact** (users affected, duration, error budget consumed, revenue).
- **Timeline** with timestamps (start, detection, acknowledgement, mitigation, resolution).
- **Root causes and contributing factors**: usually several ("the deploy had a bug" *and* "canary analysis was disabled" *and* "the alert threshold was too high").
- **What went well, what went badly, where we got lucky.**
- **Action items**, each with an owner, priority and due date, tracked in the normal backlog. A postmortem without completed action items is just a story.

Prefer "how did this make sense at the time?" to "why did you do that?", and avoid a single "root cause"; complex systems fail through combinations.`,
    },
  ],

  syntax: {
    body: "Incident timelines and metrics come from timestamps. Definitions vary between organisations; agree on yours and write them down. A common set:",
    code: {
      language: "text",
      code: `start ──────► detected ──────► acknowledged ──────► mitigated ──────► resolved
  │  time to detect │ time to ack (TTA) │                    │                 │
  │◄──────────────────────── time to mitigate (TTM) ────────►│                 │
  │◄─────────────────────────────── time to resolve (TTR) ──────────────────►│

MTTD / MTTA / MTTM / MTTR = mean of each duration across incidents in a period.
DORA's "failed deployment recovery time" is the time to restore service after a bad change.`,
    },
  },

  examples: [
    {
      id: "incident-timeline",
      title: "Computing incident durations from a timeline",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const events = [
  { type: "start", at: "2026-03-04T14:02:00Z" },
  { type: "detected", at: "2026-03-04T14:09:00Z" },
  { type: "acknowledged", at: "2026-03-04T14:12:00Z" },
  { type: "mitigated", at: "2026-03-04T14:31:00Z" },
  { type: "resolved", at: "2026-03-04T16:05:00Z" },
];

const minute = (type) => Date.parse(events.find((e) => e.type === type).at) / 60000;

console.log("time to detect:", minute("detected") - minute("start"), "min");
console.log("time to acknowledge:", minute("acknowledged") - minute("detected"), "min");
console.log("time to mitigate:", minute("mitigated") - minute("start"), "min");
console.log("time to resolve:", minute("resolved") - minute("start"), "min");`,
      expectedOutput: `time to detect: 7 min
time to acknowledge: 3 min
time to mitigate: 29 min
time to resolve: 123 min`,
      explanation: "Users suffered for 29 minutes (until mitigation), not 123: resolution includes the calmer work of fixing the code properly after the rollback. Tracking these separately shows where to invest: here, 7 minutes to detect suggests the alerting is reasonable, and most of the impact was spent investigating before rolling back.",
    },
    {
      id: "escalation-sim",
      title: "Simulating an escalation policy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const policy = [
  { delay: 0, target: "primary (alice)" },
  { delay: 5, target: "secondary (bob)" },
  { delay: 15, target: "engineering manager (carol)" },
];

function simulate(ackAtMinute) {
  for (const step of policy) {
    if (step.delay >= ackAtMinute) break;
    console.log("min " + step.delay + ": page " + step.target);
  }
  console.log("min " + ackAtMinute + ": acknowledged, escalation stops");
}

simulate(12);`,
      expectedOutput: `min 0: page primary (alice)
min 5: page secondary (bob)
min 12: acknowledged, escalation stops`,
      explanation: "The primary did not acknowledge within 5 minutes (asleep, phone on silent, in a tunnel), so the secondary was paged. Escalation guarantees that a page is never silently dropped. Frequent escalations to the secondary are a signal to check the primary's notification settings or rotation health.",
    },
    {
      id: "incident-bot",
      title: "Declaring and running an incident in chat",
      level: "advanced",
      language: "text",
      code: `/incident declare sev2 "Checkout returning 502s in eu-west-1"
  -> created #inc-2026-03-04-checkout-502, paged checkout on-call, opened status page draft
/incident role ic @priya
/incident role ops @marco
/incident role comms @lena
14:12 marco: error rate 12% since 14:02, matches deploy 2026.03.04-2 at 14:01
14:14 priya: decision: roll back 2026.03.04-2. Marco executes, Lena posts update.
14:31 marco: rollback complete, 5xx back to 0.05%
/incident status mitigated
16:05 marco: fix for pool size merged and deployed behind canary
/incident resolve
  -> timeline exported to postmortem doc, follow-up reminder set for 5 working days`,
      explanation: "Incident tooling (incident.io, PagerDuty, FireHydrant, Rootly or a home-grown Slack bot) automates the boring parts: channel creation, paging, role assignment, timestamps and a timeline export for the postmortem. Note the explicit decision made by the IC and executed by the ops lead.",
    },
    {
      id: "postmortem-actions",
      title: "Real-world: postmortem action items",
      level: "real-world",
      language: "text",
      code: `Contributing factors
1. Release 2026.03.04-2 reduced the DB connection pool from 50 to 5 (typo in a config default).
2. Canary analysis only checked latency, not 5xx rate, so the canary passed.
3. The fast-burn alert fired 7 minutes after impact began; the runbook did not mention rollback.

Action items (tracked in JIRA, reviewed weekly)
| # | Action                                                     | Type      | Owner | Due        |
| 1 | Validate pool size bounds at startup (fail if < 20)        | Prevent   | marco | 2026-03-11 |
| 2 | Add 5xx ratio to canary analysis                           | Detect    | priya | 2026-03-18 |
| 3 | Add "roll back the last deploy" as step 1 in the runbook   | Mitigate  | lena  | 2026-03-06 |
| 4 | Config defaults reviewed by service owners (CODEOWNERS)    | Process   | team  | 2026-03-25 |`,
      explanation: "Good action items are specific, owned, dated and categorised (prevent, detect, mitigate, process). Notice there is no 'be more careful' item: the fixes change the system so the same human slip is caught automatically next time.",
    },
  ],

  internals: `### Why the incident commander must not debug

Debugging narrows attention to one hypothesis; coordination needs a wide view (who is doing what, when to escalate, what customers know). When the most senior engineer becomes IC *and* debugs, nobody notices that the incident has quietly lasted two hours or that two people are changing the same system. Separating roles is borrowed from the Incident Command System used by fire services since the 1970s.

### Why mean times can mislead

Incident durations have a long tail: most are short, a few are very long. A mean is dominated by the outliers and swings wildly between months with few incidents. Many teams report the **median** and the **p90**, look at trends over quarters, and treat the metrics as a prompt for questions, not as targets to game (declaring incidents later shortens "MTTR" while hurting users).

### Detection is part of the system

Time to detect depends on alerting design: burn-rate alerts with a 5-minute short window cannot fire faster than a few minutes after impact begins. Synthetic probes and customer-facing error tracking reduce detection time. Every postmortem should ask "how could we have detected this sooner?".

### Learning from near misses

Mature organisations also review **near misses** and run **game days** and **chaos experiments** (deliberately failing a dependency in a controlled way) to test runbooks, alerts and failover before a real incident does it for them.`,

  mistakes: [
    {
      title: "Debugging for an hour before rolling back",
      explanation: "Teams often keep investigating a bad deploy because they \"almost have it\". Users suffer the whole time. If a change preceded the impact, roll it back first and debug in staging.",
    },
    {
      title: "Blaming individuals in the postmortem",
      explanation: "\"The engineer ran the wrong command\" ends the analysis and teaches people to hide mistakes. Ask why the command was easy to run against production without confirmation, and fix that.",
      wrong: { language: "text", code: "Root cause: Dave deleted the production table by mistake.\nAction: Dave to be more careful." },
      right: { language: "text", code: "Contributing factors: production and staging shells looked identical; the CLI\nallowed DROP TABLE without confirmation; backups had not been restore-tested.\nActions: colour-coded prod prompt; require --confirm for destructive commands;\nmonthly automated restore test." },
    },
    {
      title: "Paging on non-actionable alerts",
      explanation: "If on-call routinely acknowledges and ignores a page, it trains everyone to ignore pages. Delete it, convert it to a ticket, or fix the threshold.",
    },
    {
      title: "Silent incidents",
      explanation: "Without regular updates, support and executives interrupt responders with \"any news?\". Post updates on a fixed cadence even when the update is \"still investigating\".",
    },
  ],

  bestPractices: [
    "Make declaring an incident cheap and encouraged; downgrade later if needed.",
    "Always assign an incident commander who coordinates rather than debugs.",
    "Mitigate first: roll back, fail over or flip a flag before searching for root cause.",
    "Link a tested runbook from every paging alert.",
    "Communicate on a fixed cadence with a template: impact, status, next steps, next update time.",
    "Write blameless postmortems with owned, dated action items, and track their completion.",
  ],

  interview: [
    {
      question: "Walk me through how you would handle a production incident.",
      answer: "Acknowledge the page, assess user impact and declare an incident with a severity. Open a channel, assign an incident commander, operations and communications roles. Ask what changed and mitigate as fast as possible (roll back, disable a flag, fail over). Communicate on a cadence. Once mitigated, resolve the underlying issue, then write a blameless postmortem with owned action items covering prevention, detection and mitigation.",
      level: "intermediate",
    },
    {
      question: "What does 'blameless' mean in a postmortem, and why does it matter?",
      answer: "It assumes people acted reasonably with the information they had, and looks for the system and process conditions that allowed the error. Blame makes people hide information and avoid reporting near misses, so the organisation stops learning. Accountability remains, in the form of owning action items, not punishment.",
      level: "beginner",
    },
    {
      question: "What makes an on-call rotation sustainable?",
      answer: "Enough people (6 to 8 per rotation or follow-the-sun), a primary and secondary with escalation, a bounded number of pages per shift, only actionable alerts with runbooks, handover notes, compensation for out-of-hours work, and a regular review of what paged and why, with toil-reduction work prioritised.",
      level: "intermediate",
    },
    {
      question: "Why is MTTR a tricky metric?",
      answer: "Durations are long-tailed so means are dominated by outliers, definitions differ (mitigated vs fully resolved), small sample sizes make month-to-month comparisons noisy, and targeting it creates incentives to declare late or close early. Use medians and percentiles, look at trends, and use the metric to ask questions.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "incident-metrics",
      title: "Incident timeline metrics",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`incidentMetrics(events)\`. \`events\` is an array of \`{ type, at }\` objects in **any order**, where \`type\` is one of \`"start"\`, \`"detected"\`, \`"acknowledged"\`, \`"mitigated"\`, \`"resolved"\` and \`at\` is an ISO-8601 timestamp.

Return \`{ ttd, tta, ttm, ttr }\` in whole minutes:
- \`ttd\` = detected − start
- \`tta\` = acknowledged − detected
- \`ttm\` = mitigated − start
- \`ttr\` = resolved − start

If either timestamp needed for a value is missing, that value is \`null\`.`,
      requirements: ["Handle unordered events", "Return minutes as numbers", "Return null for any metric whose events are missing"],
      input: "incidentMetrics([{ type: \"resolved\", at: \"2026-03-04T16:05:00Z\" }, { type: \"start\", at: \"2026-03-04T14:02:00Z\" }, { type: \"detected\", at: \"2026-03-04T14:09:00Z\" }, { type: \"acknowledged\", at: \"2026-03-04T14:12:00Z\" }, { type: \"mitigated\", at: \"2026-03-04T14:31:00Z\" }])",
      expectedOutput: "{ ttd: 7, tta: 3, ttm: 29, ttr: 123 }",
      starter: `function incidentMetrics(events) {
  const t = (i) => Date.parse(events[i].at) / 60000;
  return { ttd: t(1) - t(0), tta: t(2) - t(1), ttm: t(3) - t(0), ttr: t(4) - t(0) };
}
`,
      hints: [
        "Build a lookup `{ start: minutes, detected: minutes, ... }` from the array first, so order does not matter.",
        "Write `diff(from, to)` that returns `null` when either key is missing, otherwise `Math.round(to - from)`.",
      ],
      tests: [
        {
          description: "unordered full timeline",
          call: "incidentMetrics([{ type: \"resolved\", at: \"2026-03-04T16:05:00Z\" }, { type: \"start\", at: \"2026-03-04T14:02:00Z\" }, { type: \"detected\", at: \"2026-03-04T14:09:00Z\" }, { type: \"acknowledged\", at: \"2026-03-04T14:12:00Z\" }, { type: \"mitigated\", at: \"2026-03-04T14:31:00Z\" }])",
          expected: { ttd: 7, tta: 3, ttm: 29, ttr: 123 },
        },
        {
          description: "ongoing incident (not yet mitigated)",
          call: "incidentMetrics([{ type: \"start\", at: \"2026-05-01T09:00:00Z\" }, { type: \"detected\", at: \"2026-05-01T09:20:00Z\" }, { type: \"acknowledged\", at: \"2026-05-01T09:21:00Z\" }])",
          expected: { ttd: 20, tta: 1, ttm: null, ttr: null },
        },
        {
          description: "crosses midnight",
          call: "incidentMetrics([{ type: \"start\", at: \"2026-05-01T23:50:00Z\" }, { type: \"detected\", at: \"2026-05-01T23:55:00Z\" }, { type: \"acknowledged\", at: \"2026-05-02T00:05:00Z\" }, { type: \"mitigated\", at: \"2026-05-02T00:40:00Z\" }, { type: \"resolved\", at: \"2026-05-02T02:00:00Z\" }])",
          expected: { ttd: 5, tta: 10, ttm: 50, ttr: 130 },
          hidden: true,
        },
        {
          description: "start unknown",
          call: "incidentMetrics([{ type: \"detected\", at: \"2026-05-01T10:00:00Z\" }, { type: \"acknowledged\", at: \"2026-05-01T10:04:00Z\" }])",
          expected: { ttd: null, tta: 4, ttm: null, ttr: null },
          hidden: true,
        },
      ],
      solution: `function incidentMetrics(events) {
  const at = {};
  for (const e of events) at[e.type] = Date.parse(e.at) / 60000;

  const diff = (from, to) =>
    at[from] === undefined || at[to] === undefined ? null : Math.round(at[to] - at[from]);

  return {
    ttd: diff("start", "detected"),
    tta: diff("detected", "acknowledged"),
    ttm: diff("start", "mitigated"),
    ttr: diff("start", "resolved"),
  };
}`,
      explanation: "Incident tooling derives these numbers from timeline events exactly like this. Indexing by type makes the function robust to event order, and returning null instead of a misleading number matters: an ongoing incident has no time to mitigate yet, and averaging in a zero would make the team look faster than it is.",
    },
    {
      kind: "code",
      id: "classify-severity",
      title: "Classify incident severity",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`severity(impact)\` returning \`"SEV1"\`, \`"SEV2"\`, \`"SEV3"\` or \`"SEV4"\`. \`impact\` has \`{ usersAffectedPct, dataLoss, securityBreach, revenueImpacting }\` (a number 0 to 100 and three booleans).

- SEV1: a security breach, data loss, or at least 50% of users affected
- SEV2: otherwise, at least 10% of users affected, or revenue impacting
- SEV3: otherwise, any users affected (more than 0%)
- SEV4: otherwise`,
      requirements: ["Check the most severe conditions first", "Use inclusive thresholds (>= 50, >= 10)", "Return SEV4 when no users are affected"],
      input: "severity({ usersAffectedPct: 12, dataLoss: false, securityBreach: false, revenueImpacting: false })",
      expectedOutput: "'SEV2'",
      starter: `function severity(impact) {
  if (impact.usersAffectedPct >= 50) return "SEV1";
  if (impact.usersAffectedPct >= 10) return "SEV2";
  return "SEV3";
}
`,
      hints: [
        "Order the checks from SEV1 to SEV4 and return early.",
        "The starter ignores the boolean flags and never returns SEV4.",
      ],
      tests: [
        { description: "12% of users", call: "severity({ usersAffectedPct: 12, dataLoss: false, securityBreach: false, revenueImpacting: false })", expected: "SEV2" },
        { description: "security breach with few users", call: "severity({ usersAffectedPct: 1, dataLoss: false, securityBreach: true, revenueImpacting: false })", expected: "SEV1" },
        { description: "small revenue-impacting issue", call: "severity({ usersAffectedPct: 2, dataLoss: false, securityBreach: false, revenueImpacting: true })", expected: "SEV2" },
        { description: "internal only", call: "severity({ usersAffectedPct: 0, dataLoss: false, securityBreach: false, revenueImpacting: false })", expected: "SEV4", hidden: true },
        { description: "boundary 50%", call: "severity({ usersAffectedPct: 50, dataLoss: false, securityBreach: false, revenueImpacting: false })", expected: "SEV1", hidden: true },
        { description: "minor", call: "severity({ usersAffectedPct: 3, dataLoss: false, securityBreach: false, revenueImpacting: false })", expected: "SEV3", hidden: true },
      ],
      solution: `function severity({ usersAffectedPct, dataLoss, securityBreach, revenueImpacting }) {
  if (securityBreach || dataLoss || usersAffectedPct >= 50) return "SEV1";
  if (usersAffectedPct >= 10 || revenueImpacting) return "SEV2";
  if (usersAffectedPct > 0) return "SEV3";
  return "SEV4";
}`,
      explanation: "Encoding severity criteria removes the debate during the stressful first minutes. Real definitions also consider duration, contractual SLAs and regulatory exposure, but the principle is the same: check the most severe conditions first, and some conditions (a security breach) are SEV1 regardless of how many users noticed.",
    },
    {
      kind: "self-check",
      id: "write-postmortem",
      title: "Write a blameless postmortem",
      difficulty: "medium",
      language: "text",
      prompt: "Scenario: at 02:10 UTC a TLS certificate for api.example.com expired. Mobile apps failed all API calls. A customer tweet was noticed by support at 02:48, the on-call engineer was paged at 02:52, acknowledged at 03:01, and renewed and deployed the certificate at 03:25. Automatic renewal had silently failed for 30 days because a DNS API token had been rotated. Write a blameless postmortem: summary, impact, timeline, contributing factors, what went well/badly, and at least four action items.",
      requirements: ["Timeline with time to detect, acknowledge and mitigate", "At least three contributing factors with no individual blamed", "Action items with owners, due dates and type (prevent/detect/mitigate)"],
      hints: [
        "Detection came from a customer, not monitoring: that is a contributing factor on its own.",
        "Why did renewal fail silently, and why was nobody alerted about a certificate expiring in 7 days?",
        "Action items should change the system, for example certificate expiry monitoring.",
      ],
      checklist: [
        "Impact states who was affected and for how long (75 minutes)",
        "Timeline lists start, detection, page, acknowledgement and mitigation with timestamps",
        "Time to detect (38 min), acknowledge (9 min from page) and mitigate (75 min) are computed",
        "Contributing factors include the silent renewal failure, the missing expiry alert and the token rotation process",
        "No sentence blames a named person",
        "At least four action items, each with owner, due date and type",
      ],
      solution: `Summary: The api.example.com TLS certificate expired at 02:10 UTC. All mobile API calls failed for
75 minutes until a renewed certificate was deployed at 03:25. SEV1.

Impact: 100% of mobile app users (about 180k sessions) could not load data. Web used a different
hostname and was unaffected. 75 minutes of full outage exceeded the whole 30-day error budget of the 99.9% API SLO (43.2 minutes).

Timeline (UTC)
02:10 Certificate expires; TLS handshakes fail (start)
02:48 Support sees customer reports and opens an incident (detected: 38 min after start)
02:52 On-call paged manually by support
03:01 On-call acknowledges (9 min after page)
03:12 Cause identified: expired certificate; automatic renewal failing since early February
03:25 Certificate renewed via manual DNS challenge and deployed (mitigated: 75 min after start)
03:40 Monitoring confirms recovery; incident resolved

Contributing factors
1. The ACME client's DNS-01 challenge used an API token that was rotated 30 days earlier; renewal
   errors were logged but nothing alerted on them.
2. There was no monitoring of certificate expiry dates.
3. Token rotation followed a checklist that did not list the services consuming the token.
4. Synthetic monitoring tested only the web hostname, so detection relied on customers.

What went well: once paged, diagnosis took 11 minutes; the manual renewal runbook existed.
What went badly: detection by customers; paging was manual.
Where we got lucky: the outage happened at night in our main market.

Action items
| Action                                                              | Type     | Owner    | Due        |
| Alert when any certificate expires in < 14 days (blackbox exporter) | Detect   | sre-team | 2026-03-12 |
| Alert on ACME renewal failures                                      | Detect   | platform | 2026-03-12 |
| Synthetic probe for api.example.com from 3 regions                   | Detect   | sre-team | 2026-03-19 |
| Store DNS token in the secrets manager with a list of consumers      | Prevent  | platform | 2026-03-26 |
| Support can declare incidents and page on-call via the incident bot  | Mitigate | support  | 2026-03-19 |`,
      explanation: "The postmortem focuses on system conditions: silent failures, missing monitoring and a rotation process without a consumer list. Each action item changes the system so the same slip would be caught automatically. Computing detection and mitigation times shows that most of the impact came from slow detection, which directs investment to monitoring.",
    },
  ],

  quiz: [
    {
      id: "q-ic-role",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the main job of the incident commander?",
      options: ["Find the root cause personally", "Coordinate: set priorities, assign roles and make decisions", "Write the status page updates", "Approve the postmortem"],
      answer: 1,
      explanation: "The IC coordinates and decides. Debugging belongs to the operations lead; communications to the comms lead.",
      optionNotes: ["An IC who debugs loses the overall picture.", null, "That is the communications lead's role.", "Postmortems are reviewed later; the IC role is about the live incident."],
    },
    {
      id: "q-mitigate-first",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Error rate jumped right after a deploy 10 minutes ago. You suspect, but are not sure, that the deploy is responsible. What should you do first?",
      options: ["Read the diff carefully until you find the bug", "Roll back the deploy", "Wait to see if it recovers", "Scale the database"],
      answer: 1,
      explanation: "Rolling back is fast and safe; if it fixes the problem users stop suffering, and if not you have ruled out a hypothesis. Debug afterwards.",
    },
    {
      id: "q-blameless",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A blameless postmortem means nobody is accountable for follow-up work.",
      answer: false,
      explanation: "Blameless means no punishment for honest mistakes. Accountability remains through owned, dated action items.",
    },
    {
      id: "q-declare-early",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You are unsure whether an issue is a SEV2 or a SEV3. What is the recommended approach?",
      options: ["Wait an hour to be sure", "Declare at the higher severity and downgrade later if needed", "Declare at the lower severity to avoid bothering people", "Do not declare until root cause is known"],
      answer: 1,
      explanation: "Over-declaring is cheap; under-declaring delays the response when it turns out to be serious.",
    },
    {
      id: "q-ttm",
      format: "text",
      category: "output",
      difficulty: "easy",
      prompt: "Impact began at 10:00, was detected at 10:06, acknowledged at 10:08 and mitigated at 10:40. What is the time to mitigate in minutes?",
      accepted: ["40"],
      explanation: "Time to mitigate is measured from the start of impact: 10:40 − 10:00 = 40 minutes.",
    },
    {
      id: "q-postmortem-parts",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which belong in a good postmortem? (choose all that apply)",
      options: ["A timestamped timeline", "The name of the person who caused it", "Action items with owners and due dates", "Contributing factors, not just one root cause"],
      answers: [0, 2, 3],
      explanation: "Blameless postmortems avoid assigning blame; they include timelines, contributing factors and tracked action items.",
    },
  ],

  recap: [
    "Incident lifecycle: detect → declare → mobilise → mitigate → resolve → learn.",
    "Roles: incident commander coordinates, operations changes systems, communications updates stakeholders, scribe keeps the timeline.",
    "Mitigate first (rollback, flag off, failover); root cause comes after users are safe.",
    "Sustainable on-call: enough people, escalation, actionable pages with runbooks, bounded load.",
    "Blameless postmortems with owned, dated action items turn incidents into improvements.",
  ],

  flashcards: [
    { id: "fc-ic", kind: "definition", front: "Incident commander?", back: "The person who owns and coordinates an incident: priorities, roles, decisions. Does not debug." },
    { id: "fc-mitigate", kind: "concept", front: "Mitigation vs resolution?", back: "Mitigation stops user impact (rollback, failover); resolution fixes the underlying cause." },
    { id: "fc-blameless", kind: "concept", front: "Blameless postmortem?", back: "Review that asks how the system allowed a reasonable mistake, producing owned action items instead of blame." },
    { id: "fc-escalation", kind: "definition", front: "Escalation policy?", back: "Rules that page the next responder (secondary, manager) if a page is not acknowledged in time." },
    { id: "fc-debug-first", kind: "mistake", front: "Most common incident-response mistake?", back: "Debugging a suspected bad change for a long time instead of rolling it back first." },
  ],

  references: [
    { label: "Google SRE book: Managing incidents", url: "https://sre.google/sre-book/managing-incidents/" },
    { label: "Google SRE book: Postmortem culture", url: "https://sre.google/sre-book/postmortem-culture/" },
    { label: "Google SRE workbook: Incident response", url: "https://sre.google/workbook/incident-response/" },
    { label: "Google SRE book: Being on-call", url: "https://sre.google/sre-book/being-on-call/" },
    { label: "PagerDuty incident response documentation", url: "https://response.pagerduty.com/" },
  ],
};

export default incidentResponse;
