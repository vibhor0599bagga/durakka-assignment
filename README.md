# Darukaa.Earth: Full-Stack Geospatial Analytics Platform

An interactive full-stack web application designed for a Hackathon challenge to serve as a dashboard for managing and visualizing carbon and biodiversity projects using geospatial data (polygons).

## 🌍 Live Demo & Links

- **GitHub Repository**: [Your GitHub Repo URL Here]
- **Live Demo URL**: [Your Valid Public Vercel/Render URL Here]

## 🏗️ High-Level Architecture

- **Frontend**: React (TypeScript) powered by Vite. Uses **MapLibre GL JS** (a free fork of Mapbox GL) and `@mapbox/mapbox-gl-draw` for interactive satellite mapping and drawing polygons. **Chart.js** runs the analytics dashboard. Styled with **Tailwind CSS**.
- **Backend**: Python 3 backend initialized with **FastAPI**. It handles real-time async REST requests.
- **Database**: PostgreSQL outfitted with the **PostGIS** extension to allow spatial models for geometric operations. Connections managed via `GeoAlchemy2` and `SQLAlchemy`.
- **Infrastructure**: CI/CD managed by **GitHub Actions**. Code quality enforced using **Husky** and `lint-staged`.

## 🗄️ Database Schema Breakdown

The PostgreSQL database uses the PostGIS extension and comprises two primary tables representing the core business logic of the dashboard:

1. `projects`:
   - `id` (Integer, Primary Key)
   - `name` (String, Indexed)
   - `description` (String)
   - `created_at` (DateTime)
2. `sites`:
   - `id` (Integer, Primary Key)
   - `name` (String, Indexed)
   - `project_id` (Integer, Foreign Key referencing `projects.id`)
   - `geometry` (Geometry `POLYGON` mapping natively to GeoAlchemy2)

_(Authentication was removed from the schema per iteration request to provide an open administrator dashboard, but the initial commit history showcases scalable JWT-based models)._

## ⚙️ How to Setup & Run Locally

### Prerequisites

- Node.js (v18+)
- Python 3.10+
- PostgreSQL with PostGIS extension installed

### 1. Database Setup

Ensure PostgreSQL/PostGIS is running locally. Update the `DATABASE_URL` in `backend/app/core/database.py` (or a `.env` file) to match your local credentials:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/darukaa_earth
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
# Activate virtual environment
# Windows: .\venv\Scripts\Activate.ps1
# Mac/Linux: source venv/bin/activate
pip install fastapi uvicorn sqlalchemy geoalchemy2 alembic psycopg2-binary
uvicorn main:app --reload --port 8000
```

API runs at [https://durakka-assignment.onrender.com/docs](https://durakka-assignment.onrender.com/docs).

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Dashboard runs at [https://durakka-assignment.onrender.com/](https://durakka-assignment.onrender.com/).

## 🚀 CI/CD Pipeline Configuration

Our CI/CD Pipeline and Developer Experience guarantees a smooth testing and staging flow enforcing strict code standards:

1. **Pre-commit Hooks (Code Quality)**:
   We utilized **Husky** with `lint-staged` and Prettier defined in the root `package.json`. Before any commit is successfully captured by Git, Husky interrupts and forces the frontend to compile, formatting any modified `.ts` or `.tsx` file according to standard rules.
2. **Automated Testing & Build (GitHub Actions)**:
   Every push or pull request to the main branch triggers `.github/workflows/main.yml`. It spins up an isolated Ubuntu container that:
   - Sets up Node.js, installs dependencies, and runs `npm run build` to verify frontend compilation.
   - Installs Python 3.11 and runs basic flake8 syntactic tests across the backend application server.
3. **Automated Deployment**:
   If the pipeline completes successfully on the `main` branch, a final `deploy` step executes. In production, this targets platforms like **Vercel** for the static frontend and **Render** for the FastAPI backend Docker instance.
