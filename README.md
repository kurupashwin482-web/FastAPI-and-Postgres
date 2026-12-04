# ScholarFlow — Student Management System

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.149+-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.x-D71F00)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/Frontend-GitHub%20Pages-222222?logo=githubpages&logoColor=white)

A full-stack, cloud-ready **Student Management System** built on **FastAPI**, **SQLAlchemy**, **PostgreSQL**, and a modern dark-themed SaaS dashboard using **HTML, CSS, and Vanilla JavaScript**.

---

## Project Overview

ScholarFlow transforms a FastAPI + PostgreSQL CRUD backend into a complete Student Management System featuring:

- Real-time academic KPIs and visualizations computed directly from PostgreSQL records.
- Full student lifecycle management (create, view details, edit, delete with confirmation).
- Multi-field search (`id`, `name`, `email`, `course`), course filtering, column sorting, and pagination.
- Strict Pydantic + client-side validation with structured error feedback.
- Docker Compose support for one-command local development and cloud deployment readiness.

---

## Features

### Dashboard & Analytics
- **Live KPI Cards:** Total students, average marks, highest marks, lowest marks, and distinct course count.
- **Visual Charts:** Grade distribution donut chart (`A`–`F`) and per-course enrollment & average score bars.
- **Recent Activity:** Quick-access cards for the most recently added students.

### Student Directory & CRUD
- **Create & Edit Modals:** Full validation for ID, name, age, email, course, and marks.
- **Student Profile Modal:** Inspect complete student metadata, computed grade badge, and creation timestamp.
- **Delete Confirmation:** Safe deletion dialog preventing accidental record loss.
- **Search, Filter, Sort & Pagination:** Debounced search across ID/name/email/course, dynamic course filter, ascending/descending sorting (`id`, `name`, `age`, `marks`, `course`, `created_at`), and configurable page sizes (`5`, `10`, `25`, `50`).
- **Configurable API Endpoint:** Switch between local (`http://localhost:8000`) and deployed cloud FastAPI URLs directly in the UI.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+), GitHub Pages |
| **Backend API** | FastAPI, Uvicorn, Pydantic v2 (`pydantic[email]`) |
| **ORM & DB Driver** | SQLAlchemy 2.x, Psycopg 3 (`psycopg[binary]`) |
| **Database** | PostgreSQL 16 (Local Docker / Cloud PostgreSQL) |
| **Containerization** | Docker & Docker Compose |
| **CI/CD** | GitHub Actions (`deploy-pages.yml`) |

---

## Architecture Diagram

```mermaid
flowchart LR
    User["User Browser"] -->|"Static HTTPS (GitHub Pages)"| FE["Frontend (HTML/CSS/JS)"]
    FE -->|"REST JSON over HTTPS (CORS)"| API["FastAPI Backend (Uvicorn)"]
    API -->|"SQLAlchemy + Psycopg3 (SSL)"| DB[("PostgreSQL Database")]
```

---

## Project Folder Structure

```text
Fast_Api_n_Postgres/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml   # GitHub Actions workflow to deploy frontend/ to GitHub Pages
├── frontend/
│   ├── index.html             # Main SaaS dashboard & modal templates
│   ├── styles.css             # Dark-theme responsive design system
│   ├── config.js              # Environment-aware API base URL config
│   └── app.js                 # Fetch API integration, charts, validation, CRUD state
├── tests/
│   └── test_api.py            # End-to-end backend API & PostgreSQL integration tests
├── main.py                    # FastAPI app, SQLAlchemy models, CRUD/stats/health routes
├── playground.py              # Standalone SQLAlchemy table setup utility
├── Dockerfile                 # Production & local container image for FastAPI
├── Docker-Compose.yaml        # Local multi-container FastAPI + PostgreSQL 16 setup
├── render.yaml                # Render deployment blueprint for FastAPI
├── requirements.txt           # Python dependencies
├── .env.example               # Environment variable template
├── .gitignore                 # Excludes .env, caches, venvs, local DB files
└── README.md
```

---

## Prerequisites

