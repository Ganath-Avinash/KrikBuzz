# Krikbuzz Live

Real-time cricket match centre (work in progress). See [PLAN.md](PLAN.md) for the build plan.

## Quick start (server)
```bash
docker compose up -d          # Postgres on :5432 (or use your own)
cd server && npm install
cp ../.env.example .env       # then edit secrets
npm run dev                   # API on :8080
npm test                      # needs a krikbuzz_test database
```
Full README (test logins, feature status, AI usage log) is completed in the final phase.
