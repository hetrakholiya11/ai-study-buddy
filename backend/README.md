# StudyBuddy API

See the [project README](../README.md) for local setup, deployment settings, and the capstone walkthrough. The backend runs with Node.js 24, Express, MongoDB, and Gemini.

## Authentication

Registration and login return a session token. Pass it as `Authorization: Bearer <token>` on account routes. Sessions expire after seven days and are revoked by logout. A successful password reset revokes every existing session for that account.

| Method and path | Purpose |
| --- | --- |
| POST /api/auth/register | Create an account using `name`, `email`, and `password`. |
| POST /api/auth/login | Open a session using `email` and `password`. |
| POST /api/auth/logout | Revoke the current session. |
| POST /api/auth/password-reset | Request a reset email using `email`. |
| POST /api/auth/password-reset/confirm | Set `password` using the single-use `token`. |
| GET or PUT /api/auth/profile | Read the profile or update the name and goals. |
| PUT /api/auth/stats | Update study minutes and streak. |

New passwords require at least 12 characters and at most 72 UTF-8 bytes. Reset links expire after 20 minutes. The account request returns the same success response whether a matching email exists or not.

## Study tools

Account routes require an active session. Send pasted content as JSON, or upload PDF, TXT, DOCX, or PPTX files in multipart form data under `files`. Each file can be up to 10 MB. Summary and quiz generation accept up to 10 files, and roadmap generation accepts one syllabus file.

| Route | Purpose |
| --- | --- |
| POST /api/notes/summarize | Create a saved summary with a linked chat. |
| GET /api/notes/history | List the account’s summaries. |
| GET or DELETE /api/notes/history/:id | Read or delete one summary. |
| POST /api/notes/history/:id/scenarios | Generate exam-style practice questions. |
| PUT /api/notes/history/:id/share | Set `shared` to enable or revoke the public link. |
| GET /api/notes/history/:id/pdf | Download a private summary. |
| GET /api/notes/public/:id or /:id/pdf | Read or download an actively shared summary without signing in. |
| GET or POST /api/chats | List or create account conversations. |
| GET or DELETE /api/chats/:id | Read or delete a conversation. |
| POST /api/chats/:id/message | Send a question and save the exchange. |
| PUT /api/chats/:id/title | Rename a conversation. |
| POST /api/quiz/generate | Create a quiz from a topic, pasted text, files, or a saved summary. |
| GET /api/quiz/history | List saved quizzes and their completion state. |
| GET or DELETE /api/quiz/:id | Read or delete a quiz. |
| PUT /api/quiz/:id/submit | Submit `selectedAnswers` and receive a server-calculated score. |
| GET /api/quiz/review | List missed questions by quiz. Optional `quizId` filters the list. Pass the returned `nextCursor` as `cursor` to continue. |
| PUT /api/quiz/:id/review/:index | Check a zero-based question index using `answer` and clear it from the queue when correct. |
| POST /api/roadmaps/generate | Create a study roadmap from a syllabus. |
| GET /api/roadmaps/history | List saved roadmaps and progress. |
| GET or DELETE /api/roadmaps/:id | Read or delete one roadmap. |
| PUT /api/roadmaps/:id/task | Set a task’s `completed` state using `moduleId` and `taskId`. |

## Feedback

`POST /api/feedback` accepts a `message` of up to 2,000 characters without a session and returns HTTP 201 after saving it. View submissions in the MongoDB `feedback` collection.

Limited requests receive HTTP 429 and a `Retry-After` header. Default per-process limits cover failed sign-ins, registration, reset requests, and document uploads. AI generation is limited per account and IP address. Browser origins are configured through `FRONTEND_ORIGINS` and `APP_BASE_URL`.
