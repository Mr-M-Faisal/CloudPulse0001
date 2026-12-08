# CloudPulse release checklist

## Decisions and access

- Confirm the hosting target, AWS region, spending approval, and production hostname. The launch proposal uses one Elastic Beanstalk environment for the app and the worker.
- Confirm the Atlas project and production database. Create a database-scoped application user, then allow only the deployment's outbound address once it is assigned. Use a separate production database and agree on any data migration before moving data.
- Choose whether email is part of launch. For launch with alerts, confirm the SMTP provider, verified sender, and approved test inbox.
- Confirm the GitHub repository and the release branch. A hosted Linux CI run must pass both the app checks and the container smoke test.

## Preflight

Use Node 24 and the pinned Bun version from CI. An optional, Git-ignored `backend/config/.env.production.local` can supply the production-shaped settings. The release command also accepts settings from its process environment. Keep the database URI, auth secret, and SMTP password in the approved secret store and out of the repository and deployment bundle.

```powershell
bun install --cwd frontend --frozen-lockfile
bun install --cwd backend --frozen-lockfile
bun run --cwd frontend build
bun run --cwd frontend lint
bun run --cwd frontend test
bun run --cwd backend release:check
bun run --cwd backend release:check --connect
```

Use `bun run --cwd backend release:check --connect --require-email` if email is a launch requirement. The command checks the HTTPS origin, signing secret length, MongoDB TLS configuration, proxy subnets, and SMTP settings. The connection mode pings MongoDB and verifies the configured SMTP transport. SMTP verification checks TLS and authentication. Confirm sender acceptance and inbox delivery by exercising an outage and recovery with an approved test recipient.

## Web and worker configuration

Build one application image on Linux. Deploy that immutable image to both services. Run the web default command for the TanStack Start app and `node backend/monitoring/monitor-worker.js` for the worker. Keep the worker off the public network listener and point both services at the same MongoDB database.

For a single Application Load Balancer directly in front of the app, restrict the target's ingress to the load balancer security group. Keep the load balancer in X-Forwarded-For append mode with client port preservation disabled. Set `CLOUDPULSE_TRUSTED_PROXY_CIDRS` to the specific peer subnet CIDRs that the Node process observes. Verify the actual peer and per-client limits from the deployed topology because some container or proxy configurations change the visible peer. The default is to use only the direct connection address. [AWS load balancer header behavior](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/x-forwarded-headers.html)

Use a scoped release role with GitHub OIDC and restrict it to the approved repository and protected production environment. Keep the app's runtime role separate from the release role. For Elastic Beanstalk, the production Compose configuration must read the environment supplied by Beanstalk and expose the web service to its load balancer. The developer Compose file binds to loopback for local use. [GitHub OIDC for AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

## Launch verification after approval

- Verify the public HTTPS certificate, HTTP redirect, liveness, and MongoDB readiness.
- Sign in, confirm the session cookie is secure, and verify that two clients receive separate authentication limits through the load balancer.
- Create an approved test monitor and confirm the worker writes scheduled checks and updates the dashboard. Verify the related public status page when published.
- Verify web and worker logs in CloudWatch. Confirm verification, outage, and recovery emails in the approved test inbox if enabled.
- Record the image digest and keep the previous release available for rollback. Repeat the readiness and worker checks after any rollback.
