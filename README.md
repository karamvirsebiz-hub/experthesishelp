# Expert Thesis Help

This repository contains the Next.js student/admin clients and the Express/MongoDB API for ScholarEdge.

## Research guide payment flow

1. Copy `server/.env.example` to `server/.env` and configure MongoDB, JWT, Cashfree, `GEMINI_API_KEY`, and optionally `GEMINI_MODEL`.
2. Run `npm install` and `npm run dev` in `server`.
3. Run `npm install` and `npm run dev` in `client`.
4. Configure the Cashfree sandbox webhook at `https://YOUR-API/api/cashfree/webhook`. For local testing, expose port 5000 with ngrok and use its HTTPS URL.
5. Complete a sandbox checkout. The success webhook marks the order paid and starts guide generation; the dashboard polls and displays it automatically.

The guide contains topic direction, search keywords, and links to real Semantic Scholar papers. It never produces thesis chapters, paragraphs, abstracts, or submission-ready text.
