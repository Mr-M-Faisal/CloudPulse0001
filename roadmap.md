# CloudPulse Roadmap

**Current scope:** The user requested completion through all phases, separate frontend/backend folders, and confirmed the Lovable-compatible path. Keep one TanStack edge app; use Lovable Cloud rather than a standalone Express/MongoDB service. AWS deployment and paid resources still require cost/resource approval.

- [x] **Phase 0 — Planning and architecture:** Inspect the starter, record the platform mismatch, document the compatible direction, and identify the next phase.
- [ ] **Phase 1 — Adapted project setup (in progress):** Organize frontend and backend code in separate folders while keeping the existing TanStack Start app as the single deployable project.
- [ ] **Phase 2 — Data and authentication:** Lovable Cloud is connected. Add email/password plus managed social sign-in, with minimal profiles for display names and user-specific preferences.
- [ ] **Phase 3 — Monitor management:** Add and manage owned monitor records and settings.
- [ ] **Phase 4 — Scheduled monitoring:** Select a compatible scheduler, implement safe checks and failure confirmation, and test the worker flow.
- [ ] **Phase 5 — Uptime and incidents:** Calculate uptime and response-time metrics and manage incident transitions.
- [ ] **Phase 6 — Dashboard and analytics:** Build the responsive monitor dashboard and detail views.
- [ ] **Phase 7 — Notifications:** Add configurable down/recovery alerts with duplicate prevention after provider approval.
- [ ] **Phase 8 — Public status pages:** Publish only explicitly public service status and history.
- [ ] **Phase 9 — Security and verification:** Review authorization, SSRF protections, rate limits, retention, logging, and automated tests.
- [ ] **Phase 10 — Containers and CI:** Add only deployment automation compatible with the approved runtime.
- [ ] **Phase 11 — Production launch:** Revisit hosting and costs; do not deploy or create paid AWS resources without explicit approval.

**Open item:** AWS production deployment and any paid resources still require an explicit cost/resource approval. Scheduled check cadence remains to be chosen before Phase 4.