- **Python 3.12+** (if running without Docker)
- **Docker & Docker Compose** (recommended for local development)
- **PostgreSQL 16** (provided automatically by Docker Compose, or via cloud PostgreSQL)

---

## Environment Variable Configuration

Create a local `.env` file from `.env.example`:

```bash
cp .env.example .env
```

Variables:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string (`postgresql+psycopg://...` or `postgresql://...`) | `postgresql+psycopg://postgres:postgres@localhost:15432/studentdb` |
| `POSTGRES_USER` | Local Docker PostgreSQL user | `postgres` |
| `POSTGRES_PASSWORD` | Local Docker PostgreSQL password | `postgres` |
| `POSTGRES_DB` | Local Docker PostgreSQL database name | `studentdb` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins allowed by FastAPI | `https://kurupashwin482-web.github.io` |

> **Security Note:** Never commit `.env` or real database credentials to GitHub.

---

## Running Locally with Docker Compose

Start both FastAPI (`:8000`) and PostgreSQL (`:15432`) with persistent storage (`pgdata` volume):

```bash
docker compose -f Docker-Compose.yaml up -d --build
```

Check container status and logs:

```bash
docker compose -f Docker-Compose.yaml ps
docker compose -f Docker-Compose.yaml logs -f api
```

Stop containers (preserving database volume):

```bash
docker compose -f Docker-Compose.yaml down
```

Serve the frontend locally (from the `frontend/` directory):

```bash
python -m http.server 5500 --directory frontend
```

Then open `http://localhost:5500` in your browser.

---

## Running FastAPI Directly (Without Docker)

1. Ensure PostgreSQL is running and `.env` has a valid `DATABASE_URL`.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the Uvicorn server:
   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```
4. Open Swagger interactive API docs at `http://localhost:8000/docs`.

---

## API Endpoint Documentation

| Method | Endpoint | Description | Query / Body Parameters |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | API service status & links | — |
| `GET` | `/health` | Database connectivity health check | — |
| `GET` | `/students/stats` | Aggregate KPIs, course breakdown, grade counts, recent students | — |
| `GET` | `/students` | List students with search, filter, sort, pagination | `search`, `course`, `sort_by` (`id`, `name`, `age`, `marks`, `course`, `created_at`), `sort_order` (`asc`, `desc`), `page`, `limit` |
| `GET` | `/students/{student_id}` | Get a single student by ID | Path: `student_id` |
| `POST` | `/students` | Create a new student record | JSON: `id`, `name`, `age`, `email`, `course`, `marks` |
| `PUT` | `/UpdateStudent/{student_id}` | Update an existing student record | Path: `student_id`, JSON: any subset of `name`, `age`, `email`, `course`, `marks` |
| `DELETE` | `/students/{student_id}` | Delete a student record | Path: `student_id` |

### Computed Grade Scale
The backend automatically computes `grade` in `StudentResponse`:
- **A:** `marks >= 90`
- **B:** `80 <= marks < 90`
- **C:** `70 <= marks < 80`
- **D:** `60 <= marks < 70`
- **F:** `marks < 60`

---

## Running Automated Backend Tests

With the FastAPI server running on `http://localhost:8000`:

```bash
python tests/test_api.py
```

---

## Deployment Architecture

- **Frontend:** Deployed from `frontend/` to **GitHub Pages** via `.github/workflows/deploy-pages.yml` (`https://kurupashwin482-web.github.io/FastAPI-and-Postgres/`).
- **Backend:** FastAPI containerized via `Dockerfile` (binding dynamically to `$PORT`) or `render.yaml`.
- **Database:** Managed persistent cloud PostgreSQL configured via `DATABASE_URL`.

---

## Troubleshooting

- **CORS errors in browser:** Add your frontend origin to `ALLOWED_ORIGINS` on the backend service and restart it.
- **Database connection refused locally:** Confirm Docker Desktop is running and `docker compose -f Docker-Compose.yaml ps` shows `db` as `healthy`.
- **Slow first request on free cloud tier:** Free web services may spin down after inactivity; the first request can take 30–60 seconds to wake the container.
- **Duplicate ID or Email error (400):** Student `id` and `email` are unique constraints in PostgreSQL; use distinct values when adding records.
