# SmartHire AI

SmartHire AI is a Firebase-backed hiring analysis app. Users sign in, paste resume text and a job description, generate a structured candidate evaluation, and rank multiple candidates against the same role.

## Full Project File Structure

```text
/frontend
  /components
    AuthForm.js
    EvaluationCard.js
    RankingList.js
  /pages
    _app.js
    index.js
  /services
    api.js
    firebase.js
  /styles
    globals.css
  .env.example
  .eslintrc.json
  next.config.js
  package.json

/backend
  /functions
    /routes
      analyze.js
      authMiddleware.js
      rank.js
    /tests
      runTests.js
    /utils
      sanitize.js
    .env.example
    aiService.js
    deterministicEvaluator.js
    index.js
    package.json
    prompts.js

/firebase
  .firebaserc.example
  firebase.json
  firestore.rules
```

## Features

- Email/password authentication with Firebase Auth
- `POST /analyze` Cloud Functions API endpoint
- `POST /rank` Cloud Functions API endpoint
- Firestore persistence in `evaluations`
- Secure Firestore rules for `users` and `evaluations`
- Modular prompts in `backend/functions/prompts.js`
- AI provider abstraction for Gemini or Grok
- Deterministic local fallback when no AI API key is configured
- Loading UI, error states, and ranking score bars

## Environment Variables

Create `frontend/.env.local` from `frontend/.env.example`.

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_web_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
NEXT_PUBLIC_FUNCTIONS_BASE_URL=http://127.0.0.1:5001/your_project_id/us-central1/api
# Optional direct function URLs:
# NEXT_PUBLIC_ANALYZE_URL=http://127.0.0.1:5001/your_project_id/us-central1/analyze
# NEXT_PUBLIC_RANK_URL=http://127.0.0.1:5001/your_project_id/us-central1/rank
```

Create `backend/functions/.env` from `backend/functions/.env.example`.

```bash
AI_PROVIDER=deterministic
AI_API_KEY=
GEMINI_MODEL=gemini-1.5-flash
GROK_MODEL=grok-beta
AI_TIMEOUT_MS=15000
FRONTEND_ORIGINS=http://localhost:3000
RATE_LIMIT_MAX_REQUESTS=30
RATE_LIMIT_WINDOW_MS=60000
MAX_RESUMES_PER_RANKING=20
```

Use `AI_PROVIDER=gemini` or `AI_PROVIDER=grok` with `AI_API_KEY` to call a live provider. Leave `AI_PROVIDER=deterministic` for local development without external API calls.

## Firebase Setup

1. Create a Firebase project in the Firebase Console.
2. Enable Authentication, then enable Email/Password sign-in.
3. Create a Firestore database.
4. Register a Web App and copy the config values into `frontend/.env.local`.
5. Copy `firebase/.firebaserc.example` to `firebase/.firebaserc` and set your project id.

## Install

```bash
cd frontend
npm install

cd ../backend/functions
npm install
```

## Firebase Init

The config files are already included. If you still want to run the Firebase CLI initializer, run it from the `firebase` folder and keep the existing files.

```bash
cd firebase
firebase init
```

Select:

- Firestore
- Functions
- Hosting
- Emulators

Keep:

- Firestore rules: `firestore.rules`
- Functions source: `../backend/functions`
- Hosting public directory: `../frontend/out`

## Run Locally

Terminal 1:

```bash
cd firebase
firebase emulators:start
```

Terminal 2:

```bash
cd frontend
npm run dev
```

Open `http://localhost:3000`.

## Deploy

Build the static frontend first:

```bash
cd frontend
npm run build
```

Deploy Firebase resources:

```bash
cd ../firebase
firebase deploy
```

## API Contracts

### POST `/analyze`

Request:

```json
{
  "resume_text": "Alice Sharma is a Data Scientist with 4 years of experience in Python, Machine Learning, and SQL. She built fraud detection models.",
  "job_description": "We are hiring a Data Scientist. Required skills: Python, Machine Learning, SQL. Minimum 2 years of experience. Preferred: fraud detection experience."
}
```

Expected response shape:

```json
{
  "candidate": {
    "name": "Alice Sharma",
    "skills": ["Python", "Machine Learning", "SQL", "Fraud detection"],
    "experience_years": 4,
    "projects": ["Alice Sharma is a Data Scientist with 4 years of experience in Python, Machine Learning, and SQL", "She built fraud detection models"]
  },
  "job": {
    "role": "Data Scientist",
    "required_skills": ["Python", "Machine Learning", "SQL"],
    "preferred_skills": ["Fraud detection"],
    "min_experience": 2
  },
  "evaluation": {
    "score": 100,
    "skill_match": 50,
    "experience_match": 30,
    "project_match": 20,
    "missing_skills": [],
    "strengths": ["Matches all required skills: Python, Machine Learning, SQL"],
    "weaknesses": []
  },
  "recommendation": "Select",
  "interview_questions": {
    "technical": ["How did you use Python in your recent work?"],
    "behavioral": ["Describe your specific contribution to: She built fraud detection models."]
  },
  "bias_check": {
    "bias_detected": false,
    "issues": [],
    "suggestions": []
  }
}
```

### POST `/rank`

Request:

```json
{
  "job_description": "We are hiring a Data Scientist. Required skills: Python, Machine Learning, SQL. Minimum 2 years of experience. Preferred: fraud detection experience.",
  "resumes": [
    {
      "name": "Alice Sharma",
      "resume_text": "Alice Sharma is a Data Scientist with 4 years of experience in Python, Machine Learning, and SQL. She built fraud detection models."
    },
    {
      "name": "Rahul Verma",
      "resume_text": "Rahul Verma has 2 years of experience in Python and SQL. Worked on reporting projects."
    }
  ]
}
```

Expected response shape:

```json
{
  "ranking": [
    {
      "name": "Alice Sharma",
      "rank": 1,
      "score": 100,
      "reason": "Matches all required skills: Python, Machine Learning, SQL; Has 4 years of experience, meeting the 2-year minimum."
    },
    {
      "name": "Rahul Verma",
      "rank": 2,
      "score": 70,
      "reason": "Has 2 years of experience, meeting the 2-year minimum; Has explicitly mentioned project experience. Gap: Missing required skills: Machine Learning."
    }
  ]
}
```

## Test Cases

Run:

```bash
cd backend/functions
npm test
```

Expected output:

```text
All tests passed
```

The included tests verify:

- A strong Data Scientist profile receives a `Select` recommendation and score `100`.
- Multi-candidate ranking orders candidates by score descending.
