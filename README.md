# AttritionIQ

**Employee Attrition Prediction & Retention Simulation Platform**

---

## 1. Project Overview

**AttritionIQ** is a full-stack workforce analytics application designed to help HR and People Analytics teams analyze attrition patterns, surface employees with elevated predicted flight-risk scores, inspect model-derived risk associations, and simulate hypothetical retention interventions.

> **Important Demonstration Notice:** All employee records in `backend/data/hr_attrition.csv` are 100% synthetic demonstration data generated programmatically. Predicted probabilities and simulated intervention scenarios reflect statistical patterns in synthetic data—not actual employees, validated causal evidence, or automated HR decision-making.

---

## 2. Main Features

- **Demo Sign-In Experience**: Clean entry Sign-In gate (`SignInPage.jsx`) supporting any non-empty name/email + password or one-click Demo Sign In, persisted in `localStorage` with sidebar user info and Sign Out.
- **Overview Dashboard**: Live KPI summary (Overall Attrition Rate, Total Employees, High-Risk Employees, Model ROC-AUC), department-level attrition analytics bar chart, Low/Medium/High risk distribution chart, and holdout model evaluation metrics.
- **Early Warning Roster**: Risk-ranked, paginated employee table with department filtering, risk category filtering (`Low < 30%`, `Medium 30%–59%`, `High >= 60%`), employee ID/role search, and an interactive detail drawer displaying top model-derived risk drivers via single-feature perturbation.
- **Retention Simulator**: Real-time scenario modeling engine allowing HR teams to adjust salary increase %, overtime reduction, promotion simulation, and additional remote days, re-scoring modified inputs through the trained Scikit-learn pipeline via `POST /simulate`.
- **Data Upload & Document Manager**: Drag-and-drop uploader for Excel (`.xlsx`, `.xls`), CSV (`.csv`), Word (`.docx`, `.doc`), PDF (`.pdf`), and general files (`POST /upload`), tabular row/column previews, uploaded files history (`GET /uploads`, `DELETE /uploads/{filename}`), and one-click switching between uploaded HR datasets and the default Sample HR Dataset.

---

## 3. Technology Stack

- **Backend**: Python, FastAPI, Pydantic, Pandas, NumPy, Scikit-learn, Joblib, Uvicorn
- **Frontend**: React, Vite, JavaScript, Tailwind CSS, Lucide React, Recharts, Fetch API
- **Testing & Deployment**: Pytest, `httpx2` (`TestClient`), Docker, Procfile (Render / Railway), Vercel (`vercel.json`)

---

## 4. Architecture

1. **Offline Training Pipeline (`backend/train_model.py`)**: Generates 1,200 synthetic HR records, excludes `employee_id` and `gender` (auditing-only) from model inputs, trains and benchmarks both `LogisticRegression` and `RandomForestClassifier` inside `ColumnTransformer` pipelines (`StandardScaler` + `OneHotEncoder`), selects the best-performing model on holdout ROC-AUC/F1, and serializes it to `backend/model/attrition_model.joblib`.
2. **Modular FastAPI Backend (`backend/`)**: Loads the serialized pipeline at startup (failing explicitly with instructions if missing) and exposes prediction, perturbation explainability, workforce analytics, and simulation services.
3. **React SPA Frontend (`frontend/`)**: Reads `VITE_API_URL`, communicates exclusively with the FastAPI backend through a centralized API service layer (`frontend/src/services/api.js`), and renders clear loading, empty, and backend-unreachable error states without fabricating data.

---

## 5. Project Directory Structure

```text
attrition-iq/
├── backend/
│   ├── data/
│   │   └── hr_attrition.csv
│   ├── model/
│   │   ├── attrition_model.joblib
│   │   └── model_metadata.json
│   ├── schemas/
│   │   ├── employee.py
│   │   └── upload.py
│   ├── services/
│   │   ├── analytics.py
│   │   ├── prediction.py
│   │   ├── simulation.py
│   │   └── upload.py
│   ├── tests/
│   │   ├── test_api.py
│   │   ├── test_prediction.py
│   │   └── test_uploads.py
│   ├── uploads/
│   │   └── .gitkeep
│   ├── .env.example
│   ├── Dockerfile
│   ├── main.py
│   ├── Procfile
│   ├── requirements.txt
│   └── train_model.py
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── DepartmentChart.jsx
│   │   │   ├── EmployeeDetailDrawer.jsx
│   │   │   ├── KpiCard.jsx
│   │   │   ├── RiskBadge.jsx
│   │   │   └── RiskDistributionChart.jsx
│   │   ├── hooks/
│   │   │   └── useDashboardData.js
│   │   ├── layouts/
│   │   │   └── DashboardLayout.jsx
│   │   ├── pages/
│   │   │   ├── DataUploadPage.jsx
│   │   │   ├── EarlyWarningPage.jsx
│   │   │   ├── OverviewPage.jsx
│   │   │   ├── SignInPage.jsx
│   │   │   └── SimulatorPage.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── utils/
│   │   │   └── formatters.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

---

## 6. Prerequisites

- **macOS** (or Linux/Windows)
- **Python 3.11+** (`python3 --version`)
- **Node.js 18+** and **npm 9+** (`node --version && npm --version`)

---

## 7. Backend Setup

```bash
cd backend
```

Copy the environment template if customizing CORS origins:

```bash
cp .env.example .env
```

---

## 8. Virtual Environment Creation

```bash
python3 -m venv .venv
source .venv/bin/activate
```

---

## 9. Dependency Installation

```bash
pip install -r requirements.txt
```

---

## 10. Dataset Generation & 11. Model Training

`train_model.py` generates `backend/data/hr_attrition.csv` (1,200 reproducible synthetic employee rows), evaluates both `LogisticRegression` and `RandomForestClassifier`, and saves the winning pipeline to `backend/model/attrition_model.joblib` along with metrics in `backend/model/model_metadata.json`:

```bash
python train_model.py
```

Run backend unit and API integration tests:

```bash
pytest -v
```

---

## 12. Starting the FastAPI Server

```bash
uvicorn main:app --reload --port 8000
```

---

## 13. Accessing Swagger Documentation

Once the backend server is running, open interactive API docs in your browser:

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`

