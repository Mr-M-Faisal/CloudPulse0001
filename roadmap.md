# CloudPulse Roadmap

**Updated scope:** The user has requested completion through all phases and separate frontend/backend folders. The repository has a fixed TanStack edge runtime, so the exact standalone Next.js/Express/MongoDB layout is not directly compatible; the deployment path is awaiting the user's choice.

- [x] **Phase 0 — Planning and architecture:** Inspect the starter, record the platform mismatch, document the compatible direction, and identify the next phase.
- [ ] **Phase 1 — Adapted project setup:** Organize frontend/backend areas within the existing TanStack Start app, or revise the target if the user chooses the original stack elsewhere. Waiting for the architecture choice.
- [ ] **Phase 2 — Data and authentication:** Decide and implement persistent data/authentication on the approved platform; Cloud setup is a prerequisite.
- [ ] **Phase 3 — Monitor management:** Add and manage owned monitor records and settings.
- [ ] **Phase 4 — Scheduled monitoring:** Select a compatible scheduler, implement safe checks and failure confirmation, and test the worker flow.
- [ ] **Phase 5 — Uptime and incidents:** Calculate uptime and response-time metrics and manage incident transitions.
- [ ] **Phase 6 — Dashboard and analytics:** Build the responsive monitor dashboard and detail views.
- [ ] **Phase 7 — Notifications:** Add configurable down/recovery alerts with duplicate prevention after provider approval.
- [ ] **Phase 8 — Public status pages:** Publish only explicitly public service status and history.
- [ ] **Phase 9 — Security and verification:** Review authorization, SSRF protections, rate limits, retention, logging, and automated tests.
- [ ] **Phase 10 — Containers and CI:** Add only deployment automation compatible with the approved runtime.
- [ ] **Phase 11 — Production launch:** Revisit hosting and costs; do not deploy or create paid AWS resources without explicit approval.

**Open items:** Architecture choice is pending. The user profile-data answer is also needed before authentication schema/code. AWS production deployment and any paid resources still require an explicit cost/resource approval.