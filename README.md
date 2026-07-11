# ScreenWise AI

An AI-powered candidate screening platform that automates resume evaluation using Gemini AI.

## What it does

1. **Upload Candidates** — Import a CSV with candidate info (name, email, CGPA, resume link, etc.)
2. **Define the Role** — Create a job posting with a detailed description
3. **AI Processing** — Gemini AI downloads resumes, parses PDFs, and evaluates each candidate
4. **Ranked Results** — Browse candidates sorted by overall fit score with detailed AI analysis

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, React Router |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB Atlas + Mongoose |
| AI | Google Gemini AI |

## Project Structure

```
ScreenWise AI/
├── frontend/          React + Vite frontend
├── backend/           Express + TypeScript API
├── README.md
└── .env.example
```

## Prerequisites

- Node.js 18+
- MongoDB Atlas account (free tier works)
- Gemini API key (get at https://aistudio.google.com/)

## Installation

### 1. Clone and setup

```bash
# Backend
cd backend
npm install
cp .env.example .env
# Fill in your values in .env

# Frontend
cd ../frontend
npm install
cp .env.example .env
# Fill in VITE_API_URL
```

### 2. Configure environment

**backend/.env**
```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/screenwise_ai
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-1.5-flash
```

**frontend/.env**
```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Run in development

```bash
# Terminal 1 — Backend
cd backend
npm run dev

# Terminal 2 — Frontend
cd frontend
npm run dev
```

- Backend: http://localhost:5000
- Frontend: http://localhost:5173

## CSV Format

The uploaded CSV must have these columns (case-insensitive, flexible spacing):

| Column | Required | Description |
|--------|----------|-------------|
| name | ✅ | Full name |
| email | ✅ | Email address |
| college | ✅ | Institution name |
| branch | ✅ | Degree branch (e.g. CSE, AI) |
| cgpa | ✅ | CGPA (0–10) |
| bestAiProject | ❌ | Description of best AI project |
| researchWork | ❌ | Published papers or research |
| githubProfile | ❌ | GitHub profile URL |
| resumeLink | ✅ | Direct PDF URL or Google Drive link |

### Example CSV

```csv
name,email,college,branch,cgpa,bestAiProject,researchWork,githubProfile,resumeLink
Jane Doe,jane@example.com,IIT Bombay,CSE,9.1,Built a RAG pipeline for legal docs,,https://github.com/jane,https://example.com/jane-resume.pdf
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/candidates/upload | Upload CSV + jobId |
| GET | /api/candidates | List ranked candidates |
| GET | /api/candidates/:id | Get candidate details |
| POST | /api/jobs | Create a job |
| GET | /api/jobs | List jobs |
| POST | /api/process | Start AI processing |
| GET | /api/process/status | Get processing status |

### Response Format

All responses use a consistent format:

```json
{
  "success": true,
  "message": "Success",
  "data": { ... }
}
```

## AI Evaluation

Each candidate is evaluated against the job description on 6 dimensions:

- **Overall Score** (0–100) — Weighted composite
- **Technical Match** — Skills alignment
- **Education Match** — Degree, branch, CGPA
- **Project Strength** — Quality and relevance of projects
- **Experience Strength** — Work experience and internships
- **Communication Estimate** — Resume writing clarity

Recommendations: `Strongly Recommended`, `Recommended`, `Maybe`, `Not Recommended`

## Performance

- Resumes processed with max **3 concurrent workers**
- Failed downloads retried once automatically
- Individual failures don't stop the batch
- Processing status polled in real-time from the UI

## Security

- Helmet for HTTP security headers
- CORS configured for frontend origin
- Rate limiting: 100 req/15min per IP
- Input validated with Zod
- No secrets in code

## Deployment

### Backend (e.g. Railway, Render)

```bash
cd backend
npm run build
npm start
```

Set environment variables in your hosting platform.

### Frontend (e.g. Vercel, Netlify)

```bash
cd frontend
npm run build
# Deploy the dist/ folder
```

Set `VITE_API_URL` to your production backend URL.
