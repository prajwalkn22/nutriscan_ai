# NutriScan AI

A responsive Next.js prototype for AI-assisted food photo recognition and nutrition tracking.

## Features
- Food photo upload with preview and 8 MB validation
- Server-side image analysis endpoint using OpenAI vision (optional API key)
- Editable detected foods and calories
- Macro totals, daily calorie goal and dashboard
- Food diary persisted in browser localStorage
- Sample South Indian meal for a no-key demo
- Responsive layout

## Run locally

1. Install Node.js 20.9+ (Node 22 recommended).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Optional: create `.env.local` and add:
   ```env
   OPENAI_API_KEY=your_api_key_here
   OPENAI_MODEL=gpt-4o-mini
   ```
4. Start:
   ```bash
   npm run dev
   ```
5. Open http://localhost:3000

Without an API key, the sample meal works, but live photo analysis is disabled. The sample values are illustrative and must not be presented as actual image recognition.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import the repository at https://vercel.com/new.
3. In Vercel project settings, add `OPENAI_API_KEY` and optionally `OPENAI_MODEL` as environment variables.
4. Deploy. The default Next.js build settings are detected automatically.

## Important limitations
- Photo-based portion size and nutrition values are estimates, not measurements.
- This prototype is not a medical device and does not diagnose or prescribe diets.
- For production use, validate nutrition estimates against a trusted food composition database and add authentication, privacy controls, consent, secure storage, rate limiting and monitoring.