---

## 14. Frontend Installation

Open a second terminal window:

```bash
cd frontend
npm install
```

---

## 15. Frontend Environment Configuration

```bash
cp .env.example .env
```

Confirm `frontend/.env` contains:

```env
VITE_API_URL=http://localhost:8000
```

---

## 16. Starting the React Application

```bash
npm run dev
```

Open the local URL displayed by Vite (typically `http://localhost:5173`).

To create a production build locally:

```bash
npm run build
```

---

## 17. API Endpoint Documentation

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns service health status, `model_loaded`, `dataset_loaded`, and `api_version`. |
| `GET` | `/metrics` | Returns workforce attrition rate, headcount, department metrics, risk tier distribution, and holdout model evaluation (`accuracy`, `precision`, `recall`, `f1_score`, `roc_auc`, `confusion_matrix`). |
| `GET` | `/employees` | Returns risk-sorted employee records with top 3 perturbation-derived drivers. Query params: `department`, `risk_category` (`Low`/`Medium`/`High`), `search`, `page`, `page_size`. |
| `POST` | `/predict` | Accepts `EmployeeAttributes` JSON and returns `predicted_attrition_probability` (%), `risk_category`, `top_risk_drivers`, `potential_retention_factors`, and model limitation notes. |
| `POST` | `/simulate` | Accepts `employee_id` (or `employee` attributes) and `interventions` (`salary_increase_pct`, `overtime_reduced`, `promotion`, `remote_days_added`), re-scores modified attributes via the trained model, and returns baseline vs. simulated probabilities and deltas. |
| `POST` | `/upload` | Accepts multipart file upload (`UploadFile`), saves safely to `backend/uploads/`, and returns file metadata plus tabular row/column preview for CSV/Excel files. |
| `GET` | `/uploads` | Lists uploaded files stored in `backend/uploads/`. |
| `DELETE` | `/uploads/{filename}` | Removes an uploaded file from `backend/uploads/` and reverts to the sample dataset if that file was active. |
| `GET` | `/datasets/active` | Returns active dataset status (defaults to `Sample HR Dataset`). |
| `POST` | `/datasets/activate` | Activates an uploaded HR-compatible CSV/Excel file across dashboard views without modifying `hr_attrition.csv`. |
| `POST` | `/datasets/reset` | Switches active dataset back to the default `Sample HR Dataset` (`backend/data/hr_attrition.csv`). |

---

## 18. Deployment Instructions

### Backend Deployment (Render or Railway)

1. Push the repository to GitHub.
2. **Render**:
   - Create a new **Web Service** pointing to your repo.
   - Set **Root Directory** to `backend`.
   - Set **Build Command** to `pip install -r requirements.txt && python train_model.py`.
   - Set **Start Command** to `uvicorn main:app --host 0.0.0.0 --port $PORT`.
   - Set environment variable `ALLOWED_ORIGINS` to your Vercel domain (e.g. `https://attritioniq.vercel.app`).
3. **Railway**:
   - Create a new project from GitHub and set **Root Directory** to `backend`.
   - Railway detects `Procfile` or `Dockerfile` automatically and injects `$PORT`.
   - Set `ALLOWED_ORIGINS` to your Vercel frontend URL.

### Frontend Deployment (Vercel)

1. Import the repository into **Vercel**.
2. Set **Root Directory** to `frontend`.
3. Vercel automatically uses `npm run build` (`dist/` output) and applies SPA rewrites from `frontend/vercel.json`.
4. Add environment variable `VITE_API_URL` set to your deployed Render/Railway HTTPS URL (without a trailing slash).
5. Redeploy if needed and verify CORS with your live `ALLOWED_ORIGINS` setting on the backend.

---

## 19. Known Limitations

1. **Synthetic Demonstration Data**: The model is trained on generated synthetic HR data; coefficients and thresholds do not reflect real-world workforce behavior.
2. **Association vs. Causation**: Individual risk drivers (one-feature-at-a-time perturbation) and retention simulator projections represent statistical model associations, not guaranteed causal outcomes of HR interventions.
3. **Human-in-the-Loop Governance**: Attrition predictions must never be used to automate hiring, promotion, compensation, or termination decisions.
4. **No Persistence Layer**: Simulated scenarios are stateless and evaluated on demand; employee edits are not persisted to a database.
