# DawaKhoj docs

Public documentation for the DawaKhoj prototype, built for the India Runs on Voice hackathon (Scaler × Wispr Flow), theme: Livelihoods and small business.

| Folder / file | What it holds |
|---|---|
| `round1/01-idea.md` | Round 1 idea: who has the problem and why voice |
| `round1/02-prompt.md` | Round 1 prompt for an AI app builder; this repo was built from it |
| `round1/03-impact.md` | Round 1 impact: who benefits and how we would measure it |

The Round 2 pitch deck will be added here as a PDF.

How the repo is organised:

- **App code (public):** everything at the repo root (`src/`, `server/`, `public/` for static web assets, `Dockerfile`, `docker-compose.yml`). Start it with `docker compose up`.
- **Docs (public):** this `docs/` folder.
- **Private (never committed):** real keys in `.env` (only `.env.example` is committed), the local database in `data/`, and the team's internal planning notes, which live outside the repo.
