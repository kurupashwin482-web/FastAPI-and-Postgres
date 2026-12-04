# ScholarFlow — Student Management System

ScholarFlow is a full-stack student management application with a FastAPI REST API, PostgreSQL persistence, and a responsive HTML/CSS/Vanilla JavaScript dashboard.

## Live deployment

- Frontend: [GitHub Pages](https://kurupashwin482-web.github.io/FastAPI-and-Postgres/)
- Backend: [Render API](https://student-management-api-c0lg.onrender.com)
- Interactive API docs: [Swagger UI](https://student-management-api-c0lg.onrender.com/docs)
- Alternative API docs: [ReDoc](https://student-management-api-c0lg.onrender.com/redoc)
- Repository: [kurupashwin482-web/FastAPI-and-Postgres](https://github.com/kurupashwin482-web/FastAPI-and-Postgres)

Production architecture:

    User browser → GitHub Pages frontend → Render FastAPI service → Neon PostgreSQL

The Render service runs in Singapore and uses Neon as persistent cloud storage. A local computer or local PostgreSQL server is not required for production use.

## Features

- Create, view, update, and delete student records.
- PostgreSQL-backed KPI cards for total students, average, highest and lowest marks, and course count.
- Grade distribution and course performance charts.
- Multi-field search across ID, name, email, and course.
- Case-insensitive course filtering.
- Sorting by ID, name, age, marks, course, or creation time.
- Server-side pagination.
- Pydantic validation and clear duplicate ID/email errors.
- Health and database connectivity endpoint.
- CORS configuration for GitHub Pages and local development.
- Docker Compose support for local development.
- GitHub Actions deployment of frontend/ to GitHub Pages.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript (ES6+), GitHub Pages |
| API | FastAPI, Uvicorn, Pydantic v2 |
| ORM and driver | SQLAlchemy 2.x, Psycopg 3 |
| Database | PostgreSQL 16 locally, Neon PostgreSQL in production |
| Local runtime | Docker and Docker Compose |
| Deployment | Render, Neon, GitHub Actions |

## Project structure

    Fast_Api_n_Postgres/
    ├── .github/workflows/deploy-pages.yml  # GitHub Pages workflow
    ├── frontend/
    │   ├── index.html                      # Dashboard markup and modals
    │   ├── styles.css                      # Responsive dark dashboard styles
    │   ├── config.js                       # Local/production API selection
    │   └── app.js                          # Fetch calls, CRUD, filters, charts
    ├── tests/test_api.py                   # End-to-end API integration suite
    ├── main.py                             # FastAPI app, models, routes, stats
    ├── playground.py                       # Standalone SQLAlchemy utility
    ├── Dockerfile                           # FastAPI image definition
    ├── Docker-Compose.yaml                  # Local API and PostgreSQL stack
    ├── render.yaml                          # Render Blueprint configuration
    ├── requirements.txt                     # Python dependencies
    ├── .env.example                         # Safe environment template
    ├── .gitignore                           # Local and secret-file exclusions
    └── README.md

## Environment variables

Copy .env.example to .env for local development. .env is ignored by Git and must never be committed.

| Variable | Purpose | Local example |
| --- | --- | --- |
| DATABASE_URL | PostgreSQL SQLAlchemy URL | postgresql+psycopg://postgres:postgres@localhost:15432/studentdb |
| POSTGRES_USER | Docker PostgreSQL user | postgres |
| POSTGRES_PASSWORD | Docker PostgreSQL password | postgres |
| POSTGRES_DB | Docker PostgreSQL database | studentdb |
| ALLOWED_ORIGINS | Comma-separated browser origins | https://kurupashwin482-web.github.io |

For Render, set DATABASE_URL to the pooled Neon connection string in the Render dashboard and set ALLOWED_ORIGINS to https://kurupashwin482-web.github.io. Do not place the Neon password or connection string in source code, JavaScript, README files, logs, or GitHub Actions.

The application normalizes postgresql:// and postgres:// URLs to postgresql+psycopg:// and disables server-side prepared statements so Neon pooled connections work with Psycopg 3. Tables are created safely at startup; the existing created_at column is added only when missing.

## Local setup with Docker Compose

Requirements: Docker Desktop.

    Copy-Item .env.example .env
    docker compose -f Docker-Compose.yaml up -d --build
    python -m http.server 5500 --directory frontend

Open http://localhost:5500. The local API is available at http://localhost:8000 and local Swagger is at http://localhost:8000/docs.

Useful commands:

    docker compose -f Docker-Compose.yaml ps
    docker compose -f Docker-Compose.yaml logs -f api
    docker compose -f Docker-Compose.yaml down

The Compose file uses a named pgdata volume, so stopping containers does not remove local database data.

## Local setup without Docker

1. Install Python 3.12+ and PostgreSQL.
2. Create .env with a valid DATABASE_URL.
3. Install dependencies with pip install -r requirements.txt.
4. Start the API with uvicorn main:app --reload --host 0.0.0.0 --port 8000.
5. Serve the frontend with python -m http.server 5500 --directory frontend.

## API documentation

Base URL: https://student-management-api-c0lg.onrender.com

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | / | Service status and documentation links |
| GET | /health | Verifies API and PostgreSQL connectivity |
| GET | /docs | Swagger UI |
| GET | /redoc | ReDoc |
| GET | /students | List students with search, filtering, sorting, and pagination |
| GET | /students/stats | KPI, course, grade, and recent-student aggregates |
| GET | /students/{student_id} | Retrieve one student |
| POST | /students | Create a student |
| PUT | /UpdateStudent/{student_id} | Update any editable student fields |
| DELETE | /students/{student_id} | Delete a student |

GET /students accepts search, course, sort_by, sort_order, page, and limit. Valid sort fields are id, name, age, marks, course, and created_at; valid sort orders are asc and desc.

Student creation accepts id, name, age, email, course, and marks. Names are normalized to title case. Grades are computed from marks: A (90+), B (80–89.99), C (70–79.99), D (60–69.99), and F (below 60).

Example request:

    curl -X POST https://student-management-api-c0lg.onrender.com/students \
      -H "Content-Type: application/json" \
      -d '{"id":"S001","name":"Alex Kumar","age":20,"email":"alex@example.com","course":"Computer Science","marks":88.5}'

## Automated tests

The integration suite exercises the live or local API, including CORS, health, CRUD persistence, duplicate constraints, invalid input, search, filtering, sorting, pagination, update behavior, statistics, and cleanup.

Run locally:

    python tests/test_api.py

Run against the deployed API in PowerShell:

    $env:API_BASE_URL = "https://student-management-api-c0lg.onrender.com"
    python tests/test_api.py

The suite uses unique temporary records and deletes them in a finally block. It does not require or print database credentials.

## Deployment

### Backend on Render

The root render.yaml defines the student-management-api web service:

- Runtime: Python
- Region: Singapore
- Plan: Free
- Build: pip install -r requirements.txt
- Start: uvicorn main:app --host 0.0.0.0 --port $PORT
- Health check: /health
- Required environment variables: DATABASE_URL and ALLOWED_ORIGINS

Render connects to the existing GitHub repository and redeploys from main. Production PostgreSQL data is stored in Neon, not in Render ephemeral filesystem.

### Frontend on GitHub Pages

.github/workflows/deploy-pages.yml publishes frontend/. frontend/config.js uses the Render URL on GitHub Pages and http://localhost:8000 when the frontend is served locally. No database credentials are included in the frontend.

### Free-tier limitation

Render free web services may spin down after inactivity. The first request after an idle period can be slower while the service wakes. Neon remains the persistent database; this limitation does not make the user's computer part of the production architecture.

## Troubleshooting

- CORS errors: confirm Render ALLOWED_ORIGINS is exactly https://kurupashwin482-web.github.io, then redeploy.
- Database health failure: confirm the pooled Neon URL is set only in Render and that the Neon project is active.
- Slow first request: allow the free Render instance time to wake.
- Duplicate ID or email: both fields are unique; use a different value.
- Local database connection failure: confirm Docker Desktop is running and docker compose -f Docker-Compose.yaml ps shows the database as healthy.
- Frontend still using an old API: clear the site's local storage or use the API settings dialog, then reload GitHub Pages.

## Security notes

Never commit .env, .env.*, Neon URLs, passwords, private keys, or other credentials. The repository ignore rules exclude environment files, deployment credential directories, private key files, Python caches, coverage output, and local virtual environments.
