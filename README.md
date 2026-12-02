# StudyBuddy

StudyBuddy turns lecture notes and syllabi into summaries, practice quizzes, conversations, and study plans.

## Run locally

Use Node.js 24 and a running MongoDB instance. Create `backend/.env` from `backend/.env.example` if you do not already have one. Set `MONGO_URI` and `GEMINI_API_KEY` in that file.

In one terminal, run the API.

```sh
cd backend
npm ci
npm run dev
```

In another terminal, start the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open [StudyBuddy](http://127.0.0.1:5173/).

## Password reset and hosting

Set `APP_BASE_URL` to the frontend origin recipients should open. Configure `SMTP_HOST`, `SMTP_PORT`, and `SMTP_FROM`, plus `SMTP_USER` and `SMTP_PASS` if the server requires authentication. Use port 465 for implicit TLS or a STARTTLS port such as 587. Keep those values in backend environment settings.

For a deployment, set `FRONTEND_ORIGINS` to the comma-separated origins you serve and build the frontend with `VITE_API_URL` set to the deployed backend’s HTTPS API URL ending in `/api`. Set `TRUST_PROXY_HOPS` only when the backend is behind a known, fixed number of trusted proxy hops. The bundled rate limiter keeps counters in one API process. Use a shared rate-limit store before scaling to multiple API instances.

## Capstone demo

1. Sign in, open **Notes**, and upload [the plant cell lecture notes](examples/plant-cells.txt).
2. Generate a summary. Open **Ask about these notes** and ask how light affects photosynthesis.
3. Return to the saved summary, choose **Practice with a quiz**, and generate a three-question quiz.
4. Finish the quiz and open **Review answers** to see the correct choices and explanations.
5. Reopen the quiz from **Quiz history** to see the saved score.

## View feedback

The public **Feedback** page saves the message and submission date to the `feedback` collection in the MongoDB database configured by `MONGO_URI`. In MongoDB Compass, open that collection and sort by `createdAt` descending. From `mongosh` connected to the same database, run:

```js
db.feedback.find().sort({ createdAt: -1 })
```

## Project checks

Run `npm test` in `backend` and `npm run lint` and `npm run build` in `frontend`. The backend suite uses a temporary MongoDB database and simulated Gemini and email responses. Set `TEST_MONGO_URI` to use a dedicated test MongoDB instance. CI runs all three checks on pushes and pull requests.

See the [API reference](backend/README.md) for request paths and configuration.
