# DevOps: Coverage Map

Maps the DevOps section of `task.md` (COURSE 12 "AWS Cloud and DevOps" → DevOps) to course → module → lesson. Status ✅ = covered with explanation, examples, exercises and quiz.

## task.md bullets owned by this course (`devops`)

| task.md bullet | Module | Lesson | Key subtopics | Status |
|---|---|---|---|---|
| Linux fundamentals | 01 linux-fundamentals | The Linux Filesystem, Users and Permissions (`filesystem-users-permissions`) | FHS; users, groups and sudo; permission bits; chmod/chown/umask; setuid/setgid/sticky | ✅ |
| | 01 linux-fundamentals | Processes, Signals, systemd and Package Management (`processes-signals-systemd-packages`) | Inspecting processes; signals and graceful shutdown; systemd units; apt and dnf | ✅ |
| Shell scripting | 02 shell-scripting | Bash Scripting: Variables, Quoting, Control Flow and Exit Codes (`bash-scripting-fundamentals`) | Parameter expansion; quoting and word splitting; conditionals; loops and functions; strict mode and trap | ✅ |
| | 02 shell-scripting | Pipes, Redirection and Text Processing with grep, sed, awk and jq (`pipes-redirection-text-processing`) | Redirection and file descriptors; grep; sed; awk; jq | ✅ |
| Networking fundamentals | 03 networking-fundamentals | Network Models, IP Addressing, Subnets (CIDR) and NAT (`network-models-ip-addressing`) | OSI vs TCP/IP; CIDR; private ranges and IPv6; routing; NAT | ✅ |
| | 03 networking-fundamentals | Transport Layer: TCP vs UDP, Ports and Sockets (`tcp-udp-ports`) | Ports and sockets; reliability; flow/congestion control; UDP; connection states | ✅ |
| DNS | 04 dns-http-ssh | DNS: Resolution, Record Types and TTL Caching (`dns`) | Record types; TTL and caching; dig; /etc/hosts and resolv.conf | ✅ |
| HTTP/HTTPS | 04 dns-http-ssh | HTTP and HTTPS: Messages, Versions, TLS and Certificates (`http-https-tls`) | HTTP message anatomy; status codes and headers; HTTP/1.1 vs 2 vs 3; certificate chain; HSTS and TLS termination | ✅ |
| SSH | 04 dns-http-ssh | SSH: Keys, Agent, Config and Tunnels (`ssh`) | Key pairs and authorized_keys; host keys; ssh-agent; ~/.ssh/config and ProxyJump; port forwarding | ✅ |
| Infrastructure as Code | 05 infrastructure-as-code | Infrastructure as Code and Terraform Fundamentals (`iac-terraform-fundamentals`) | IaC approaches and tools; declarative vs imperative | ✅ |
| | 07 reliability-operations | Configuration Management and Secrets Management (`config-management-secrets`) | Ansible; mutable config vs immutable images | ✅ |
| Terraform fundamentals | 05 infrastructure-as-code | Infrastructure as Code and Terraform Fundamentals (`iac-terraform-fundamentals`) | Providers, resources, data sources; variables, locals, outputs; reading a plan; dependency graph | ✅ |
| | 05 infrastructure-as-code | Terraform State, Remote Backends, Locking, Modules and Drift (`terraform-state-modules-drift`) | State; remote backends and locking; modules; environments; drift, import, moved blocks | ✅ |
| Monitoring | 06 observability | Monitoring with Metrics: Prometheus, Golden Signals, Dashboards and Alerting (`metrics-monitoring-alerting`) | Metric types; cardinality; PromQL; golden signals/RED/USE; alerting | ✅ |
| | 06 observability | Distributed Tracing and OpenTelemetry (`distributed-tracing-opentelemetry`) | Spans; W3C Trace Context; OpenTelemetry; sampling | ✅ |
| | 07 reliability-operations | Site Reliability Engineering: SLIs, SLOs, Error Budgets and Burn-Rate Alerts (`slos-error-budgets`) | SLIs; error budgets; burn-rate alerts | ✅ |
| Logging | 06 observability | Logging: Structured Logs, Levels, Aggregation and Retention (`structured-logging`) | Structured events; log levels; logs on Linux and in containers; retention and redaction | ✅ |
| Secrets (operational) | 07 reliability-operations | Configuration Management and Secrets Management (`config-management-secrets`) | Vault, cloud secret managers, SOPS; short-lived credentials, rotation, secret scanning | ✅ |

