# Resume Roaster

AI-powered resume feedback app built with Next.js 14, Prisma, NextAuth, Tailwind CSS, and gemini.

## Setup

1. Copy `.env.example` to `.env` and fill in your values:
   - `DATABASE_URL` / `DIRECT_URL` — Supabase PostgreSQL connection strings
   - `CLAUDE_API_KEY` — Anthropic API key
   - `NEXTAUTH_SECRET` — random secret (`openssl rand -base64 32`)
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — optional, for saving roasts to user accounts

2. Install dependencies and run migrations:

```bash
npm install
npx prisma migrate deploy
```

3. Start the dev server:

```bash
npm run dev
```

4. Open [http://localhost:3000/upload](http://localhost:3000/upload) to roast a resume.

## API

**POST `/api/roast`** — `multipart/form-data`

| Field            | Type | Required |
|------------------|------|----------|
| `resume`         | PDF file | Yes |
| `jobDescription` | string | Yes (min 20 chars) |

Returns JSON: `{ id, score, strengths, weaknesses, improvementSuggestions }`
