# Smart Plant Care Web App

A full-stack web app to help users manage plant care using AI-assisted recommendations (AI features planned).

## Tech Stack

- **Frontend:** React 19 + TypeScript + Vite, React Router
- **Backend:** FastAPI (Python)
- **Storage:** PostgreSQL (SQLAlchemy + Alembic); `plants` table implemented

---

## Quick start

### Database (PostgreSQL)

From the project root, start PostgreSQL with Docker:

```bash
docker compose up -d
```

Default connection (also in `backend/.env.example`):

```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/smart_plant_care
```

Optional: copy `backend/.env.example` to `backend/.env` if you need a custom URL.

### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On first startup the API creates the `plants` table (if missing) and seeds three sample plants when the table is empty.

Optional migrations (from `backend/`):

```bash
alembic upgrade head
```

API base defaults to `http://127.0.0.1:8000` (matches the frontend).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open the URL Vite prints (often `http://localhost:5173`). CORS allows localhost on common Vite ports.

---

## App routes


| Path      | Description                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------ |
| `/`              | **Dashboard** — stats, upcoming watering / harvest / fertilizing, active observation |
| `/plants`        | **My Plants** — card grid, add / edit / delete, report an issue                       |
| `/observations`  | **Observations** — follow-up notes, resolve, or delete an issue                       |


---

## Features (implemented vs planned)

### Plant profile management (in progress)

- Create, read, update, delete plants via REST API
- **Add / edit** modal (`AddPlantModal`) shared by Dashboard and My Plants
- Frontend API client: `frontend/src/api/plants.ts`
- **My Plants** page: gradient placeholders instead of photos (for now); pet-safe badge; care summary; **Report Issue** starts an observation

### Care reminders (watering, harvest, fertilizing)

- Each plant stores `last_watered_at`. Harvest and fertilizing use `last_harvested_at` and `last_fertilized_at` when that schedule is set
- Next due = last completed date + frequency in calendar days. If a harvest or fertilizing date is missing, the schedule starts from `created_at`
- Dashboard lists only **overdue**, **due today**, or **due in 1 day**
- **Log watering / harvest / fertilizing** sets that date to today. Editing a plant does not erase those dates
- **Overdue Water**, **Monitoring** (active observations), and **Critical Alerts** (active + high severity) use live counts

### Observation projects and logs

- **Report Issue** on a plant creates an observation (`title`, `description`, `severity`, `next_check_date`)
- `/observations` lists projects, adds follow-up notes (optional https image URL), and can resolve or delete them
- Dashboard **Active Observation** shows the most urgent active project
- `ai_diagnosis` is stored on the project and left empty until AI is added

### AI-generated plant info (planned)

- Scientific name, lighting, watering / harvest frequency, pet-friendly flag, notes — form is manual today; AI wiring TBD

### Care reminders beyond the dashboard window

- A full calendar of later due dates is still planned. The dashboard only surfaces the next day and anything overdue

---

## API summary


| Method   | Path                           | Description                                                        |
| -------- | ------------------------------ | ------------------------------------------------------------------ |
| `GET`    | `/plants`                      | List plants                                                        |
| `POST`   | `/plants`                      | Create plant (sets `created_at`, `last_watered_at` to server date) |
| `PUT`    | `/plants/{id}`                 | Update plant (preserves `created_at` / `last_watered_at`)          |
| `DELETE` | `/plants/{id}`                 | Delete plant                                                       |
| `POST`   | `/plants/{id}/record-watering`   | Set `last_watered_at` to today                                     |
| `POST`   | `/plants/{id}/record-harvest`    | Set `last_harvested_at` to today                                   |
| `POST`   | `/plants/{id}/record-fertilizing`| Set `last_fertilized_at` to today                                  |
| `GET`    | `/observations`                  | List observation projects, most urgent active ones first, with logs |
| `POST`   | `/observations`                  | Start an observation for a plant                                   |
| `GET`    | `/observations/{id}`             | One project and its logs                                           |
| `PUT`    | `/observations/{id}`             | Update title, description, severity, status, or next check date    |
| `POST`   | `/observations/{id}/logs`        | Add a follow-up note                                               |
| `DELETE` | `/observations/{id}`             | Delete the project and its logs                                    |


---

## Project layout (high level)

