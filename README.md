# Smart LMS — Enterprise Skill Recommendation & Governance Platform

Learners enter their current skills and target role (including custom roles resolved via keyword/alias matching), receive skill-gap analysis and a prerequisite-ordered learning roadmap, enroll and complete courses, and download a PDF progress report. Trainers author courses for their qualified skills and assign approved courses to learners, while admins govern users, course approval/visibility, and audit logs. A dedicated Streamlit dashboard provides trainer/admin analytics.

## Architecture

| Service | Stack / Image | Host -> Container Port |
| --- | --- | --- |
| `db` | `postgres:16-alpine` | `5433 -> 5432` |
| `backend` | Flask 3 + SQLAlchemy 2 + ReportLab | `5000 -> 5000` |
| `frontend` | React 18 + TypeScript + Vite + Nginx | `3000 -> 80` |
| `analytics` | Streamlit + SQLAlchemy + pandas | `8501 -> 8501` |

## Quick Start

```bash
docker compose build
docker compose up -d
```

- Frontend: http://localhost:3000
- API health: http://localhost:5000/api/health
- Analytics: http://localhost:8501 (Trainer/Admin login required)
- Stop: `docker compose down` (add `-v` to wipe the Postgres volume)

Postgres binds host port `5433` to avoid colliding with a local PostgreSQL instance on `5432`; containers connect internally via `db:5432`. A fresh volume automatically seeds the catalog (61 roles, 105 skills, 126 courses) and demo accounts.

### Run everything from Docker Hub with one image

```bash
docker pull pmvin0/smartlms:latest
docker run -d --name smartlms-all -p 3000:80 -p 5000:5000 -p 8501:8501 pmvin0/smartlms:latest
```

Open Frontend (`http://localhost:3000`), API (`http://localhost:5000/api/health`), and Analytics (`http://localhost:8501`). Stop with `docker rm -f smartlms-all`.

## Seeded Accounts

| Email | Password | Role | Notes |
| --- | --- | --- | --- |
| `admin@smartlms.local` | `Admin@123` | `admin` | Full governance & audit access |
| `trainer@smartlms.local` | `Trainer@123` | `trainer` | Qualifications: Python, SQL, Statistics, Power BI (Advanced) |
| `alex@example.com` | `Learner@123` | `learner` | Data Analyst; Python + SQL Intermediate, Statistics completed (85) |

## Role Capabilities

| Capability | Learner | Trainer | Admin |
| --- | :---: | :---: | :---: |
| Profile & skills | Yes | - | - |
| Gaps, roadmap & recommendations | Yes | - | - |
| Enroll & complete assessments | Yes | - | - |
| Download PDF report | Own | Any learner | API |
| View trainer qualifications | - | Own | Manage |
| Author/edit courses (pending/rejected) | - | Qualified skills | - |
| Assign approved courses | - | Qualified skills | - |
| Approve / reject courses | - | - | Yes |
| Toggle approved course visibility | - | - | Yes |
| Manage trainers & learners | - | - | Yes |
| Audit logs | - | - | Yes |
| Streamlit analytics dashboard | Blocked | Yes | Yes |

### Trainer Self-Registration
Trainers may self-register with specialization, total experience years, and 1–10 requested skills. Requested skills are stored as pending qualifications and must be approved by an Admin before the trainer can author or assign courses for that skill. Rejected qualifications display the Admin's review note in the trainer workspace.

## Key API Endpoints

- **Auth**: `POST /api/auth/register` (learner only), `POST /api/auth/login`, `GET /api/auth/me`
- **Catalog**: `GET /api/roles`, `GET /api/roles/<id>`, `GET /api/skills`, `POST /api/roles/resolve`
- **Learner**: `GET /api/learners/<id>`, `PUT /api/learners/<id>/skills`, `PUT /api/learners/<id>/target-role`, `GET /api/learners/<id>/gaps`, `GET /api/learners/<id>/recommendations`, `GET /api/learners/<id>/roadmap`, `GET /api/learners/<id>/report`, `GET /api/learners/<id>/report/pdf`, `POST /api/learners/<id>/enrollments`, `PUT /api/learners/<id>/enrollments/<course_id>`
- **Trainer**: `GET /api/trainer/profile`, `GET /api/trainer/qualifications`, `GET/POST /api/trainer/courses`, `PUT /api/trainer/courses/<id>`, `GET /api/trainer/assignable-courses`, `GET /api/trainer/learners`, `POST /api/trainer/assignments`
- **Admin**: `GET /api/admin/overview`, `GET/POST/PUT /api/admin/trainers`, `PUT /api/admin/trainers/<user_id>/qualifications/<skill_id>` (body `{decision:'approve'|'reject', note?}`), `GET/POST/PUT /api/admin/learners`, `GET /api/admin/courses`, `PUT /api/admin/courses/<id>/approval`, `PUT /api/admin/courses/<id>/visibility`, `GET /api/admin/audit`

## Governance Rules

- Trainers can create or edit courses only for their qualified skills and at a level rank <= qualification proficiency; editing a rejected course resets it to `pending` and clears `review_note`; approved courses cannot be edited.
- Course approval workflow enforces strict transitions: approve from `pending`/`rejected`, reject from `pending`, and toggle visibility only when `approved`.
- Hidden courses block new learner enrollments and new trainer assignments while preserving existing enrollments and verified skills.
- Deactivating a user blocks login and immediately invalidates existing JWTs via per-request DB role/active verification.
- Governance mutations (course authoring/approval/visibility, assignments, trainer/learner administration) are recorded in the audit log.

### AI Coach LLM (optional)

By default, the AI Career Coach runs offline using the built-in Smart LMS RAG knowledge base (no API keys required). To enable an optional external LLM, pass environment variables to Compose:

```bash
LLM_PROVIDER=openai  LLM_API_KEY=sk-...  LLM_MODEL=gpt-4o-mini
LLM_PROVIDER=gemini  GEMINI_API_KEY=...  LLM_MODEL=gemini-2.0-flash
LLM_PROVIDER=ollama  OLLAMA_BASE_URL=http://host.docker.internal:11434 LLM_MODEL=llama3.1
```

Supported languages: English, हिंदी (Hindi), தமிழ் (Tamil), తెలుగు (Telugu), Español (Spanish), and Français (French). If no key is set or the provider call fails, responses silently fall back to the local knowledge base.

## Git Tags & Release Notes

- `v1-prototype`: initial prototype (core gap analysis, recommendations, progress, Streamlit analytics, Docker Compose)
- `v2-enterprise`: enterprise release (JWT auth/RBAC, learning roadmap, PDF reports, trainer/admin workspaces, governance & audit, authenticated analytics)

Note: This prototype intentionally omits automated test suites and CI workflows to stay minimal. Potential next steps include automated backend/frontend tests, CI/CD pipelines, a dedicated quiz/assessment engine, and a resume/job-description skill extractor.
