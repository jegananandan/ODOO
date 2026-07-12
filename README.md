# AssetFlow – Enterprise Asset & Resource Management System

AssetFlow is a production-ready, full-stack enterprise resource planning (ERP) style web application designed to track and manage the lifecycle of corporate assets, reservations, audit cycles, and maintenance requests.

## Technology Stack

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Recharts + Lucide Icons + Axios
- **Backend**: FastAPI (Python 3.10+) + SQLAlchemy ORM + SQLite/PostgreSQL
- **Containerization**: Docker & Docker Compose orchestrations
- **Authentication**: JWT with Role-Based Access Control (RBAC)
- **Database**: PostgreSQL (Production) / SQLite (Development Auto-Fallback)

---

## Features Implemented

1. **JWT & RBAC Security**: Login/Signup, session verification, and role restrictions (`Admin`, `Asset_Manager`, `Department_Head`, `Employee`).
2. **Dashboard KPIs & Charts**: Total asset counts, department valuations, asset utilization rates, and booking heatmaps.
3. **Registry Directory**: Asset categorization, search, sort pagination, location logging, dynamic QR codes generation, and static image uploads.
4. **Allocation & Transfers**: Prevent double allocation of assets and allow direct asset transfers between employees/departments.
5. **Resource Scheduling**: Calendar booking management with overlap checks.
6. **Maintenance Workflow**: `Pending -> Approved -> Technician Assigned -> In Progress -> Resolved` tickets progression with cost trackers.
7. **Inventory Audit Cycles**: Create audit tasks, verify statuses physically, log verifiers, and compile discrepancy reports.
8. **Real-time Notifications**: Alert users when items are overdue, maintenance states transition, or audits are scheduled.
9. **Activity Logs**: Full audit logs tracking who performed what action in the system.

---

## Getting Started

### Method 1: Docker Compose (Recommended)

To spin up the entire system including the PostgreSQL database, FastAPI backend, and Nginx frontend:

1. Ensure you have **Docker** and **Docker Compose** installed.
2. From the root directory, run:
   ```bash
   docker-compose up --build
   ```
3. Once completed:
   - Access the **Frontend UI**: [http://localhost](http://localhost)
   - Access the **API Documentation (Swagger UI)**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Method 2: Manual Local Running

#### Prerequisite: Python 3.10+ and Node.js 18+

#### 1. Running the Backend
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the database seed script to populate demo data:
   ```bash
   python app/seed.py
   ```
5. Launch the FastAPI server:
   ```bash
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```

#### 2. Running the Frontend
1. Open a new terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Launch the Vite development server:
   ```bash
   npm run dev
   ```
4. Open the browser to: [http://localhost:5173](http://localhost:5173)

---

## Seed Accounts & Login Credentials

All seeded accounts share the password: `password123`

| User Role | Email | Purpose |
| :--- | :--- | :--- |
| **Admin** | `admin@assetflow.com` | Full configurations, role changes, user adjustments. |
| **Asset Manager** | `manager@assetflow.com` | Asset registrations, allocations, maintenance updates, audits. |
| **Department Head** | `head@assetflow.com` | View department assets, request maintenance, book resources. |
| **Employee** | `employee@assetflow.com` | View assigned assets, schedule resource bookings. |

---

## Running Unit Tests
Unit tests verify core business rules (role protection, double allocation checks, scheduling conflicts):
```bash
cd backend
.venv\Scripts\pytest tests/
```
