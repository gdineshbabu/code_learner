import type { Module } from "@/types/content";
import slosErrorBudgets from "../lessons/reliability-operations/slos-error-budgets";
import incidentResponse from "../lessons/reliability-operations/incident-response";
import configManagementSecrets from "../lessons/reliability-operations/config-management-secrets";

const reliabilityOperations: Module = {
  slug: "reliability-operations",
  title: "Reliability Engineering, Incident Response and Configuration",
  level: "advanced",
  introduction: "Monitoring tells you what is happening; this module is about what you do with that knowledge. You will define reliability targets with SLIs, SLOs and error budgets and alert on budget burn rate, run incidents with clear roles and learn from them through blameless postmortems, and keep servers, application configuration and secrets consistent and safe with configuration management, secrets managers and short-lived credentials. It builds on the observability module (metrics feed SLIs) and the Infrastructure as Code module (configuration management picks up where provisioning ends).",
  objectives: [
    "Define SLIs, SLOs and error budgets, and design multiwindow burn-rate alerts",
    "Run an incident with defined roles, mitigate first, and write a blameless postmortem with action items",
    "Configure machines idempotently with Ansible and explain when immutable images are the better choice",
    "Store, deliver, rotate and scan for secrets so a leak has a small, short-lived blast radius",
  ],
  lessons: [slosErrorBudgets, incidentResponse, configManagementSecrets],
  quiz: [
    {
      id: "m7-budget",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A service has a 99.9% SLO over 30 days and has already used its whole error budget with 10 days left. According to a typical error budget policy, what happens?",
      options: ["Nothing; the SLO is only a dashboard", "Feature releases freeze and the team prioritises reliability work until the SLI recovers", "The SLO is lowered to 99%", "The on-call engineer is replaced"],
      answer: 1,
      explanation: "The pre-agreed policy shifts effort to reliability. Lowering the SLO may be right after a review, but not as an automatic reaction to missing it.",
    },
    {
      id: "m7-burn",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "With a 99.5% SLO, the last hour had a 2% error ratio. What is the burn rate? (number only)",
      accepted: ["4"],
      explanation: "Burn rate = 0.02 / (1 − 0.995) = 0.02 / 0.005 = 4.",
    },
    {
      id: "m7-ic",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The incident commander should be the person doing the hands-on debugging, because they know the system best.",
      answer: false,
      explanation: "The IC coordinates and decides; the operations lead debugs. Mixing the roles loses the overall picture.",
    },
    {
      id: "m7-mitigate",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Checkout errors began two minutes after a feature flag was enabled for 50% of users. What is the best first action?",
      options: ["Search logs for the root cause", "Turn the feature flag off", "Restart all application servers", "Open a ticket for the feature team"],
      answer: 1,
      explanation: "Disabling the flag is the fastest, lowest-risk mitigation and also tests the hypothesis.",
    },
    {
      id: "m7-secrets",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which practices reduce the blast radius of a leaked secret? (choose all that apply)",
      options: ["Short-lived, dynamic credentials", "One shared admin password for all services", "Per-service policies granting only the secrets each needs", "Audit logging of every secret read"],
      answers: [0, 2, 3],
      explanation: "Short lifetimes, least privilege and auditing limit and reveal misuse. A shared admin password maximises the blast radius.",
    },
    {
      id: "m7-ansible",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every playbook run adds another copy of a line to `/etc/hosts`. What is the likely cause?",
      code: { language: "yaml", code: `- name: Add internal host\n  ansible.builtin.shell: echo "10.0.0.5 db.internal" >> /etc/hosts` },
      options: ["Ansible runs tasks twice", "The shell task is not idempotent; use lineinfile", "The inventory lists the host twice", "Handlers are missing"],
      answer: 1,
      explanation: "`shell` always runs. `ansible.builtin.lineinfile` checks whether the line exists before adding it.",
    },
  ],
  assignment: {
    title: "Operate a service like an SRE team",
    brief: "Take a small web service you control (a local container or a free-tier VM is fine, no paid resources required) and put reliability and configuration practices around it: SLOs with burn-rate alerts, an incident process tested with a game day, configuration management and proper secret handling.",
    requirements: [
      "An SLO document with at least two SLIs (availability and latency), targets, window, error budget and a signed-off error budget policy",
      "Prometheus-style alert rules (or equivalent pseudo-rules) for fast-burn page and slow-burn ticket using multiwindow conditions",
      "An incident response guide: severity table, roles, escalation policy and a communication template, plus one runbook linked from an alert",
      "An Ansible playbook (or image build plus cloud-init) that configures the host idempotently",
      "Secrets loaded at runtime from a secrets manager or SOPS-encrypted file, with gitleaks running in pre-commit or CI",
    ],
    acceptanceCriteria: [
      "Running the playbook twice reports zero changes on the second run",
      "A simulated failure during a game day triggers the fast-burn alert, and a blameless postmortem with owned action items is written",
      "`gitleaks` reports no findings on the repository, and a planted fake key is detected",
      "No secret value appears in the repository, the image layers or the CI logs",
    ],
    stretchGoals: [
      "Use Vault's database secrets engine to issue per-instance credentials with a 1-hour lease",
      "Automate secret rotation with overlap and prove no requests fail during rotation",
      "Generate the alert rules from the SLO spec with Sloth or Pyrra",
    ],
  },
  summary: [
    "SLOs define 'reliable enough'; the error budget lets teams balance shipping speed against stability with data.",
    "Burn-rate alerts with long and short windows page for real user impact and reset quickly after recovery.",
    "Incidents run best with explicit roles, early declaration, mitigation first and regular communication.",
    "Blameless postmortems with owned action items turn failures into system improvements.",
    "Idempotent configuration management or immutable images keep hosts consistent; secrets belong in a manager, delivered by identity, short-lived and scanned for.",
  ],
};

export default reliabilityOperations;