Extra operational content beyond the bullets: Incident Response, On-Call and Blameless Postmortems (`incident-response`, module 07).

## task.md bullets owned by other courses

| task.md bullet | Course | Module | Lesson(s) |
|---|---|---|---|
| Docker | `docker` | 02 images-and-dockerfiles, 03 production-images | Images, Layers and the Build Cache; Dockerfile Instructions, CMD vs ENTRYPOINT and .dockerignore; Multi-Stage Builds and BuildKit Features; Small and Secure Images; Registries, Image References and Tagging Strategies |
| Containers | `docker` | 01 container-fundamentals, 04 storage-and-networking | Containers vs Virtual Machines; Under the Hood: Namespaces, cgroups and OverlayFS; Persisting Data: Volumes, Bind Mounts and tmpfs; Container Networking |
| Docker Compose | `docker` | 05 compose-and-operations | Docker Compose: Services, Health-Based Startup, Profiles, Environment and Secrets |
| Kubernetes | `kubernetes` | 01 architecture, 05 operations, 06 production-operations | Cluster Architecture; The Declarative Model; Autoscaling, Namespaces, RBAC and Network Policies; Packaging with Helm and Kustomize |
| Pods | `kubernetes` | 02 workloads | Pods: Lifecycle, Probes, Resources and QoS |
| Deployments | `kubernetes` | 02 workloads | ReplicaSets and Deployments: Rolling Updates and Rollbacks |
| Services | `kubernetes` | 03 networking | Services, EndpointSlices, kube-proxy and Cluster DNS |
| Ingress | `kubernetes` | 03 networking | Ingress and the Gateway API: HTTP Routing into the Cluster |
| ConfigMaps | `kubernetes` | 04 config-storage | ConfigMaps and Secrets: Configuration Outside the Image |
| Secrets | `kubernetes` | 04 config-storage | ConfigMaps and Secrets: Configuration Outside the Image (pipeline secrets: `cicd` reusable-secure-workflows; host/app secrets: this course, `config-management-secrets`; AWS: `aws` Encryption and Secrets: KMS, Secrets Manager and Parameter Store) |
| CI/CD | `cicd` | 01 ci-foundations | Continuous Integration Principles: Fast Feedback, Trunk-Based Development and the Test Pyramid; Pipeline Design: Stages, Caching, Artefacts, Parallelism and Matrix Builds (see `cicd/COVERAGE.md`) |
| GitHub Actions | `cicd` | 02 github-actions | GitHub Actions: Workflows, Events, Jobs, Steps, Runners and Expressions; Reusable Workflows, Composite Actions, Secrets, OIDC and Environments |
| Deployment strategies | `cicd` | 03 deployment-strategies | Deployment Strategies: Recreate, Rolling, Blue-Green and Canary; Feature Flags and Dark Launches: Separating Deploy from Release; Rollbacks, Roll-Forwards and Database Migrations in Pipelines |
| Cloud architecture diagrams, simulated AWS workflows | `aws` | 10 architecture (and all AWS modules) | See `aws/COVERAGE.md`; no course requires real AWS credentials (Terraform labs here are self-checked/simulated) |

## Course objectives (`index.ts`)

| Objective | Covered in |
|---|---|
| Navigate and administer Linux systems | Module 01 |
| Write robust shell scripts | Module 02 |
| Understand TCP/IP, DNS, HTTP/HTTPS and SSH | Modules 03, 04 |
| Provision infrastructure with Terraform | Module 05 |
| Set up monitoring, logging and alerting | Module 06 |
| Run services reliably with SLOs, incident response, configuration management and secrets management | Module 07 |

Review (2026-12): every bullet in the DevOps section maps to an existing lesson in `devops`, `docker`, `kubernetes`, `cicd` or `aws`; no gaps found, so no content was added.
