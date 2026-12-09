import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: IaC concepts and Terraform fundamentals                           */
/* -------------------------------------------------------------------------- */

const terraformFundamentals: Lesson = {
  slug: "iac-terraform-fundamentals",
  title: "Infrastructure as Code and Terraform Fundamentals",
  level: "intermediate",
  minutes: 45,
  summary: "Understand why infrastructure is managed as code, how declarative tools converge reality to a desired state, and how Terraform's providers, resources, variables, outputs, dependency graph and plan/apply cycle work.",
  objectives: [
    "Explain declarative vs imperative IaC, idempotency, and mutable vs immutable infrastructure",
    "Write Terraform configuration with providers, resources, data sources, variables, locals and outputs",
    "Explain how Terraform builds a dependency graph and computes a plan",
    "Run the init → plan → apply workflow safely and read plan output",
  ],
  keyConcepts: ["Infrastructure as Code", "Declarative vs imperative", "Idempotency", "Configuration drift", "Providers", "Resources and data sources", "Variables, locals and outputs", "Dependency graph", "terraform plan / apply", "Create, update in place, replace, destroy"],

  what: `**Infrastructure as Code (IaC)** means describing servers, networks, databases, DNS records and permissions in **version-controlled files** and letting a tool create and update the real infrastructure from them, instead of clicking through consoles.

**Terraform** (and its open-source fork **OpenTofu**) is the most widely used IaC tool. You write **declarative** configuration in HCL ("there should be a VPC with this CIDR and two subnets"), and Terraform compares it with what exists, shows a **plan** of the changes, and **applies** them through **providers**: plugins that talk to APIs such as AWS, Azure, GCP, Kubernetes, Cloudflare or GitHub.`,

  why: `Manually built infrastructure ("ClickOps") causes predictable problems:

- **No history or review:** nobody knows who opened port 22 to the world, or why.
- **Snowflakes:** staging and production drift apart, so tests in staging prove little.
- **Slow, error-prone recovery:** rebuilding a region after an incident depends on someone's memory.
- **No scale:** creating 40 similar environments by hand is not realistic.

With IaC, infrastructure changes go through pull requests, the plan shows exactly what will change before it happens, environments are created from the same modules, and disaster recovery becomes "run apply in another region". It is also the foundation for GitOps and policy-as-code.`,

  how: `Terraform's core loop:

1. **init** downloads the providers declared in \`required_providers\` (recording exact versions and checksums in \`.terraform.lock.hcl\`) and configures the **backend** where state is stored.
2. **plan** parses all \`.tf\` files, builds a **dependency graph** of resources from references between them, **refreshes** the known state by reading each resource from the provider API, then **diffs** desired configuration against current state. Each resource gets an action: create (\`+\`), update in place (\`~\`), replace (\`-/+\`, when an attribute cannot be changed without recreating), destroy (\`-\`) or no-op.
3. **apply** executes the plan, walking the graph and performing independent operations in parallel (10 at a time by default), then records the results, including attributes only known after creation such as IDs, in the **state**.

Because the configuration is declarative and the plan is a diff, running apply again with no changes is a no-op: the process is **idempotent**.`,

  subtopics: [
    {
      title: "IaC approaches and tools",
      body: `- **Declarative** (Terraform/OpenTofu, CloudFormation, Pulumi, Crossplane, Kubernetes manifests): you describe the end state; the tool computes the steps.
- **Imperative / procedural** (shell scripts calling cloud CLIs, early Ansible playbooks for provisioning): you describe the steps; re-running them may not be safe.
- **Provisioning vs configuration management:** Terraform creates infrastructure (VPCs, VMs, managed databases). Ansible, Chef or cloud-init configure what runs *inside* machines. With containers and immutable images, configuration management shrinks: you bake an image (Packer, Dockerfile) and replace instances instead of patching them in place (**immutable infrastructure**).

| Tool | Language | Scope |
|---|---|---|
| Terraform / OpenTofu | HCL | multi-cloud and SaaS via providers |
| AWS CloudFormation / CDK | YAML/JSON, or TS/Python (CDK) | AWS only, state managed by AWS |
| Pulumi | TS, Python, Go, C# | multi-cloud, general-purpose languages |
| Ansible | YAML | configuration management, some provisioning |

> [!NOTE]
> Terraform moved from the MPL to the Business Source License in version 1.6 (2023). OpenTofu, a Linux Foundation fork, stays open source and is largely compatible. The concepts in this lesson apply to both.`,
    },
    {
      title: "Providers, resources and data sources",
      body: `A **provider** is a plugin with a configuration block (region, credentials via environment or instance roles, never hard-coded). A **resource** block declares an object Terraform manages: \`resource "<TYPE>" "<NAME>" { ... }\`, addressed as \`TYPE.NAME\`. A **data source** reads something that exists but is not managed by this configuration (the latest AMI, an existing VPC, the current account ID).

References like \`aws_vpc.main.id\` create **implicit dependencies**. \`depends_on\` adds explicit ones for relationships Terraform cannot see (e.g. an IAM policy that must exist before an app starts using it).`,
      code: {
        language: "text",
        code: `terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

provider "aws" {
  region = "eu-west-1"
}

data "aws_availability_zones" "available" {
  state = "available"
}

resource "aws_vpc" "main" {
  cidr_block = "10.20.0.0/16"
  tags       = { Name = "shop-prod" }
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id                       # implicit dependency
  cidr_block        = cidrsubnet(aws_vpc.main.cidr_block, 4, count.index + 1)
  availability_zone = data.aws_availability_zones.available.names[count.index]
}`,
      },
    },
    {
      title: "Variables, locals and outputs",
      body: `**Input variables** parameterise a configuration (\`variable "env" {}\`), with types, defaults, \`validation\` blocks and \`sensitive = true\` for secrets. Values come from \`-var\`, \`*.tfvars\` files, \`*.auto.tfvars\`, or \`TF_VAR_name\` environment variables. **Locals** are named expressions to avoid repetition. **Outputs** expose values to the user, to CI, or to other configurations and modules.

\`count\` and \`for_each\` create multiple instances of a resource. Prefer \`for_each\` over a map or set: instances are keyed by name (\`aws_subnet.private["a"]\`), so removing one in the middle does not shift and recreate the others, as happens with \`count\` indexes.`,
      code: {
        language: "text",
        code: `variable "env" {
  type        = string
  description = "Deployment environment"
  validation {
    condition     = contains(["staging", "prod"], var.env)
    error_message = "env must be staging or prod."
  }
}

variable "subnets" {
  type    = map(string)               # AZ suffix => CIDR
  default = { a = "10.20.16.0/20", b = "10.20.32.0/20" }
}

locals {
  common_tags = { Environment = var.env, ManagedBy = "terraform" }
}

resource "aws_subnet" "app" {
  for_each          = var.subnets
  vpc_id            = aws_vpc.main.id
  cidr_block        = each.value
  availability_zone = "eu-west-1\${each.key}"
  tags              = merge(local.common_tags, { Name = "app-\${each.key}" })
}

output "app_subnet_ids" {
  value = { for k, s in aws_subnet.app : k => s.id }
}`,
      },
    },
    {
      title: "Reading a plan",
      body: `The plan is the most important review artefact in IaC. Read the summary line first, then **every destroy and replace**. \`-/+\` with \`# forces replacement\` next to an attribute means the provider cannot update it in place: changing a database's \`engine_version\` major version or an instance's \`availability_zone\` might mean data loss or downtime. \`(known after apply)\` marks values the provider will assign.

Save plans in CI (\`terraform plan -out=tfplan\`) and apply **exactly that file** after approval, so what was reviewed is what runs.`,
      code: {
        language: "text",
        code: `Terraform will perform the following actions:

  # aws_instance.web must be replaced
-/+ resource "aws_instance" "web" {
      ~ ami                          = "ami-0a1b2c3d4e5f60708" -> "ami-0f9e8d7c6b5a40302" # forces replacement
      ~ id                           = "i-0123456789abcdef0" -> (known after apply)
      ~ private_ip                   = "10.20.17.44" -> (known after apply)
        tags                         = { "Name" = "web" }
        # (12 unchanged attributes hidden)
    }

  # aws_security_group_rule.https will be updated in-place
  ~ resource "aws_security_group_rule" "https" {
      ~ cidr_blocks = ["0.0.0.0/0"] -> ["10.20.0.0/16"]
    }

Plan: 1 to add, 1 to change, 1 to destroy.`,
      },
    },
  ],

  syntax: {
    body: "The everyday workflow:",
    code: {
      language: "bash",
      code: `terraform init                      # providers + backend; -upgrade to update within constraints
terraform fmt -recursive            # canonical formatting
terraform validate                  # syntax and internal consistency
terraform plan -out=tfplan          # compute and save the diff
terraform show tfplan               # review (or: terraform show -json tfplan | jq ...)
terraform apply tfplan              # apply exactly the reviewed plan
terraform output -json              # read outputs
terraform destroy                   # remove everything in this configuration (careful!)
terraform plan -var-file=prod.tfvars -var 'env=prod'`,
    },
  },

  examples: [
    {
      id: "first-config",
      title: "A minimal configuration: an S3 bucket",
      level: "basic",
      language: "text",
      code: `# main.tf
terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

provider "aws" { region = "eu-west-1" }

resource "aws_s3_bucket" "logs" {
  bucket = "acme-shop-logs-prod"
}

resource "aws_s3_bucket_public_access_block" "logs" {
  bucket                  = aws_s3_bucket.logs.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket_arn" { value = aws_s3_bucket.logs.arn }

# $ terraform init && terraform plan
# Plan: 2 to add, 0 to change, 0 to destroy.`,
      explanation: "The public-access block references the bucket's `id`, so Terraform creates the bucket first. Running `apply` twice creates the resources once; the second run reports `No changes. Your infrastructure matches the configuration.`: idempotency in action.",
    },
    {
      id: "plan-diff-sim",
      title: "How a plan is computed: desired vs current",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const desired = {
  "aws_instance.web": { ami: "ami-new", instance_type: "t3.small" },
  "aws_s3_bucket.logs": { bucket: "acme-logs" },
};
const current = {
  "aws_instance.web": { ami: "ami-old", instance_type: "t3.small" },
  "aws_eip.legacy": { domain: "vpc" },
};
const forceNew = { aws_instance: ["ami"] };

const symbol = { create: "+", delete: "-", update: "~", replace: "-/+" };
for (const address of [...new Set([...Object.keys(desired), ...Object.keys(current)])].sort()) {
  const want = desired[address];
  const have = current[address];
  let action;
  if (!have) action = "create";
  else if (!want) action = "delete";
  else {
    const changed = Object.keys({ ...want, ...have }).filter((k) => want[k] !== have[k]);
    if (changed.length === 0) continue;
    const type = address.split(".")[0];
    action = changed.some((k) => (forceNew[type] ?? []).includes(k)) ? "replace" : "update";
  }
  console.log(symbol[action].padEnd(4) + address);
}`,
      expectedOutput: `-   aws_eip.legacy
-/+ aws_instance.web
+   aws_s3_bucket.logs`,
      explanation: "This is the essence of `terraform plan`: union of addresses from configuration and state, then classify each. The `ami` attribute is marked *ForceNew* by the AWS provider schema, so the instance is replaced rather than updated. Real Terraform first refreshes `current` from the cloud API, so drift is included in the diff.",
    },
    {
      id: "graph-parallel",
      title: "The dependency graph and parallelism",
      level: "advanced",
      language: "bash",
      code: `$ terraform graph -type=plan | grep -- '->' | head -5
  "aws_subnet.private (expand)" -> "aws_vpc.main"
  "aws_route_table_association.private (expand)" -> "aws_subnet.private (expand)"
  "aws_route_table_association.private (expand)" -> "aws_route_table.private"
  "aws_route_table.private" -> "aws_vpc.main"
  "aws_nat_gateway.main" -> "aws_subnet.public (expand)"
$ terraform apply -parallelism=20 tfplan`,
      explanation: "Edges point from a resource to what it depends on. Terraform walks the graph so that dependencies are created first and **independent** branches run concurrently (default 10 at a time). On destroy, the order is reversed: the subnet is deleted before the VPC. Unnecessary `depends_on` edges serialise work and slow applies down.",
    },
    {
      id: "ci-workflow",
      title: "Real-world: Terraform in a pull-request workflow",
      level: "real-world",
      language: "yaml",
      code: `# .github/workflows/terraform.yml (simplified)
name: terraform
on:
  pull_request: { paths: ["infra/**"] }
  push: { branches: [main], paths: ["infra/**"] }
permissions: { id-token: write, contents: read, pull-requests: write }
jobs:
  plan-apply:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: infra/prod } }
    steps:
      - uses: actions/checkout@v4
      - uses: hashicorp/setup-terraform@v3
      - uses: aws-actions/configure-aws-credentials@v4   # OIDC, no stored keys
        with: { role-to-assume: "arn:aws:iam::123456789012:role/terraform-ci", aws-region: eu-west-1 }
      - run: terraform init -input=false
      - run: terraform fmt -check && terraform validate
      - run: terraform plan -input=false -out=tfplan
      - if: github.event_name == 'push'
        run: terraform apply -input=false tfplan`,
      explanation: "Pull requests show the plan for review; merging to `main` applies it. Credentials come from short-lived OIDC federation instead of long-lived access keys. Teams often add policy checks (OPA/Conftest, Checkov, tflint) between plan and apply, and tools like Atlantis or HCP Terraform to post plans as PR comments.",
    },
  ],

  internals: `### Core and providers

Terraform **core** parses configuration, evaluates expressions, builds the graph, manages state and computes diffs. It knows nothing about AWS. **Providers** are separate binaries that core launches as child processes and talks to over **gRPC** (the plugin protocol). Each provider publishes a **schema** describing every resource type's attributes, which are required, computed or *ForceNew*. During plan, core asks the provider to \`PlanResourceChange\`; during apply, to \`ApplyResourceChange\`, which makes the actual API calls.

### Evaluation and unknown values

Expressions are evaluated lazily over the graph. When a value is not known until apply (a new instance's ID), it is represented as **unknown** and propagated: anything depending on it shows \`(known after apply)\`. This is why \`count\` or \`for_each\` cannot depend on values that are unknown at plan time: the graph shape must be known before apply.

### Refresh and drift

By default, plan first reads every managed resource from the provider (refresh) and updates the in-memory state. If someone changed a resource manually, the refreshed state differs from configuration and the plan proposes to change it back: Terraform **converges** to configuration. \`terraform plan -refresh-only\` shows drift without proposing to revert it.

### The lock file

\`.terraform.lock.hcl\` pins provider versions and checksums for every platform. Commit it so every machine and CI run uses the same provider builds; update deliberately with \`terraform init -upgrade\`.`,

  mistakes: [
    {
      title: "Hard-coding credentials in provider blocks",
      explanation: "Keys in `.tf` files end up in Git history and state. Use environment variables, shared config profiles, instance/workload roles, or OIDC federation in CI.",
      wrong: { language: "text", code: `provider "aws" {\n  access_key = "AKIA..."\n  secret_key = "wJalr..."\n}` },
      right: { language: "text", code: `provider "aws" {\n  region = "eu-west-1"   # credentials from the environment / assumed role\n}` },
    },
    {
      title: "Using count for collections that change",
      explanation: "With `count`, resources are identified by index. Removing the first item shifts every other index, so Terraform destroys and recreates resources that did not change. Use `for_each` with stable keys.",
      wrong: { language: "text", code: `resource "aws_iam_user" "dev" {\n  count = length(var.users)\n  name  = var.users[count.index]\n}` },
      right: { language: "text", code: `resource "aws_iam_user" "dev" {\n  for_each = toset(var.users)\n  name     = each.value\n}` },
    },
    {
      title: "Applying without reading the plan",
      explanation: "`terraform apply -auto-approve` on an unreviewed change can replace a database. Always save the plan, read every destroy/replace, and apply that saved plan.",
    },
    {
      title: "Unpinned provider versions",
      explanation: "Without version constraints and a committed lock file, a new major provider release can change behaviour under you. Use `~>` constraints and commit `.terraform.lock.hcl`.",
    },
  ],

  bestPractices: [
    "Keep all infrastructure in version control and change it only through reviewed pull requests with a saved plan.",
    "Pin Terraform and provider versions; commit `.terraform.lock.hcl`.",
    "Use `for_each` with stable keys, typed variables with validation, and locals for shared tags.",
    "Run `fmt`, `validate`, a linter (tflint) and a security scanner (Checkov, Trivy) in CI before plan.",
    "Use `lifecycle { prevent_destroy = true }` on critical stateful resources such as production databases.",
  ],

  interview: [
    {
      question: "What is the difference between declarative and imperative infrastructure as code?",
      answer: "Declarative tools (Terraform, CloudFormation) take a description of the desired end state and compute the actions needed to reach it from the current state; re-running is idempotent. Imperative approaches (scripts calling CLIs) list the steps to perform, so correctness depends on the starting state and re-running can duplicate or fail.",
      level: "beginner",
    },
    {
      question: "What does `-/+` mean in a Terraform plan, and why does it matter?",
      answer: "The resource must be replaced: destroyed and recreated (by default destroy first, or create first with `create_before_destroy`). It happens when an attribute that the provider marks ForceNew changes. For stateful resources it can mean data loss or downtime, so every replacement in a plan deserves scrutiny.",
      level: "intermediate",
    },
    {
      question: "How does Terraform decide in which order to create resources?",
      answer: "It builds a directed acyclic graph from references between resources (implicit dependencies) plus `depends_on` (explicit). It walks the graph so that each resource is processed after its dependencies, running independent nodes in parallel (default parallelism 10). Destroys happen in reverse dependency order. Cycles are an error.",
      level: "intermediate",
    },
    {
      question: "Why should you prefer for_each over count?",
      answer: "`count` identifies instances by numeric index, so inserting or removing an element in the middle shifts indexes and causes unrelated resources to be destroyed and recreated. `for_each` keys instances by map key or set value, so each instance's identity is stable.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "plan-differ",
      title: "Build a Terraform-like plan differ",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`plan(desired, current, forceNew)\`:

- \`desired\` and \`current\` map resource addresses (\`"aws_instance.web"\`) to attribute objects (string/number/boolean values).
- \`forceNew\` maps a resource **type** (the part before the first \`.\`) to attribute names that cannot be updated in place.

Return \`{ actions, summary }\`. \`actions\` is an array sorted by address of \`{ address, action }\` where action is \`"create"\`, \`"delete"\`, \`"update"\` or \`"replace"\`; for update and replace also include \`changed\`: the sorted list of attribute names that differ (including attributes present on only one side). Unchanged resources are omitted. \`summary\` follows Terraform's format, counting a replace as one add **and** one destroy: \`"Plan: 2 to add, 1 to change, 1 to destroy."\`.`,
      requirements: ["Classify every address in either input", "Detect changed attributes including added/removed keys", "Replace if any changed attribute is force-new for the type", "Produce Terraform's summary line"],
      input: "plan({ \"aws_instance.web\": { ami: \"b\" } }, { \"aws_instance.web\": { ami: \"a\" } }, { aws_instance: [\"ami\"] })",
      expectedOutput: "{ actions: [ { address: 'aws_instance.web', action: 'replace', changed: [ 'ami' ] } ], summary: 'Plan: 1 to add, 0 to change, 1 to destroy.' }",
      starter: `function plan(desired, current, forceNew) {
  const actions = [];
  for (const address of Object.keys(desired)) {
    if (!(address in current)) actions.push({ address, action: "create" });
  }
  return { actions, summary: "Plan: " + actions.length + " to add, 0 to change, 0 to destroy." };
}
`,
      hints: [
        "Collect all addresses with `new Set([...Object.keys(desired), ...Object.keys(current)])` and sort them.",
        "Changed attributes: the union of keys from both objects, filtered by `want[k] !== have[k]`, then sorted.",
        "Count adds, changes and destroys while classifying: create → add; delete → destroy; update → change; replace → add + destroy.",
      ],
      tests: [
        {
          description: "replace on force-new attribute",
          call: "plan({ \"aws_instance.web\": { ami: \"b\" } }, { \"aws_instance.web\": { ami: \"a\" } }, { aws_instance: [\"ami\"] })",
          expected: { actions: [{ address: "aws_instance.web", action: "replace", changed: ["ami"] }], summary: "Plan: 1 to add, 0 to change, 1 to destroy." },
        },
        {
          description: "create, update, delete and no-op",
          call: "plan({ \"aws_s3_bucket.logs\": { bucket: \"logs\" }, \"aws_instance.web\": { ami: \"a\", instance_type: \"t3.large\" }, \"aws_vpc.main\": { cidr: \"10.0.0.0/16\" } }, { \"aws_instance.web\": { ami: \"a\", instance_type: \"t3.small\" }, \"aws_eip.old\": { domain: \"vpc\" }, \"aws_vpc.main\": { cidr: \"10.0.0.0/16\" } }, { aws_instance: [\"ami\"] })",
          expected: {
            actions: [
              { address: "aws_eip.old", action: "delete" },
              { address: "aws_instance.web", action: "update", changed: ["instance_type"] },
              { address: "aws_s3_bucket.logs", action: "create" },
            ],
            summary: "Plan: 1 to add, 1 to change, 1 to destroy.",
          },
        },
        {
          description: "no changes",
          call: "plan({ \"a.b\": { x: 1 } }, { \"a.b\": { x: 1 } }, {})",
          expected: { actions: [], summary: "Plan: 0 to add, 0 to change, 0 to destroy." },
        },
        {
          description: "added and removed attributes count as changes",
          call: "plan({ \"aws_sg.web\": { name: \"web\", description: \"x\" } }, { \"aws_sg.web\": { name: \"web\", tags: \"t\" } }, {}).actions",
          expected: [{ address: "aws_sg.web", action: "update", changed: ["description", "tags"] }],
          hidden: true,
        },
        {
          description: "force-new mixed with normal changes",
          call: "plan({ \"aws_db_instance.main\": { engine_version: \"17\", size: 2 } }, { \"aws_db_instance.main\": { engine_version: \"16\", size: 1 } }, { aws_db_instance: [\"engine_version\"] })",
          expected: { actions: [{ address: "aws_db_instance.main", action: "replace", changed: ["engine_version", "size"] }], summary: "Plan: 1 to add, 0 to change, 1 to destroy." },
          hidden: true,
        },
      ],
      solution: `function plan(desired, current, forceNew) {
  const addresses = [...new Set([...Object.keys(desired), ...Object.keys(current)])].sort();
  const actions = [];
  let add = 0, change = 0, destroy = 0;

  for (const address of addresses) {
    const want = desired[address];
    const have = current[address];
    if (!have) { actions.push({ address, action: "create" }); add++; continue; }
    if (!want) { actions.push({ address, action: "delete" }); destroy++; continue; }

    const changed = [...new Set([...Object.keys(want), ...Object.keys(have)])]
      .filter((k) => want[k] !== have[k])
      .sort();
    if (changed.length === 0) continue;

    const type = address.split(".")[0];
    const immutable = forceNew[type] ?? [];
    if (changed.some((k) => immutable.includes(k))) {
      actions.push({ address, action: "replace", changed });
      add++; destroy++;
    } else {
      actions.push({ address, action: "update", changed });
      change++;
    }
  }
  return { actions, summary: "Plan: " + add + " to add, " + change + " to change, " + destroy + " to destroy." };
}`,
      explanation: "This mirrors Terraform's per-resource decision: missing from state → create, missing from config → destroy, otherwise diff attributes and ask the provider schema whether any changed attribute is ForceNew. Counting a replacement as both an add and a destroy is exactly how Terraform's summary line reports it, which is why a plan saying \"1 to add, 0 to change, 1 to destroy\" may be a single replaced database.",
    },
    {
      kind: "code",
      id: "apply-order",
      title: "Compute a safe apply order",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `applyOrder(deps)` where `deps` maps each resource address to the array of addresses it depends on. Return an array of addresses in which every resource appears after all its dependencies. When several resources are ready at the same time, take them in **alphabetical order** (so the result is deterministic). If there is a cycle, return `null` (Terraform reports `Error: Cycle`). Dependencies always refer to keys of `deps`.",
      requirements: ["Dependencies come before dependents", "Alphabetical tie-breaking among ready resources", "Return null on cycles"],
      input: "applyOrder({ \"aws_subnet.a\": [\"aws_vpc.main\"], \"aws_vpc.main\": [], \"aws_instance.web\": [\"aws_subnet.a\", \"aws_security_group.web\"], \"aws_security_group.web\": [\"aws_vpc.main\"] })",
      expectedOutput: "[ 'aws_vpc.main', 'aws_security_group.web', 'aws_subnet.a', 'aws_instance.web' ]",
      starter: `function applyOrder(deps) {
  return Object.keys(deps).sort();
}
`,
      hints: [
        "Use Kahn's algorithm: count unmet dependencies for each node (its in-degree).",
        "Keep a sorted list of nodes whose count is 0; repeatedly take the first, append it to the result, and decrement the counts of nodes that depend on it.",
        "If the result is shorter than the number of nodes when no node is ready, there is a cycle.",
      ],
      tests: [
        {
          description: "VPC before subnet and security group before instance",
          call: "applyOrder({ \"aws_subnet.a\": [\"aws_vpc.main\"], \"aws_vpc.main\": [], \"aws_instance.web\": [\"aws_subnet.a\", \"aws_security_group.web\"], \"aws_security_group.web\": [\"aws_vpc.main\"] })",
          expected: ["aws_vpc.main", "aws_security_group.web", "aws_subnet.a", "aws_instance.web"],
        },
        { description: "independent resources sorted", call: "applyOrder({ c: [], a: [], b: [] })", expected: ["a", "b", "c"] },
        { description: "chain", call: "applyOrder({ c: [\"b\"], b: [\"a\"], a: [] })", expected: ["a", "b", "c"] },
        { description: "cycle", call: "applyOrder({ a: [\"b\"], b: [\"a\"] })", expected: null },
        { description: "ready set re-sorted after unlocking", call: "applyOrder({ z: [], m: [\"z\"], a: [\"z\"], b: [] })", expected: ["b", "z", "a", "m"], hidden: true },
        { description: "longer cycle with a free node", call: "applyOrder({ free: [], x: [\"z\"], y: [\"x\"], z: [\"y\"] })", expected: null, hidden: true },
      ],
      solution: `function applyOrder(deps) {
  const remaining = {};
  const dependents = {};
  for (const [node, list] of Object.entries(deps)) {
    remaining[node] = list.length;
    for (const d of list) (dependents[d] ??= []).push(node);
  }

  const ready = Object.keys(deps).filter((n) => remaining[n] === 0).sort();
  const order = [];
  while (ready.length > 0) {
    const node = ready.shift();
    order.push(node);
    for (const child of dependents[node] ?? []) {
      remaining[child]--;
      if (remaining[child] === 0) {
        ready.push(child);
        ready.sort();
      }
    }
  }
  return order.length === Object.keys(deps).length ? order : null;
}`,
      explanation: "Kahn's topological sort is how dependency-aware tools order work. Terraform goes further: instead of a single sequence, it runs every node whose dependencies are complete **concurrently** (up to `-parallelism`), so in this example the subnet and security group would be created at the same time. Destroy uses the reverse order.",
    },
    {
      kind: "self-check",
      id: "write-terraform-config",
      title: "Write a small Terraform configuration",
      difficulty: "medium",
      language: "text",
      prompt: "Write Terraform configuration for a static website bucket per environment: a required `env` variable validated to `staging` or `prod`, an `aws_s3_bucket` named `acme-site-<env>`, versioning enabled via `aws_s3_bucket_versioning`, a public-access block, common tags from a local, and outputs for the bucket name and ARN. Pin the AWS provider to major version 6.",
      requirements: ["terraform block with required_providers and a ~> constraint", "Validated variable and locals for tags", "Resources referencing each other, and two outputs"],
      hints: [
        "Interpolate with `\"acme-site-${var.env}\"`.",
        "Versioning is a separate resource: `versioning_configuration { status = \"Enabled\" }`.",
        "`merge()` combines tag maps.",
      ],
      checklist: [
        "`required_providers` pins `hashicorp/aws` with `~> 6.0`",
        "`variable \"env\"` has `type = string` and a `validation` block with `contains([...], var.env)`",
        "Bucket name uses `${var.env}` and tags come from a `locals` block",
        "`aws_s3_bucket_versioning` and `aws_s3_bucket_public_access_block` reference `aws_s3_bucket.site.id`",
        "Outputs `bucket_name` and `bucket_arn` exist",
        "No credentials appear anywhere in the configuration",
      ],
      solution: `terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

provider "aws" { region = "eu-west-1" }

variable "env" {
  type = string
  validation {
    condition     = contains(["staging", "prod"], var.env)
    error_message = "env must be staging or prod."
  }
}

locals {
  tags = { Environment = var.env, ManagedBy = "terraform", Service = "site" }
}

resource "aws_s3_bucket" "site" {
  bucket = "acme-site-\${var.env}"
  tags   = local.tags
}

resource "aws_s3_bucket_versioning" "site" {
  bucket = aws_s3_bucket.site.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket_name" { value = aws_s3_bucket.site.bucket }
output "bucket_arn"  { value = aws_s3_bucket.site.arn }`,
      explanation: "Since AWS provider v4, bucket sub-features are separate resources, each depending on the bucket via its `id`. Validation catches typos like `prdo` at plan time instead of creating a stray bucket. Serving the site publicly would go through CloudFront with origin access control rather than opening the bucket.",
    },
  ],

  quiz: [
    {
      id: "q-idempotent",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Running `terraform apply` twice in a row with no configuration changes creates duplicate resources.",
      answer: false,
      explanation: "The second plan compares configuration with state and finds nothing to do. Declarative IaC is idempotent.",
    },
    {
      id: "q-replace",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a plan, `-/+ resource \"aws_db_instance\" \"main\"` means:",
      options: ["The database will be updated in place", "The database will be destroyed and recreated", "The database will be imported", "Terraform will only read the database"],
      answer: 1,
      explanation: "`-/+` is a replacement, caused by a change to an attribute that cannot be updated in place. For a database this can mean data loss.",
    },
    {
      id: "q-data-source",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is a data source in Terraform?",
      options: ["A resource that stores data", "A read-only lookup of something not managed by this configuration", "The state backend", "A variable file"],
      answer: 1,
      explanation: "Data sources query existing information (an AMI ID, an existing VPC) without managing its lifecycle.",
    },
    {
      id: "q-count-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`var.users = [\"ana\", \"ben\", \"cy\"]` is used with `count`. You remove \"ana\". What does the plan show?",
      options: ["Destroy ana only", "Update user[0] to ben, update user[1] to cy, destroy user[2] (or replacements)", "No changes", "An error"],
      answer: 1,
      explanation: "With count, instances are identified by index; everything after the removed element shifts. for_each keyed by name would only destroy ana.",
    },
    {
      id: "q-init",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which command downloads providers and configures the backend? `terraform ____`",
      accepted: ["init"],
      explanation: "`terraform init` must run before plan/apply in a new or changed working directory.",
    },
  ],

  recap: [
    "IaC puts infrastructure in version control; declarative tools converge reality to the described state.",
    "Terraform: providers (API plugins), resources (managed), data sources (read-only), variables, locals, outputs.",
    "References create a dependency graph; Terraform applies independent nodes in parallel.",
    "plan = refresh + diff; actions are create, update in place, replace (-/+), destroy.",
    "Save the plan, review every destroy/replace, apply the saved plan; pin versions and use for_each.",
  ],

  flashcards: [
    { id: "fc-iac", kind: "definition", front: "Infrastructure as Code?", back: "Managing infrastructure through version-controlled definition files applied by a tool, instead of manual changes." },
    { id: "fc-replace", kind: "concept", front: "Plan symbol `-/+`?", back: "Replace: destroy and recreate because a ForceNew attribute changed." },
    { id: "fc-workflow", kind: "syntax", front: "Safe Terraform workflow?", back: "`init` → `fmt`/`validate` → `plan -out=tfplan` → review → `apply tfplan`" },
    { id: "fc-foreach", kind: "mistake", front: "Why for_each over count?", back: "Stable keys; removing an item does not shift and recreate other instances." },
    { id: "fc-lockfile", kind: "concept", front: "What is .terraform.lock.hcl for?", back: "Pins exact provider versions and checksums; commit it." },
  ],

  references: [
    { label: "Terraform documentation", url: "https://developer.hashicorp.com/terraform/docs" },
    { label: "Terraform language: resources", url: "https://developer.hashicorp.com/terraform/language/resources" },
    { label: "Terraform CLI: plan", url: "https://developer.hashicorp.com/terraform/cli/commands/plan" },
    { label: "OpenTofu documentation", url: "https://opentofu.org/docs/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: State, remote backends, locking, modules and drift               */
/* -------------------------------------------------------------------------- */

const terraformStateModules: Lesson = {
  slug: "terraform-state-modules-drift",
  title: "Terraform State, Remote Backends, Locking, Modules and Drift",
  level: "advanced",
  minutes: 45,
  summary: "Learn what Terraform state contains and why it matters, store it remotely with locking, structure code with reusable modules and separate environments, refactor safely with moved and import blocks, and detect and handle drift.",
  objectives: [
    "Explain what state stores and why Terraform needs it",
    "Configure a remote backend with locking and explain what locking prevents",
    "Design reusable modules with clear inputs and outputs and version them",
    "Detect drift, import existing resources and refactor without destroying anything",
  ],
  keyConcepts: ["State file", "Resource address to real ID mapping", "Remote backend", "State locking", "Sensitive data in state", "Modules", "Module versioning", "Environments and workspaces", "import and moved blocks", "Drift detection"],

  what: `**State** is Terraform's record of which real-world object belongs to each resource in your configuration: the mapping from \`aws_instance.web\` to \`i-0123456789abcdef0\`, plus the last known attributes and dependency metadata. It is stored in \`terraform.tfstate\` (JSON) locally or, in any team setting, in a **remote backend** such as S3, Azure Blob Storage, GCS or HCP Terraform, with **locking** so only one operation runs at a time.

**Modules** are reusable packages of Terraform configuration with inputs (variables) and outputs, the unit of reuse and abstraction in IaC.

**Drift** is any difference between real infrastructure and what Terraform's configuration and state say, usually caused by manual changes.`,

  why: `State is the most operationally sensitive part of Terraform:

- Two engineers applying at the same time without locking can corrupt state or create duplicate resources.
- A lost state file means Terraform no longer knows it owns anything: the next apply tries to create everything again.
- State contains secrets in plaintext (database passwords, private keys generated by Terraform), so it must be encrypted and access-controlled.
- Copy-pasted configuration across 30 services diverges; modules keep it consistent.
- Manual "quick fixes" in the console are silently reverted by the next apply unless drift is detected and reconciled.`,

  how: `On every plan Terraform **reads state** from the backend, **refreshes** each resource from the provider API using the stored IDs, and diffs configuration against the refreshed values. On apply, it **acquires a lock** (with the S3 backend: a lock object created with a conditional write; historically a DynamoDB item), performs the changes, writes the new state (incrementing its \`serial\`), and releases the lock.

Modules are expanded at init/plan time: a \`module "network" { source = "./modules/network" ... }\` block instantiates every resource inside the module under an address prefix (\`module.network.aws_vpc.this\`). Outputs of the module become \`module.network.vpc_id\`, which other resources reference, linking the module into the overall dependency graph.`,

  subtopics: [
    {
      title: "What state contains and why it exists",
      body: `Why not just query the cloud? Because Terraform must know **which** objects it manages (there may be 50 instances in the account, three of them yours), must track resources that cannot be identified by tags alone, must remember dependency information for correct destroy order, and benefits from caching attributes on very large estates.

A state file holds: \`version\`, \`terraform_version\`, a \`serial\` that increases on every write, a \`lineage\` UUID identifying this state's history, \`outputs\`, and \`resources\` with each instance's attributes. **Never edit it by hand**; use \`terraform state list/show/mv/rm\`, and import/moved/removed blocks.`,
      code: {
        language: "bash",
        code: `$ terraform state list
aws_s3_bucket.site
aws_s3_bucket_versioning.site
module.network.aws_subnet.private["a"]
module.network.aws_vpc.this
$ terraform state show module.network.aws_vpc.this | head -5
# module.network.aws_vpc.this:
resource "aws_vpc" "this" {
    arn        = "arn:aws:ec2:eu-west-1:123456789012:vpc/vpc-0a1b2c3d4e5f67890"
    cidr_block = "10.20.0.0/16"
    id         = "vpc-0a1b2c3d4e5f67890"`,
      },
    },
    {
      title: "Remote backends and locking",
      body: `A remote backend stores state centrally, versions it, encrypts it and supports **locking**. With the S3 backend, enable bucket versioning (to recover from bad writes) and encryption, block public access, and restrict IAM access to the state bucket.

Since Terraform 1.10, the S3 backend supports **native locking** with \`use_lockfile = true\`, which creates a \`.tflock\` object next to the state using S3 conditional writes. The older DynamoDB-table locking still works but is deprecated. If a run crashes and leaves a lock, \`terraform force-unlock LOCK_ID\` removes it, but only after confirming nobody is applying.

Split state by **blast radius**: one state per environment and per component (network, data, apps) rather than one giant state. Smaller states plan faster, lock less contention, and limit the damage of a mistake.`,
      code: {
        language: "text",
        code: `terraform {
  backend "s3" {
    bucket       = "acme-terraform-state"
    key          = "prod/network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true      # S3-native locking (Terraform >= 1.10)
  }
}

# Another team member running apply at the same time sees:
# Error: Error acquiring the state lock
# Lock Info:
#   ID:        6f1c2d6e-3b0a-4c9e-9b1e-7f2a0d4c8e11
#   Path:      acme-terraform-state/prod/network/terraform.tfstate
#   Operation: OperationTypeApply
#   Who:       ada@laptop
#   Created:   2025-06-02 14:03:11 UTC`,
      },
    },
    {
      title: "Modules: inputs, outputs and versioning",
      body: `Any directory of \`.tf\` files is a module; the one you run commands in is the **root module**. A good child module has a focused purpose (a network, a service, a database), typed and documented variables, outputs for everything callers need, and no provider configuration of its own (it inherits providers from the caller).

Source modules from a path (\`./modules/network\`), the Terraform Registry (\`terraform-aws-modules/vpc/aws\` with \`version = "~> 6.0"\`), or Git with a tag (\`git::https://github.com/acme/tf-modules.git//network?ref=v2.3.0\`). **Pin versions** so a module change does not silently alter every environment that uses it; upgrade deliberately, environment by environment.`,
      code: {
        language: "text",
        code: `# modules/service/variables.tf
variable "name"          { type = string }
variable "image"         { type = string }
variable "desired_count" {
  type    = number
  default = 2
}

# modules/service/outputs.tf
output "service_url" { value = "https://\${aws_lb.this.dns_name}" }

# envs/prod/main.tf
module "checkout" {
  source        = "git::https://github.com/acme/tf-modules.git//service?ref=v2.3.0"
  name          = "checkout"
  image         = "ghcr.io/acme/checkout:1.42.0"
  desired_count = 6
}

output "checkout_url" { value = module.checkout.service_url }`,
      },
    },
    {
      title: "Environments: directories vs workspaces",
      body: `Two common layouts:

- **Directory per environment** (\`envs/staging\`, \`envs/prod\`), each with its own backend key and tfvars, calling shared modules. Explicit, easy to give prod stricter permissions, and environments can pin different module versions for staged rollouts. The most common choice for distinct environments.
- **CLI workspaces** (\`terraform workspace new staging\`): one configuration, multiple state files under the same backend. Convenient for short-lived copies (feature environments), but it is easy to apply to the wrong workspace, and all environments must share code and backend credentials.

Either way, keep production credentials separate and require approval for prod applies.`,
    },
    {
      title: "Drift, import and refactoring",
      body: `**Drift** happens when someone changes infrastructure outside Terraform. \`terraform plan\` shows it as changes to revert; \`terraform plan -refresh-only\` shows only what changed in the real world, and \`terraform apply -refresh-only\` accepts reality into state. Then either update the configuration to match (if the manual change was right) or apply to revert it. Run drift detection on a schedule in CI.

**Import** brings existing resources under management. Since Terraform 1.5 you can declare \`import\` blocks and run \`terraform plan -generate-config-out=generated.tf\` to draft the configuration. **moved** blocks (1.1+) rename or move resources into modules without destroy/create, and **removed** blocks (1.7+) stop managing a resource without destroying it. All three are reviewed in plans like any other change, unlike the older \`terraform state mv/rm\` commands.`,
      code: {
        language: "text",
        code: `import {
  to = aws_s3_bucket.legacy_assets
  id = "acme-legacy-assets"
}

moved {
  from = aws_vpc.main
  to   = module.network.aws_vpc.this
}

removed {
  from = aws_instance.old_bastion
  lifecycle { destroy = false }   # forget it, keep the instance
}`,
      },
    },
  ],

  syntax: {
    body: "State, module and drift commands:",
    code: {
      language: "bash",
      code: `terraform init -migrate-state          # move state to a newly configured backend
terraform state list | show ADDR      # inspect
terraform state mv SRC DST            # legacy rename (prefer moved blocks)
terraform state rm ADDR               # legacy forget (prefer removed blocks)
terraform force-unlock LOCK_ID        # only if you are sure no run is active
terraform plan -refresh-only          # show drift only
terraform plan -detailed-exitcode     # exit 0 = no changes, 2 = changes, 1 = error
terraform plan -generate-config-out=generated.tf   # with import blocks
terraform get -update                 # refresh module sources
terraform workspace list | new NAME | select NAME`,
    },
  },

  examples: [
    {
      id: "state-mapping",
      title: "State maps addresses to real IDs",
      level: "basic",
      language: "json",
      code: `{
  "version": 4,
  "terraform_version": "1.12.2",
  "serial": 42,
  "lineage": "b3c1e7c4-5d0a-4f2e-9a61-0c3d2b8f7e19",
  "outputs": { "bucket_arn": { "value": "arn:aws:s3:::acme-site-prod", "type": "string" } },
  "resources": [
    {
      "mode": "managed",
      "type": "aws_s3_bucket",
      "name": "site",
      "provider": "provider[\\"registry.terraform.io/hashicorp/aws\\"]",
      "instances": [
        { "attributes": { "id": "acme-site-prod", "bucket": "acme-site-prod", "arn": "arn:aws:s3:::acme-site-prod" } }
      ]
    }
  ]
}`,
      explanation: "`serial` increments on every write and `lineage` identifies the state's history; backends use them to refuse writing an older or unrelated state over a newer one. The `id` attribute is how Terraform finds the real bucket on the next refresh. Any attribute, including passwords, is stored in plaintext here.",
    },
    {
      id: "drift-js",
      title: "Detecting drift: state vs reality",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const state = {
  "aws_security_group_rule.ssh": { cidr: "10.0.0.0/8", port: 22 },
  "aws_instance.web": { instance_type: "t3.small" },
  "aws_s3_bucket.logs": { versioning: true },
};
const actual = {
  "aws_security_group_rule.ssh": { cidr: "0.0.0.0/0", port: 22 },   // opened in the console
  "aws_instance.web": { instance_type: "t3.small" },
  // aws_s3_bucket.logs was deleted manually
};

for (const [address, attrs] of Object.entries(state)) {
  const real = actual[address];
  if (!real) {
    console.log(address + ": deleted outside Terraform (will be recreated)");
    continue;
  }
  for (const [k, v] of Object.entries(attrs)) {
    if (real[k] !== v) console.log(address + "." + k + ": " + JSON.stringify(v) + " -> " + JSON.stringify(real[k]));
  }
}`,
      expectedOutput: `aws_security_group_rule.ssh.cidr: "10.0.0.0/8" -> "0.0.0.0/0"
aws_s3_bucket.logs: deleted outside Terraform (will be recreated)`,
      explanation: "This is what refresh discovers. A normal `plan` would propose reverting the SSH rule and recreating the bucket. Whether that is right depends on why the change was made: an emergency fix should be codified; an unauthorised change should be reverted and investigated.",
    },
    {
      id: "refactor-into-module",
      title: "Refactoring into a module without downtime",
      level: "advanced",
      language: "text",
      code: `# Before: resources at the root
# resource "aws_vpc" "main" { ... }
# resource "aws_subnet" "private" { for_each = ... }

# After: moved into ./modules/network, plus moved blocks in the root module
module "network" {
  source = "./modules/network"
  cidr   = "10.20.0.0/16"
}

moved {
  from = aws_vpc.main
  to   = module.network.aws_vpc.this
}
moved {
  from = aws_subnet.private
  to   = module.network.aws_subnet.private
}

# $ terraform plan
#   # aws_vpc.main has moved to module.network.aws_vpc.this
#   ...
# Plan: 0 to add, 0 to change, 0 to destroy.`,
      explanation: "Without `moved` blocks, Terraform would see the old addresses as removed (destroy) and the new ones as added (create), which for a VPC means tearing down the network. `moved` records the rename so the plan is a pure state move. Keep moved blocks for a while so every environment and every collaborator's state gets migrated.",
    },
    {
      id: "drift-schedule",
      title: "Real-world: nightly drift detection in CI",
      level: "real-world",
      language: "bash",
      code: `#!/usr/bin/env bash
# drift-check.sh: run nightly for each state; alert on drift
set -uo pipefail
for dir in envs/prod/network envs/prod/data envs/prod/apps; do
  terraform -chdir="$dir" init -input=false -lockfile=readonly > /dev/null
  terraform -chdir="$dir" plan -refresh-only -detailed-exitcode -input=false -no-color > "$dir/drift.txt"
  case $? in
    0) echo "ok     $dir" ;;
    2) echo "DRIFT  $dir"; curl -fsS -X POST "$SLACK_WEBHOOK" -d "{\\"text\\":\\"Terraform drift in $dir\\"}" ;;
    *) echo "ERROR  $dir"; exit 1 ;;
  esac
done`,
      explanation: "`-detailed-exitcode` turns the plan into a machine-readable signal: 0 means no drift, 2 means drift, 1 means error. `set -e` is deliberately omitted because exit code 2 is an expected outcome. Catching drift within a day keeps manual changes from piling up into a scary, unreviewable plan.",
    },
  ],

  internals: `### Locking semantics

Backends that support locking acquire it before any operation that might write state (plan also locks by default, to read a consistent snapshot). With S3-native locking, Terraform writes \`<key>.tflock\` using a **conditional PUT** (\`If-None-Match: *\`): S3 rejects the write if the object already exists, giving an atomic test-and-set. The lock body records who holds it and why. Releasing deletes the object. The DynamoDB method used a conditional \`PutItem\` in the same way.

### State writes and consistency

Terraform writes state **incrementally** during long applies, so a crash leaves state reflecting what was actually created, not nothing. Backends compare \`lineage\` and \`serial\` to prevent overwriting newer state with an older copy. S3 has offered strong read-after-write consistency since December 2020, which removed the need for the DynamoDB digest checks older setups used.

### Secrets in state

Marking a variable or output \`sensitive\` only hides it in CLI output; the value is still stored in state in plaintext. Mitigations: encrypt the backend and restrict access, prefer generating secrets outside Terraform (Secrets Manager rotation, Vault), and use **ephemeral resources and write-only arguments** (Terraform 1.10/1.11+) that are never persisted to state or plan files. OpenTofu additionally supports client-side state encryption.

### Module expansion

During graph construction, module calls are expanded into their resources with prefixed addresses. \`count\`/\`for_each\` on modules (since 0.13) multiply the whole subtree. Module boundaries do not create sequencing on their own: resources inside depend only on what they reference, so a module output that depends on one internal resource does not force the entire module to finish first.`,

  mistakes: [
    {
      title: "Committing terraform.tfstate to Git",
      explanation: "State contains secrets in plaintext, and Git provides no locking, so concurrent changes produce conflicting or lost state. Use a remote backend and add `*.tfstate*` and `.terraform/` to .gitignore.",
      wrong: { language: "bash", code: `git add terraform.tfstate && git commit -m "update state"` },
      right: { language: "text", code: `# .gitignore\n.terraform/\n*.tfstate\n*.tfstate.*\n# commit .terraform.lock.hcl, NOT state` },
    },
    {
      title: "Force-unlocking a lock that is still in use",
      explanation: "A lock may belong to a CI job that is still applying. Force-unlocking lets two writers run concurrently and can corrupt state. Check who holds the lock and whether that process is alive first.",
    },
    {
      title: "Renaming resources without moved blocks",
      explanation: "Renaming `aws_db_instance.main` to `aws_db_instance.primary` in code makes Terraform plan a destroy and a create. Add a `moved` block, and read the plan for any unexpected destroys.",
      wrong: { language: "text", code: `resource "aws_db_instance" "primary" { ... }   # was "main"` },
      right: { language: "text", code: `resource "aws_db_instance" "primary" { ... }\n\nmoved {\n  from = aws_db_instance.main\n  to   = aws_db_instance.primary\n}` },
    },
    {
      title: "One giant state for everything",
      explanation: "A single state for all environments and components makes every plan slow, serialises all teams on one lock, and lets a mistake in a DNS change touch the production database. Split by environment and component.",
    },
  ],

  bestPractices: [
    "Store state in a versioned, encrypted remote backend with locking, and restrict who can read it.",
    "Split state per environment and component to limit blast radius and lock contention.",
    "Build small, focused modules with typed inputs and outputs, and pin module versions.",
    "Refactor with moved, import and removed blocks so every state change is visible in a reviewed plan.",
    "Detect drift on a schedule and treat console changes as incidents to codify or revert.",
  ],

  interview: [
    {
      question: "Why does Terraform need a state file?",
      answer: "To map each resource address in configuration to the real object it manages (by ID), to know which objects it owns among everything in the account, to store dependency metadata for correct ordering (especially destroys), and to cache attributes for performance. Without state, Terraform could not tell whether a resource should be created, updated or is unrelated.",
      level: "intermediate",
    },
    {
      question: "What does state locking protect against, and how does the S3 backend implement it?",
      answer: "It prevents two operations from reading and writing the same state concurrently, which could create duplicate resources or lose updates. Since Terraform 1.10 the S3 backend writes a `.tflock` object with a conditional write that fails if it already exists (atomic test-and-set); older setups used a conditional write to a DynamoDB table.",
      level: "intermediate",
    },
    {
      question: "Someone changed a security group in the console. How do you handle it with Terraform?",
      answer: "Run `terraform plan -refresh-only` to see the drift. Decide whether the change was legitimate: if yes, update the configuration to match (and accept it into state with a refresh-only apply); if not, run a normal apply to revert it. Then find out why it happened and add scheduled drift detection and tighter console permissions.",
      level: "advanced",
    },
    {
      question: "How do you bring an existing, manually created resource under Terraform management?",
      answer: "Add an `import` block with the target address and the real ID (or use `terraform import`), write or generate the matching configuration (`plan -generate-config-out`), and iterate until the plan shows no changes. Then apply to record it in state.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "drift-report",
      title: "Generate a drift report",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `driftReport(state, actual)`. Both map resource addresses to attribute objects. Return an array (sorted by address, then attribute) of strings: `\"<address>: deleted\"` if a resource in state no longer exists in `actual`, and `\"<address>.<attr>: <old> -> <new>\"` (values via `JSON.stringify`) for every attribute in state whose actual value differs. Ignore resources that exist only in `actual` (they are not managed by Terraform).",
      requirements: ["Report deleted resources", "Report changed attributes with JSON-formatted old and new values", "Sort deterministically and ignore unmanaged resources"],
      input: "driftReport({ \"aws_sg.ssh\": { cidr: \"10.0.0.0/8\" } }, { \"aws_sg.ssh\": { cidr: \"0.0.0.0/0\" } })",
      expectedOutput: "[ 'aws_sg.ssh.cidr: \"10.0.0.0/8\" -> \"0.0.0.0/0\"' ]",
      starter: `function driftReport(state, actual) {
  const report = [];
  for (const address of Object.keys(state)) {
    if (!actual[address]) report.push(address + ": deleted");
  }
  return report;
}
`,
      hints: [
        "Iterate `Object.keys(state).sort()`; for each, if missing in actual push the deleted message.",
        "Otherwise iterate `Object.keys(state[address]).sort()` and compare `JSON.stringify` of both values.",
      ],
      tests: [
        { description: "changed attribute", call: "driftReport({ \"aws_sg.ssh\": { cidr: \"10.0.0.0/8\" } }, { \"aws_sg.ssh\": { cidr: \"0.0.0.0/0\" } })", expected: ["aws_sg.ssh.cidr: \"10.0.0.0/8\" -> \"0.0.0.0/0\""] },
        { description: "deleted resource", call: "driftReport({ \"aws_s3_bucket.logs\": { versioning: true } }, {})", expected: ["aws_s3_bucket.logs: deleted"] },
        { description: "no drift", call: "driftReport({ \"a.b\": { x: 1 } }, { \"a.b\": { x: 1 }, \"a.unmanaged\": { y: 2 } })", expected: [] },
        {
          description: "sorted, numbers and booleans",
          call: "driftReport({ \"z.r\": { size: 2, on: true }, \"a.r\": { n: 1 } }, { \"z.r\": { size: 3, on: false }, \"a.r\": { n: 1 } })",
          expected: ["z.r.on: true -> false", "z.r.size: 2 -> 3"],
          hidden: true,
        },
      ],
      solution: `function driftReport(state, actual) {
  const report = [];
  for (const address of Object.keys(state).sort()) {
    const real = actual[address];
    if (!real) {
      report.push(address + ": deleted");
      continue;
    }
    for (const attr of Object.keys(state[address]).sort()) {
      const before = JSON.stringify(state[address][attr]);
      const after = JSON.stringify(real[attr]);
      if (before !== after) report.push(address + "." + attr + ": " + before + " -> " + after);
    }
  }
  return report;
}`,
      explanation: "Drift detection only considers resources Terraform manages (those in state); other objects in the account are invisible to it, which is exactly why resources created by hand never show up as drift. Comparing JSON strings handles strings, numbers and booleans uniformly for this report.",
    },
    {
      kind: "code",
      id: "state-lock",
      title: "Implement state locking with conditional writes",
      difficulty: "medium",
      language: "javascript",
      prompt: `Model a backend's locking. Write \`createBackend()\` returning an object with:

- \`lock(key, who)\`: if no lock exists for \`key\`, create one and return \`{ ok: true }\`; otherwise return \`{ ok: false, heldBy: <current holder> }\` (a conditional write that fails if the object exists).
- \`unlock(key, who)\`: release only if \`who\` holds the lock; return \`true\` if released, \`false\` otherwise.
- \`forceUnlock(key)\`: remove the lock regardless of holder; return \`true\` if a lock was removed.
- \`writeState(key, who, serial)\`: allowed only if \`who\` holds the lock **and** \`serial\` is greater than the stored serial (initially 0). Return \`true\` and store the serial on success, \`false\` otherwise.`,
      requirements: ["Atomic test-and-set lock per key", "Only the holder can unlock or write", "Reject writes with a serial that is not newer"],
      input: "lock(\"prod\", \"ada\") then lock(\"prod\", \"ci\")",
      expectedOutput: "{ ok: true }, then { ok: false, heldBy: 'ada' }",
      starter: `function createBackend() {
  return {
    lock(key, who) { return { ok: true }; },
    unlock(key, who) { return true; },
    forceUnlock(key) { return true; },
    writeState(key, who, serial) { return true; },
  };
}
`,
      hints: [
        "Use two Maps: `locks` (key → holder) and `serials` (key → number).",
        "lock: `if (locks.has(key)) return { ok: false, heldBy: locks.get(key) }`.",
        "writeState: check `locks.get(key) === who` and `serial > (serials.get(key) ?? 0)`.",
      ],
      tests: [
        { description: "second locker is rejected", call: "(() => { const b = createBackend(); return [b.lock(\"prod\", \"ada\"), b.lock(\"prod\", \"ci\")]; })()", expected: [{ ok: true }, { ok: false, heldBy: "ada" }] },
        { description: "different keys are independent", call: "(() => { const b = createBackend(); b.lock(\"prod\", \"ada\"); return b.lock(\"staging\", \"ci\"); })()", expected: { ok: true } },
        { description: "only holder can unlock", call: "(() => { const b = createBackend(); b.lock(\"prod\", \"ada\"); return [b.unlock(\"prod\", \"ci\"), b.unlock(\"prod\", \"ada\"), b.lock(\"prod\", \"ci\").ok]; })()", expected: [false, true, true] },
        { description: "writes need the lock and a newer serial", call: "(() => { const b = createBackend(); const noLock = b.writeState(\"prod\", \"ada\", 1); b.lock(\"prod\", \"ada\"); return [noLock, b.writeState(\"prod\", \"ada\", 1), b.writeState(\"prod\", \"ada\", 1), b.writeState(\"prod\", \"ada\", 2)]; })()", expected: [false, true, false, true] },
        { description: "force unlock", call: "(() => { const b = createBackend(); b.lock(\"prod\", \"crashed-ci\"); return [b.forceUnlock(\"prod\"), b.forceUnlock(\"prod\"), b.lock(\"prod\", \"ada\").ok]; })()", expected: [true, false, true], hidden: true },
        { description: "non-holder cannot write", call: "(() => { const b = createBackend(); b.lock(\"prod\", \"ada\"); return b.writeState(\"prod\", \"ci\", 5); })()", expected: false, hidden: true },
      ],
      solution: `function createBackend() {
  const locks = new Map();   // key -> holder
  const serials = new Map(); // key -> last written serial
  return {
    lock(key, who) {
      if (locks.has(key)) return { ok: false, heldBy: locks.get(key) };
      locks.set(key, who); // the "conditional write" succeeded
      return { ok: true };
    },
    unlock(key, who) {
      if (locks.get(key) !== who) return false;
      locks.delete(key);
      return true;
    },
    forceUnlock(key) {
      return locks.delete(key);
    },
    writeState(key, who, serial) {
      if (locks.get(key) !== who) return false;
      if (serial <= (serials.get(key) ?? 0)) return false;
      serials.set(key, serial);
      return true;
    },
  };
}`,
      explanation: "The check-and-create in `lock` must be atomic, which in a real backend is guaranteed by the storage service (S3 `If-None-Match`, DynamoDB condition expressions, GCS generation preconditions). The serial check is a second line of defence: even with locking, refusing to overwrite newer state with an older serial protects against a stale copy being pushed. `forceUnlock` bypasses both protections, which is why it should be rare and deliberate.",
    },
    {
      kind: "self-check",
      id: "module-layout",
      title: "Design a multi-environment layout",
      difficulty: "hard",
      language: "text",
      prompt: "Design the repository layout and backend configuration for a company with `staging` and `prod`, each with separate `network`, `data` and `apps` components. Write: the directory tree, one complete backend block, a reusable `network` module interface (variables and outputs), and how `apps` reads the VPC and subnet IDs produced by `network`.",
      requirements: ["Separate state per environment and component", "Versioned shared modules", "A clear mechanism for passing outputs between components"],
      hints: [
        "Each `envs/<env>/<component>` directory is its own root module with its own backend key.",
        "Components can read other states with the `terraform_remote_state` data source, or look resources up with data sources by tag.",
        "Pin module sources with `?ref=vX.Y.Z` so prod can lag behind staging.",
      ],
      checklist: [
        "Directory tree has `modules/` and `envs/staging|prod/network|data|apps`",
        "Backend block uses a unique key per env/component, `encrypt = true` and locking (`use_lockfile = true` or a DynamoDB table)",
        "`network` module declares typed variables (e.g. `cidr`, `azs`) and outputs `vpc_id` and `private_subnet_ids`",
        "`apps` obtains network outputs via `terraform_remote_state` or data sources, not hard-coded IDs",
        "Module sources are version-pinned",
        "Explains that prod state access is restricted separately from staging",
      ],
      solution: `infra/
  modules/
    network/   (main.tf, variables.tf, outputs.tf)
    service/
  envs/
    staging/{network,data,apps}/  main.tf  backend.tf  terraform.tfvars
    prod/{network,data,apps}/     main.tf  backend.tf  terraform.tfvars

# envs/prod/network/backend.tf
terraform {
  backend "s3" {
    bucket       = "acme-tfstate-prod"        # separate bucket/account for prod
    key          = "network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}

# modules/network/variables.tf
variable "cidr" { type = string }
variable "azs"  { type = list(string) }
# modules/network/outputs.tf
output "vpc_id"             { value = aws_vpc.this.id }
output "private_subnet_ids" { value = [for s in aws_subnet.private : s.id] }

# envs/prod/network/main.tf
module "network" {
  source = "git::https://github.com/acme/tf-modules.git//network?ref=v3.1.0"
  cidr   = "10.20.0.0/16"
  azs    = ["eu-west-1a", "eu-west-1b", "eu-west-1c"]
}
output "vpc_id"             { value = module.network.vpc_id }
output "private_subnet_ids" { value = module.network.private_subnet_ids }

# envs/prod/apps/main.tf
data "terraform_remote_state" "network" {
  backend = "s3"
  config = {
    bucket = "acme-tfstate-prod"
    key    = "network/terraform.tfstate"
    region = "eu-west-1"
  }
}
module "checkout" {
  source     = "git::https://github.com/acme/tf-modules.git//service?ref=v2.3.0"
  vpc_id     = data.terraform_remote_state.network.outputs.vpc_id
  subnet_ids = data.terraform_remote_state.network.outputs.private_subnet_ids
}`,
      explanation: "Separate states per environment and component keep plans fast and limit blast radius; a separate prod bucket (ideally in a separate account) lets IAM restrict who can touch production. `terraform_remote_state` exposes only root-module outputs, which forms an explicit contract between components. Pinned module versions allow rolling a module change through staging before prod.",
    },
  ],

  quiz: [
    {
      id: "q-state-secrets",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Marking a variable `sensitive = true` prevents its value from being written to the state file.",
      answer: false,
      explanation: "`sensitive` only redacts CLI output. The value is still stored in state in plaintext, so state must be protected. Ephemeral values and write-only arguments avoid persistence.",
    },
    {
      id: "q-lock-purpose",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does state locking prevent?",
      options: ["Reading state from S3", "Two Terraform runs modifying the same state at the same time", "Drift in the cloud account", "Provider upgrades"],
      answer: 1,
      explanation: "Locking serialises operations on a state so concurrent applies cannot corrupt it or duplicate resources.",
    },
    {
      id: "q-rename",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You rename `aws_db_instance.main` to `aws_db_instance.primary`. The plan shows 1 to add and 1 to destroy. What should you do?",
      options: ["Apply: the data will be migrated", "Add a moved block from the old to the new address", "Delete the state file", "Use count instead"],
      answer: 1,
      explanation: "A moved block tells Terraform the object was renamed, turning destroy+create into a state move.",
    },
    {
      id: "q-refresh-only",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the command that shows drift without proposing to revert it: `terraform plan -________`",
      accepted: ["refresh-only"],
      explanation: "`-refresh-only` compares state with the real infrastructure only.",
    },
    {
      id: "q-good-module",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are good practices for reusable modules? (Select all that apply)",
      options: ["Typed, documented input variables", "Configuring providers with credentials inside the module", "Outputs for values callers need", "Pinning module versions where they are used"],
      answers: [0, 2, 3],
      explanation: "Child modules should inherit provider configuration from the caller; embedding provider credentials makes them inflexible and insecure.",
    },
  ],

  recap: [
    "State maps resource addresses to real IDs and attributes; it is required, sensitive and must never be hand-edited.",
    "Use a remote, encrypted, versioned backend with locking; S3-native locking uses conditional writes.",
    "Split state per environment and component; pass values via outputs and remote state or data sources.",
    "Modules package configuration with inputs and outputs; pin their versions.",
    "Handle drift with refresh-only plans, and refactor with moved/import/removed blocks.",
  ],

  flashcards: [
    { id: "fc-state", kind: "definition", front: "Terraform state?", back: "Record mapping each resource address to its real object ID and last known attributes." },
    { id: "fc-lock", kind: "concept", front: "How does S3-native locking work?", back: "A `.tflock` object written with a conditional PUT that fails if it already exists." },
    { id: "fc-moved", kind: "syntax", front: "Rename a resource without recreating it?", back: "`moved { from = OLD_ADDR  to = NEW_ADDR }`" },
    { id: "fc-drift", kind: "definition", front: "Drift?", back: "A difference between real infrastructure and Terraform's state/config, usually from manual changes." },
    { id: "fc-state-git", kind: "mistake", front: "Why not commit tfstate to Git?", back: "Plaintext secrets and no locking; use a remote backend." },
  ],

  references: [
    { label: "Terraform: State", url: "https://developer.hashicorp.com/terraform/language/state" },
    { label: "Terraform: S3 backend", url: "https://developer.hashicorp.com/terraform/language/backend/s3" },
    { label: "Terraform: Modules", url: "https://developer.hashicorp.com/terraform/language/modules" },
    { label: "Terraform: Refactoring with moved blocks", url: "https://developer.hashicorp.com/terraform/language/modules/develop/refactoring" },
  ],
};

const infrastructureAsCode: Module = {
  slug: "infrastructure-as-code-terraform",
  title: "Infrastructure as Code with Terraform",
  level: "advanced",
  introduction: `Infrastructure as Code turns servers, networks and cloud services into reviewed, versioned, repeatable code. This module explains the ideas behind declarative IaC and then goes deep on Terraform: providers, resources, the plan/apply cycle and dependency graph, followed by state, remote backends and locking, modules, environments, and drift.`,
  objectives: [
    "Explain declarative IaC, idempotency and immutable infrastructure",
    "Write and apply Terraform configurations with variables, outputs and dependencies",
    "Read plans critically, especially replacements and destroys",
    "Operate state safely with remote backends and locking",
    "Structure code with modules and environments, and handle drift and refactoring",
  ],
  lessons: [terraformFundamentals, terraformStateModules],
  quiz: [
    {
      id: "m5-plan-summary",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A reviewer sees `Plan: 1 to add, 0 to change, 1 to destroy.` for a change that only edited a database parameter. What should they do?",
      options: ["Approve, it is a simple update", "Look for a `-/+` replacement and check whether the database would be recreated", "Run apply twice", "Delete the state lock"],
      answer: 1,
      explanation: "1 add + 1 destroy for a single edited resource is the signature of a replacement, which for a database can mean data loss.",
    },
    {
      id: "m5-state",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where should a team store Terraform state?",
      options: ["In Git next to the code", "In a remote backend with encryption, versioning and locking", "On the laptop of the person who last applied", "In the provider block"],
      answer: 1,
      explanation: "Remote backends provide sharing, locking, encryption and history.",
    },
    {
      id: "m5-order",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Terraform applies resources strictly in the order they appear in the .tf files.",
      answer: false,
      explanation: "Order comes from the dependency graph built from references and depends_on, not file order; independent resources run in parallel.",
    },
    {
      id: "m5-drift",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An engineer manually increased an autoscaling group's max size during an incident. What happens at the next normal `terraform apply`?",
      options: ["Nothing; Terraform ignores manual changes", "Terraform reverts the max size to the configured value", "Terraform updates the configuration file", "The apply fails"],
      answer: 1,
      explanation: "Terraform converges to configuration. Codify the change (or use `ignore_changes` for attributes intentionally managed elsewhere) before applying.",
    },
    {
      id: "m5-foreach",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which meta-argument creates instances keyed by map keys or set values? (one word with an underscore)",
      accepted: ["for_each"],
      explanation: "`for_each` gives each instance a stable key, unlike `count`.",
    },
  ],
  assignment: {
    title: "Infrastructure for two environments, as code",
    brief: "Using Terraform (or OpenTofu) and a cloud account or a local provider such as the Docker or Kubernetes provider, build a reusable module and deploy it to staging and prod with remote state, locking, CI planning and drift detection.",
    requirements: [
      "A remote backend with encryption and locking, with separate state per environment",
      "A reusable module with typed, validated variables and documented outputs, consumed by both environments at pinned versions",
      "A CI workflow that runs fmt, validate, a linter/security scanner and plan on pull requests, and applies the saved plan on merge",
      "A scheduled drift-detection job using `plan -refresh-only -detailed-exitcode`",
    ],
    acceptanceCriteria: [
      "A second `apply` with no changes reports no changes",
      "Running two applies concurrently shows a lock error for the second",
      "Renaming a resource with a moved block produces a plan with 0 to add and 0 to destroy",
      "A manual change made in the console is reported by the drift job",
    ],
    stretchGoals: ["Add policy-as-code checks (OPA/Conftest) that block public buckets", "Import a manually created resource with an import block and generated configuration"],
  },
  summary: [
    "IaC brings review, history and repeatability to infrastructure; declarative tools converge to desired state.",
    "Terraform plans by refreshing state and diffing against configuration, then applies in dependency order.",
    "State is critical and sensitive: remote, encrypted, locked and split by blast radius.",
    "Modules and moved/import blocks enable reuse and safe refactoring; drift detection keeps code and reality aligned.",
  ],
};

export default infrastructureAsCode;
