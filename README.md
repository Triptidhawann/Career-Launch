# CareerLaunch

**CareerLaunch** is an AI-powered career development and technical learning platform built for students and early-career developers. It connects role and skill selection, personalized 5-question learning onboarding, persistent learning journeys and roadmaps, a streaming AI Learning Assistant, adaptive skill practice, and an adaptive Mock Interview Studio in a unified web application.

![React](https://img.shields.io/badge/React-19.3-20382D?style=flat-square&logo=react)
![Vite](https://img.shields.io/badge/Vite-8.3-20382D?style=flat-square&logo=vite)
![Express](https://img.shields.io/badge/Express-4.21-20382D?style=flat-square&logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8.9-20382D?style=flat-square&logo=mongodb)
![Firebase Auth](https://img.shields.io/badge/Firebase-Auth_13.1-C77D5D?style=flat-square&logo=firebase)

---

## Core Capabilities

- **Authentication & Student Onboarding (`/signup`, `/login`, `/verify-email`, `/onboarding`)**: Firebase Authentication (Email/Password and Google OAuth) synced with MongoDB student profiles capturing target role, academic background, skills, and saved projects.
- **Role & Technology Stack Selection (`/interview-preparation`, `/interview-preparation/:roleId/skills`)**: Target role selection (such as Frontend Developer, Backend Developer, Full Stack Developer, Software Engineer, Data Analyst, Data Scientist, DevOps Engineer, and Mobile App Developer), recommended roles based on student profile, multi-skill selection, search, and custom skill creation.
- **5-Question Personalized Onboarding & Roadmaps (`/interview-preparation/:roleId/assessment`, `/interview-preparation/:roleId/roadmap/:roadmapId`)**: Captures self-reported familiarity, project history, learning objective, daily time commitment, and learning direction without requiring a pre-learning diagnostic quiz, then generates a stage-by-stage personalized roadmap.
- **Persistent Learning Journeys (`/api/journeys`)**: Returning students can **Resume** an existing journey (preserving roadmap stage, completed topics, and chat thread), **Update Preferences** (re-generating the roadmap while reconciling compatible progress), or **Start a New Journey** while preserving archived journeys.
- **AI Learning Assistant (`/interview-preparation/:roleId/assistant`, `.../assistant/:sessionId`)**: Multi-conversation workspace with collapsible history sidebar (grouped by date, search, rename, delete), SSE streaming responses powered by Groq, Markdown + GFM tables + KaTeX math rendering, syntax-highlighted code blocks with copy actions, regenerate, user message edit-and-resubmit, feedback, and learning modes.
- **Adaptive Skill Practice (`/practice`, `/practice/:roleId`)**: Lesson-linked and standalone adaptive practice sessions supporting Quick Practice and Practical Challenges with structured answer evaluation, explanations, score breakdowns, persistent attempt history, and retry-incorrect flows.
- **Personalized Mock Interview Studio (`/interview-studio`, `/interview-studio/:interviewSessionId`)**: Adaptive interviewer supporting four primary formats — **Technical Interview** (selected skills or specific topic), **Project Defence** (grounded in the student's saved projects), **HR Interview**, and **Mixed Interview** — with live hints, question skipping, pause/resume, and structured evaluation reports.
- **Command Dashboard, Activity History & Profile (`/dashboard`, `/history`, `/profile`, `/overview`)**: Unified student workspace displaying active learning journeys, recent practice and interview activity, chronological activity filtering, and profile/project management.

---

## Tech Stack

### Frontend
- **Framework**: React `19.3` (JavaScript ES Modules) with Vite `8.3` and React Router `7.18`
- **Authentication**: Firebase Web SDK (`firebase` `13.1`)
- **AI Content Rendering**: `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `katex`, `highlight.js`
- **UI & Motion**: `lucide-react`, `framer-motion`, `gsap`
- **Linting**: `oxlint`

### Backend
- **Runtime & Framework**: Node.js (ESM) + Express `4.21`
- **Database**: MongoDB with Mongoose `8.9`
- **Auth Verification**: Firebase Admin SDK (`firebase-admin` `14.5`)
- **AI Inference**: Groq API (`GROQ_API_KEY`, configurable `GROQ_MODEL`)

---

## Repository Structure

```text
Career-Launch/
├── index.html                  # App entry HTML & font imports
├── package.json                # Frontend scripts & dependencies
├── vite.config.js              # Vite config & /api proxy to 127.0.0.1:5000
├── .env.example                # Frontend Firebase env variable template
├── scripts/                    # Local PowerShell service helpers
│   ├── start-careerlaunch.ps1
│   ├── check-careerlaunch.ps1
│   └── stop-careerlaunch.ps1
├── src/
│   ├── assets/                 # Static assets
│   ├── components/             # Landing, layout, UI primitives, assessment, futuristic & assistant UI
│   ├── contexts/               # React contexts (e.g. AuthContext)
│   ├── data/                   # Role and skill taxonomy definitions
│   ├── features/               # Feature-specific modules
│   ├── hooks/                  # Custom React hooks
│   ├── lib/                    # API client and Firebase config
│   ├── pages/                  # Route pages (Dashboard, Learning Assistant, Practice, Interview Studio, etc.)
│   ├── styles/                 # Brand design tokens, layout & module stylesheets
│   └── types/                  # Shared constants / schemas
└── server/
    ├── package.json            # Backend scripts & dependencies
    └── src/
        ├── config/             # Environment, database & Firebase Admin setup
        ├── controllers/        # Auth/profile, learning, assessment, journey, practice, interview & history handlers
        ├── data/               # Backend role/skill data & lesson content
        ├── middleware/         # Firebase token verification & rate limiters
        ├── models/             # Mongoose schemas (LearningJourney, PersonalizedRoadmap, PracticeSession, InterviewSession, etc.)
        ├── routes/             # Express API routers
        ├── scripts/            # Backend utility scripts
        ├── services/           # AI providers, journey persistence, practice & interview engines
        └── utils/              # Shared helpers
```

---

## Local Development Setup

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (configured locally on `127.0.0.1:27018` or your `MONGODB_URI`)
- **Firebase Project** (Web App credentials + optional Firebase Admin credentials for server verification)
- **Groq API Key** (for live AI generation, roadmaps, adaptive practice, and interviews)

### 1. Install Dependencies

```bash
# Install frontend dependencies
npm install

# Install backend dependencies
npm --prefix server install
```

### 2. Configure Environment Variables

Never commit `.env` or `server/.env` files. Create them locally using the templates/keys below:

**Frontend (`.env` in repository root, see [`.env.example`](./.env.example)):**
```env
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id_here
```

**Backend (`server/.env` inside `server/`):**
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27018/careerlaunch
CLIENT_ORIGIN=http://localhost:5173
FIREBASE_PROJECT_ID=your_project_id
# Optional JSON string for Firebase Admin service account if not using default credentials:
# FIREBASE_SERVICE_ACCOUNT_KEY=...
AI_PROVIDER=groq
AI_GENERATION_ENABLED=true
GROQ_API_KEY=your_groq_api_key
# Optional overrides:
# GROQ_MODEL=...
# ADMIN_UIDS=...
# ADMIN_EMAILS=...
```

### 3. Start Services

Run MongoDB, the Express backend (`http://localhost:5000`), and the Vite frontend (`http://localhost:5173` — proxies `/api` requests to `127.0.0.1:5000`):

```bash
# Terminal 1: Start MongoDB (if using local Windows config)
npm --prefix server run db:start

# Terminal 2: Start Backend API (watch mode)
npm run server

# Terminal 3: Start Frontend Dev Server
npm run dev
```

Or on Windows PowerShell, use the included lifecycle scripts:

```bash
npm run start:careerlaunch
npm run check:careerlaunch
npm run stop:careerlaunch
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Vite development server (`localhost:5173`) |
| `npm run build` | Builds production bundle into `dist/` |
| `npm run preview` | Previews the production Vite build |
| `npm run lint` | Runs `oxlint` across the frontend source |
| `npm run server` | Starts the Express backend (`server/src/index.js`) with `--watch` |
| `npm run start:careerlaunch` | Starts MongoDB, backend, and frontend via PowerShell |
| `npm run check:careerlaunch` | Checks local service health |
| `npm run stop:careerlaunch` | Stops managed local background processes |

---

## Frontend Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page |
| `/overview` | Platform overview |
| `/signup`, `/login`, `/forgot-password`, `/verify-email` | Authentication & email verification |
| `/onboarding` | Initial student profile onboarding |
| `/dashboard` | Student command dashboard |
| `/profile` | Student profile, preferences & saved projects |
| `/interview-preparation` | Career role selection & active track management |
| `/interview-preparation/:roleId/skills` | Skill stack selection & custom skills |
| `/interview-preparation/:roleId/assessment` | 5-question learning personalization onboarding |
| `/interview-preparation/:roleId/assessment/:skillId` | Skill-specific onboarding / journey decision view |
| `/interview-preparation/:roleId/roadmap/:roadmapId` | Personalized learning roadmap & topic progress |
| `/interview-preparation/:roleId/assistant` | AI Learning Assistant workspace |
| `/interview-preparation/:roleId/assistant/:sessionId` | Persistent AI conversation thread |
| `/practice`, `/practice/:roleId` | Adaptive Skill Practice & Practical Challenges |
| `/interview-studio`, `/interview-studio/:interviewSessionId` | Personalized Mock Interview Studio & reports |
| `/history` | Unified activity history (learning, practice, interviews) |

---

## Backend API Groups

All endpoints below are mounted under `/api` in `server/src/index.js`:

- **`/api/health`** — Server health check
- **`/api/profile`** — Authenticated student profile, onboarding sync, and project records
- **`/api/prep` & `/api/lessons` & `/api/admin/*`** — Role preparation metadata, curated lesson retrieval, ingestion, and admin tooling
- **`/api/journeys`** — Persistent learning journey overview, skill journey lookup, start-new, onboarding draft/completion, preference updates, resume, and archive (`/overview`, `/skill/:roleId/:skillId`, `/start-new`, `/complete-onboarding`, `/:journeyId/resume`, `/:journeyId/preferences`, `/:journeyId/archive`)
- **`/api/assessment`** — 5-question onboarding completion, roadmap generation, topic status updates, and assistant handoff
- **`/api/learning`** — Skill selections, multi-conversation CRUD, SSE streaming replies, message regeneration, edit-and-resubmit, feedback, and session initiation
- **`/api/practice`** — Adaptive practice profile, history, session start, answer submission, evaluation, and retry-incorrect workflows
- **`/api/interview`** — Studio context, contextual/standalone session start, answer submission, hints, skip, pause, retry, conclude, and report generation
- **`/api/history`** — Unified cross-module activity timeline (`/unified`)
