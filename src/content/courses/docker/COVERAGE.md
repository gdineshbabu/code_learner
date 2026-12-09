# Docker course: curriculum coverage

Source: `task.md` COURSE 12 → DevOps (lines 1152–1179), Docker bullets: "Docker.", "Containers.", "Docker Compose." (Docker is also listed as a standalone course in the course list near the top of task.md, so it is covered here in depth.) Targets current Docker Engine (BuildKit as the default builder, Compose v2 `docker compose`, cgroups v2).

## task.md bullets → module / lesson

| task.md bullet | Module | Lesson | Subtopic / section | Status |
|---|---|---|---|---|
| Containers (what they are, vs VMs) | 01 container-fundamentals | containers-vs-virtual-machines | Containers vs virtual machines; Images vs containers | ✅ |
| Containers (runtime stack, OCI) | 01 container-fundamentals | containers-vs-virtual-machines | The runtime stack and the OCI standards; Docker on macOS and Windows | ✅ |
| Containers (Linux internals) | 01 container-fundamentals | namespaces-cgroups-overlayfs | Namespaces; cgroups v2; OverlayFS; Capabilities, seccomp and the root user | ✅ |
| Docker: images, layers, build cache | 02 images-and-dockerfiles | images-layers-build-cache | Manifests, configs and digests; Which instructions create layers; Ordering for cache efficiency; Where the cache lives in CI | ✅ |
| Docker: Dockerfile instructions | 02 images-and-dockerfiles | dockerfile-instructions | FROM/RUN/WORKDIR; COPY vs ADD; ARG vs ENV; ENTRYPOINT vs CMD; USER/EXPOSE/HEALTHCHECK; .dockerignore | ✅ |
| Docker: multi-stage builds, BuildKit | 02 images-and-dockerfiles | multi-stage-builds-and-buildkit | Anatomy of a multi-stage build; Cache mounts; Build secrets and SSH; Multi-platform builds | ✅ |
| Docker: small, secure images, scanning | 03 production-images | image-size-and-security | Choosing a base image; Running as non-root; Vulnerability scanning in CI; Pinning | ✅ |
| Docker: registries and tagging | 03 production-images | registries-and-tagging | Image reference anatomy; Authentication and registry types; Tagging strategies; Rate limits, mirrors, retention and signing | ✅ |
| Docker: volumes and bind mounts | 04 storage-and-networking | volumes-and-bind-mounts | Choosing a mount type; `--mount` vs `-v`; Permissions and UIDs; Backup, restore and volume drivers | ✅ |
| Docker: networking | 04 storage-and-networking | container-networking | Default vs user-defined bridge; Port publishing; Host and none networking; Reaching the host and other hosts | ✅ |
| Docker Compose | 05 compose-and-operations | docker-compose | Services, builds, networks and volumes; depends_on and healthchecks; Environment; Secrets; Profiles, overrides, include and watch | ✅ |
| Docker: operating and debugging containers | 05 compose-and-operations | debugging-containers | Triage workflow; exec/cp/diff; Debugging images with no shell; Restart policies; Host hygiene | ✅ |
| Containers: runtime hardening (capabilities, seccomp, AppArmor/SELinux, sandboxed runtimes) | 06 container-security | runtime-security-profiles | Default capabilities; Root vs non-root and no-new-privileges; Seccomp profiles; AppArmor and SELinux; Resource limits; gVisor and Kata | ✅ |
| Docker: daemon and host security | 06 container-security | daemon-and-host-security | Socket and docker group; userns-remap; Rootless mode; Remote daemons (SSH, mTLS); CI builds; Auditing a host | ✅ |
| Docker: image supply chain (SBOM, provenance, signing) | 06 container-security | supply-chain-security | SBOMs; Provenance and SLSA; Signing with cosign; Verification and enforcement; VEX | ✅ |

## Course objectives (index.ts) → modules

| Objective | Covered in |
|---|---|
| Explain containers vs virtual machines and the Linux features behind them | Module 01 (both lessons) |
| Write efficient, secure, multi-stage Dockerfiles | Module 02 (dockerfile-instructions, multi-stage-builds-and-buildkit), Module 03 (image-size-and-security) |
| Manage volumes, networks and environment configuration | Module 04 (both lessons), Module 05 (docker-compose: environment and secrets) |
| Compose multi-container applications | Module 05 (docker-compose) |
| Optimise image size and build caching | Module 02 (images-layers-build-cache), Module 03 (image-size-and-security) |
| Harden container runtimes, the Docker daemon and the image supply chain | Module 06 (all three lessons) |

## Overlap notes

- Capabilities and seccomp are introduced briefly in 01 namespaces-cgroups-overlayfs and applied (`--cap-drop=ALL`, `no-new-privileges`) in 03 image-size-and-security; 06 runtime-security-profiles is the in-depth treatment and links back.
- Vulnerability scanning (Trivy, Grype, Docker Scout gates) is taught once, in 03 image-size-and-security. 06 supply-chain-security links there and covers only SBOM reuse, provenance, signing, verification and VEX.
- 03 registries-and-tagging mentions signing and OCI referrers in passing and links to 06 supply-chain-security.
- Build secrets (`RUN --mount=type=secret`) are taught in 02 multi-stage-builds-and-buildkit; 06 refers to them for provenance `mode=max`.

## Visualizations

`docker-layers` is used in Modules 01, 02 and 05, and in 06 runtime-security-profiles.