```
backend/app/
  main.py              # FastAPI app, CORS, DB init + seed
  database.py            # SQLAlchemy engine, session, get_db
  models/plant.py      # Plant ORM model
  models/observation.py
  seed.py              # Sample plants and observations when DB is empty
  routes/plants.py     # Plant CRUD + care logs
  routes/observations.py
backend/alembic/       # DB migrations
docker-compose.yml     # Local PostgreSQL
frontend/src/
  api/plants.ts              # fetch helpers & types
  components/AddPlantModal.tsx
  pages/DashboardPage.tsx
  pages/MyPlantsPage.tsx
  pages/ObservationsPage.tsx
  lib/wateringSchedule.ts     # due-date math & “upcoming” filter
  App.tsx                     # routes
  App.css
```

---

## Database design

### plants (implemented)

Stores plant profile information.


| Column                  | Description                                                |
| ----------------------- | ---------------------------------------------------------- |
| id                      | Plant ID                                                   |
| nickname                | User-defined plant nickname                                |
| scientific_name         | Scientific name                                            |
| pet_friendly            | Whether the plant is pet-safe                              |
| lighting                | Lighting requirement                                       |
| watering_frequency_days | Days between waterings                                     |
| harvest_frequency_days  | Harvest cadence (optional)                                 |
| fertilizing_frequency_days | Fertilizing cadence (optional)                          |
| notes                   | Additional notes                                           |
| created_at              | Creation date (ISO date)                                   |
| last_watered_at         | Last confirmed watering (ISO date)                         |
| last_harvested_at       | Last confirmed harvest (ISO date, optional)                |
| last_fertilized_at      | Last confirmed fertilizing (ISO date, optional)            |
| updated_at              | Last updated timestamp (DB only; not in API JSON yet)      |


### observation_projects (implemented)

Stores plant health monitoring projects.


| Column          | Description            |
| --------------- | ---------------------- |
| id              | Observation project ID |
| plant_id        | Related plant          |
| title           | Observation title      |
| description     | User description       |
| ai_diagnosis    | AI-generated analysis  |
| severity        | low / medium / high    |
| status          | active / resolved      |
| start_date      | Observation start      |
| next_check_date | Next scheduled check   |
| created_at      | Creation timestamp     |


### observation_logs (implemented)

Stores follow-up observation records.


| Column     | Description                 |
| ---------- | --------------------------- |
| id         | Log ID                      |
| project_id | Related observation project |
| note       | Observation note            |
| image_url  | Optional image              |
| created_at | Creation timestamp          |


---

## Current progress

- React dashboard + My Plants pages with React Router
- FastAPI plant APIs: GET, POST, PUT, DELETE
- `POST /plants/{id}/record-watering` for watering log
- Centralized frontend API module (`api/plants.ts`)
- Add/Edit plant modal component (`AddPlantModal`)
- Watering, harvest, and fertilizing reminders (`last_watered_at`, `last_harvested_at`, `last_fertilized_at`)
- Observation projects and logs, including Report Issue and the observations page
- Dashboard Monitoring and Critical Alerts counts from active observations
- Dashboard typography (Google Fonts) and stat card layout
- Dev-focused CORS for localhost (including alternate Vite ports)
- PostgreSQL + SQLAlchemy, Alembic migrations, Docker Compose for local DB
- AI integration (`ai_diagnosis` is reserved and unused)
- Deployment

---

## Documentation

Beginner guides and learning resources live in [`docs/`](./docs/). Start with [docs/overview.md](./docs/overview.md).

| Guide | Description |
|-------|-------------|
| [overview.md](./docs/overview.md) | Documentation index |
| [frontend-guide.md](./docs/frontend-guide.md) | React, TypeScript, Vite |
| [backend-guide.md](./docs/backend-guide.md) | FastAPI, REST API |
| [database-guide.md](./docs/database-guide.md) | PostgreSQL, SQLAlchemy |
| [learning-path.md](./docs/learning-path.md) | Study plan & interview prep |
| [project-progress-overview.md](./docs/project-progress-overview.md) | Progress & methods |

---

## Future improvements

- Plant image upload / `image_url`
- AI-powered plant info and disease hints
- User authentication
- Calendar view
- Email / push notifications
- Calendar view of care dates beyond the one-day window

