# Face Attendance System

A browser-assisted face-recognition attendance system built with **React + Vite + Tailwind CSS** on the frontend and **Python FastAPI + SQLite + SQLAlchemy** on the backend.

## How It Works

1. **Browser Face Detection & Vector Extraction**: `@vladmandic/face-api` runs in the browser on `localhost` (or HTTPS), detects faces, checks alignment using 5 key facial landmarks (eyes, nose tip, mouth corners), and extracts a 128-number face descriptor vector. Raw video frames never leave the browser.
2. **Server Vector Matching**: The browser sends only the 128-number vector to `POST /api/recognize`. The backend computes Euclidean distance against enrolled staff samples in SQLite using `numpy`.
3. **Attendance & Cooldown**: Matching detections record a timestamped log in SQLite, respecting a configurable `COOLDOWN_SECONDS` window so continuous presence does not spam duplicate logs.
4. **Daily Login / Logout & Admin Portal**: Protected by JWT admin login (`/admin/login`), admins can enroll staff with 5 face samples, search or delete staff, and inspect each staff member's daily **First login**, **Last logout**, and intermediate detections.

## Project Structure

```text
face-attendance/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── config.py
│   │   ├── db.py
│   │   ├── main.py
│   │   ├── matching.py
│   │   ├── models.py
│   │   └── schemas.py
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── public/models/
    ├── src/
    │   ├── components/CameraView.jsx
    │   ├── lib/
    │   │   ├── auth.js
    │   │   ├── faceEngine.js
    │   │   └── formatTime.js
    │   ├── pages/
    │   │   ├── AddStaffPage.jsx
    │   │   ├── AdminLoginPage.jsx
    │   │   ├── HomePage.jsx
    │   │   ├── StaffDetailPage.jsx
    │   │   └── StaffListPage.jsx
    │   ├── App.jsx
    │   └── index.css
    └── vite.config.js


# Setup & Running Locally
1. Backend
PowerShell
cd C:\paro\face-attendance\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
Edit backend\.env with your admin credentials and a strong JWT_SECRET, then start the API server:

PowerShell
uvicorn app.main:app --reload --port 8000


2. Frontend
In a second terminal:

PowerShell
cd C:\paro\face-attendance\frontend
npm install
npm run dev
Open http://localhost:5173 in your browser and allow camera access.


# Limitations

1. **No liveness detection**: A photo or screen showing an enrolled staff member's face can potentially trigger a match.

2.**Lighting & camera quality**: Accuracy depends on camera resolution, lighting, and face angle; tune MATCH_THRESHOLD in backend/.env if needed.

3.**Localhost / HTTPS requirement**: Browser camera access (getUserMedia) requires http://localhost or an HTTPS origin.