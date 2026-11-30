# Azure deployment

Repository: https://github.com/ankukumarsingh82-boop/kisan-voice (private).

Application: https://kisan-voice-anku82.azurewebsites.net

## Resources

- Subscription: `acec7d31-3275-47c0-97de-18829a16705b`.
- Resource group: `rg-kisan-voice`, Central India.
- Linux web app: `kisan-voice-anku82`, Node.js 22 LTS.
- Reuses the existing B1 plan `asp-cbse-complete-lab` in `rg-cbse-complete-lab`. No new compute plan or changes to existing applications are required. The applications share that plan's capacity.
- Deployment identity: `id-kisan-voice-github`, with Website Contributor scoped only to the Kisan Voice web app.
- GitHub federation trusts only this repository's `main` branch, using the immutable subject `repo:ankukumarsingh82-boop@249659337/kisan-voice@1477883813:ref:refs/heads/main`. OIDC uses short-lived tokens; no Azure client secret or publish password is stored.

## Continuous deployment

Every push to `main` runs `.github/workflows/azure.yml`. It installs dependencies on Linux with Node 22, runs unit/API/provider checks, type checking, the optimized build and desktop/mobile browser checks, then packages Next.js standalone output, static assets, synthetic image fixtures and database migrations. Native SQLite is built for the same Linux/Node runtime used by Azure; a Mac build is never uploaded.

The deployment job downloads the tested artifact, signs into Azure with OIDC and deploys it to App Service. A health check must return `{"status":"ok","mode":"demo"}` before the workflow succeeds. Concurrency is serialized so deployments do not overwrite one another in flight. Build artifacts are retained for seven days.

GitHub repository secrets contain only Azure client, tenant and subscription IDs. Repository variables identify the web app and URL. Actual provider API keys, if enabled later, belong in Azure App Service settings only.

To deploy another change:

```sh
git add <changed-files>
git commit -m "Describe the change"
git push origin main
gh run list --repo ankukumarsingh82-boop/kisan-voice
```

## Runtime and storage

- `APP_MODE=demo`; voice, interpretation and document extraction default to fixtures.
- `APP_ORIGIN=https://kisan-voice-anku82.azurewebsites.net` preserves same-origin validation behind Azure's HTTPS proxy and issues Secure session cookies.
- `DATABASE_URL=/home/kisan-voice/kisan.db` keeps the synthetic database outside the read-only deployed package. `/home` is App Service persistent storage.
- `SQLITE_JOURNAL_MODE=DELETE` avoids WAL shared-memory assumptions on the persistent share. This prototype is for one app process/instance; migrate to a managed database before scaling it across instances.
- `DEMO_OPERATOR_ENABLED=false` blocks fixture/fault/reset operator endpoints on the hosted demo, regardless of proxy host headers. Normal sample answers and farmer journeys remain available. Developer controls still work locally.
- Startup: `node server.js`, `HOSTNAME=0.0.0.0`, `PORT=8080`.
- HTTPS only, TLS 1.2 minimum, FTP and basic deployment credentials disabled. Health endpoint: `/api/health`.

Local sessions, uploads, environment files and screenshots are excluded from Git and deployment packages. All application actions remain simulated. Hosting the app does not add official integrations or validate current scheme rules.

## Operations

View deployments in the repository's Actions tab and runtime configuration in the Azure web app. To roll back, revert the source commit on `main` and let the workflow deploy the prior source. The database is preserved across code redeployments; normal case retention and deletion still apply.

To remove this deployment later, remove only the `rg-kisan-voice` resource group and this repository's deployment configuration. Do not delete or modify the shared `asp-cbse-complete-lab` plan or its resource group as part of Kisan Voice cleanup.

The repository also retains the original numbered product specifications. Use `docs/RUNBOOK.md` for local setup, optional provider configuration and the judge script; hosted deployment does not make fixture speech or OCR real.

## Verified deployment

Verified on 30 November 2026 at 19:05 IST:

- [GitHub Actions deployment](https://github.com/ankukumarsingh82-boop/kisan-voice/actions/runs/46427642429): successful build and Azure deployment for commit `00bdc33ba040d4853fe2bc215e425304a4507b83`.
- Linux CI: all 73 backend/API/provider tests, 26 desktop/mobile browser tests, type checking and production build passed.
- Public HTTPS health endpoint returned `status: ok` and `mode: demo`.
- Remote Anita journey reached `simulated_submitted` with one receipt; a repeated submission returned the same result.
- Remote Ram journey reached `visit_booked` while preserving the unresolved document discrepancy.
- Secure session cookies were verified over HTTPS. Hosted operator endpoints returned 403.
- Temporary remote smoke-test sessions were cleared after verification.
- The deployed landing page was visually checked in the in-app browser.

The initial identity setup was updated for GitHub's immutable OIDC subject format, and the app passed startup after the first deployment package was mounted. No application code bypass or basic-auth fallback was used.
