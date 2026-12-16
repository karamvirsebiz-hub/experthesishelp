# ScholarEdge Backend (Node + Express + MongoDB + Cashfree)

## Setup
    npm install
    copy .env.example .env   # Windows PowerShell; fill in the values
    npm run dev              # http://localhost:5000

Set `JWT_SECRET` to a cryptographically random value of at least 32 characters. Public registration always creates a student account; never accept a role from the request body.
MongoDB and `JWT_SECRET` are the only required server settings for the API. Cashfree credentials are required to start checkout; other API features can run without them.

### Authentication (Phase 1)

- `POST /api/auth/register` — create a student account; requires name, email, and a 12+ character password.
- `POST /api/auth/login` — returns a short-lived access token and sets a rotating, HttpOnly refresh-token cookie.
- `GET /api/auth/admin/setup` — reports whether the one-time admin registration form should be shown.
- `POST /api/auth/admin/register` — creates the first admin account only when no admin account exists.
- `POST /api/auth/admin/login` — same email/password login, restricted to accounts with the admin role.
- `POST /api/auth/forgot-password` and `POST /api/auth/reset-password` — email a single-use password reset link, expiring after 30 minutes.
- `POST /api/auth/refresh` — rotates the refresh cookie and returns a new access token.
- `POST /api/auth/logout` — revokes the refresh token and clears its cookie.
- `GET /api/auth/me` — returns the authenticated user (Bearer access token).

Use the `Authorization: Bearer <accessToken>` header for protected API requests. Refresh cookies are scoped to `/api/auth`, HttpOnly, and Secure in production. The client and admin frontends proxy API calls through their same-origin `/gateway` route so refresh cookies remain first-party even when the apps use separate domains. Read-only API requests are not subject to the mutation rate limiter; authentication endpoints retain their own stricter limit. Set `CLIENT_URL` to the comma-separated, exact client and admin origins (client first, for Cashfree return URLs); direct cross-origin API clients must send credentialed requests.

If no admin account exists, open the admin dashboard and use the one-time **Create admin** form. It appears only while the database has no admin account. To assign a role to an existing account, use:

    npm run set-user-role -- admin@example.com admin
    npm run set-user-role -- expert@example.com expert

The admin dashboard signs in with an admin account email and password. Password recovery sends through Brevo's transactional email API; configure a valid Brevo API key as `BREVO_API_KEY`, a verified `EMAIL_FROM` sender, and the client-first `CLIENT_URL` list. SMTP credentials such as `EMAIL_PASSWORD` are not Brevo API keys and cannot be used for this API integration.

## Cashfree Checkout and webhook

1. Create a Cashfree PG account and copy the sandbox **App ID** and **Secret Key** into `CASHFREE_APP_ID` and `CASHFREE_SECRET_KEY` in `server/.env`.
2. Set `CASHFREE_ENV=sandbox` and `CLIENT_URL` to the frontend origin, such as `http://localhost:3000`.
3. Configure a public webhook endpoint in the Cashfree Merchant Dashboard: `https://YOUR-API/api/cashfree/webhook`. The legacy `/api/webhook` endpoint remains supported. Subscribe to payment success, payment failed, and user-dropped events. Cashfree signs webhook requests; the backend verifies the raw request body with `CASHFREE_SECRET_KEY` before updating payment status.
4. For local testing, run `npm run dev` in `server`, then expose port 5000 with `ngrok http 5000`. Configure `https://YOUR-NGROK-ID.ngrok-free.app/api/cashfree/webhook` in the Cashfree sandbox dashboard and use Cashfree's current sandbox test data. The return page calls `POST /api/cashfree/verify` to confirm the payment server-side.
5. Add a valid 10-digit phone number in the checkout form. Cashfree requires customer phone details when creating an order.
6. In the admin dashboard's Services page, set INR prices and publish a service. Start checkout from the student dashboard.

For production, set `CASHFREE_ENV=production`, use production API credentials, and whitelist the frontend domain in Cashfree. Never expose `CASHFREE_SECRET_KEY` in the browser or commit it to source control. Cashfree checkout accepts INR only in this integration.

## Research guide generation

Set `GEMINI_API_KEY` in `server/.env`. The guide and thesis engines use `GEMINI_MODEL=gemini-2.5-flash` by default and support `GEMINI_MAX_RETRIES`; Anthropic remains a fallback for the research guide. Both keys are server-only; no provider key is exposed to the frontend.

After a verified Cashfree success webhook, the order is atomically marked paid and guide generation starts in the background. The generation:

- returns coaching-oriented topic guidance only, never thesis chapters or submit-ready writing;
- produces 60-80 word topic briefs, 2-3 search keywords, and a one-sentence `write_yourself` instruction;
- retrieves up to three real paper records per topic from Semantic Scholar;
- retries malformed Claude JSON once and stores `guideStatus=failed` if both attempts fail.

The student dashboard polls `GET /api/guide/:orderId` every 10 seconds while generation is in progress. The route requires authentication and verifies order ownership.

Implementation follows Cashfree's [web checkout guide](https://www.cashfree.com/docs/payments/online/web/redirect), [create-order API](https://www.cashfree.com/docs/api-reference/payments/latest/orders/create-order), and [webhook signature verification](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification).

## Scholar workspace (Phase 3)

- Open `/dashboard` to register or sign in. Registration creates student accounts only; promote an expert or admin account from the server terminal with `npm run set-user-role -- email@example.com expert|admin`.
- Experts submit qualifications, subjects, and a short bio in their dashboard. An admin must approve the profile before assigning paid orders.
- Admins can search users and promote students to experts from their dashboard; admin-role assignments remain an operator-only terminal action.
- Students accept the academic-integrity consent during checkout. After payment is verified they can upload their own PDF/DOCX draft (10 MB maximum), track the order, and message their assigned expert.
- Experts can review assigned orders, chat with the scholar, and upload one PDF plus one Word (.docx) feedback report together. The files remain hidden from the scholar while the order is pending admin approval. Admins review both files and approve delivery before the downloads appear in the scholar's dashboard; requesting revisions returns the order to expert review.
- Students can review their inquiries and admin replies in the dashboard. Admin replies are saved to the inquiry conversation and visible to its account owner.
- Configure all three `CLOUDINARY_*` variables in `.env`. Order files are uploaded as private Cloudinary assets; authenticated order participants receive a five-minute signed download link. Do not change these assets to public.
- Frontend calls the API at `NEXT_PUBLIC_API_URL`, defaulting to `/gateway` for both local development and production. Each Next.js app rewrites that path to the API bound on `127.0.0.1:5000`.

## Responsible AI (Phase 4)

Set `OPENAI_API_KEY` on the backend to use OpenAI (ChatGPT models); optionally set `OPENAI_MODEL`, which defaults to `gpt-4o-mini`. If OpenAI is not configured or its request fails, ScholarEdge tries `ANTHROPIC_API_KEY` as a fallback; optionally set `ANTHROPIC_MODEL`. Either provider can be omitted. Provider API billing is separate from ChatGPT/Claude subscriptions. The frontend never calls providers directly. `AI_DAILY_LIMIT` controls each user's UTC daily request limit and defaults to 10.

- `GET /api/ai/usage` reports the authenticated user's daily calls, remaining allowance, and token use.
- `POST /api/ai/draft-feedback` accepts `{ "text": "..." }` for structure, clarity, argument, and grammar suggestions on the student's own draft.
- `POST /api/ai/research-planner` accepts `{ "topic": "...", "targetPages": 100 }` (75-300 pages; defaults to 100) and returns an outline, topic-specific planning guidance, and exact page allocations following the six-chapter template.
- `POST /api/ai/thesis-project` accepts topic, university details, research method, student notes, and source inventory. It returns an automated project package with chapter work items, source traceability, evidence checks, and quality gates. It does not produce full thesis chapters.
- `POST /api/ai/citation-formatter` accepts `{ "references": "...", "style": "APA" }` (APA, MLA, IEEE, or Harvard).

Requests to produce complete academic work for submission are refused. The research planner returns an outline and page plan only, not thesis chapters or fabricated evidence. AI responses include a reminder to verify facts and citations and follow the user's university AI policy. Citation formatting responses also say: "Verify every reference on Google Scholar."
Run the backend's focused integrity and AI route tests with `npm test`.

The AI Studio currently supports OpenAI and Anthropic generation APIs. Elicit, Consensus, SciSpace, Jenni AI, Paperpal, and Zotero are not directly connected; "Cloud.ai" needs an exact product URL before it can be evaluated.

## API
| Method | Route | What it does |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Register student / login |
| POST | /api/auth/refresh, /api/auth/logout | Rotate / revoke refresh session |
| GET | /api/auth/me | Current user (Bearer token) |
| GET | /api/services | Public active service catalog |
| GET/POST/PUT | /api/admin/services | Admin service catalog and editable prices |
| POST/GET | /api/orders | Create Cashfree payment session / list user's orders |
| GET | /api/orders/:id | Read own, assigned, or admin-visible order |
| POST | /api/orders/:id/files | Upload own paid-order draft |
| GET | /api/orders/:id/files/:fileId | Get a protected file download URL |
| POST | /api/orders/:id/deliverables | Assigned expert uploads one PDF and one DOCX feedback file together (awaits admin approval) |
| GET/POST | /api/orders/:orderId/messages | Read/send messages for an accessible order |
| GET/PUT | /api/expert/profile | Read or submit expert profile for admin approval |
| POST | /api/inquiries/quote | Server-side price check |
| POST | /api/inquiries | Save an inquiry for the authenticated account |
| GET | /api/inquiries | List the authenticated user's inquiries and admin replies |
| POST | /api/payments/checkout | Authenticated inquiry owner: `{inquiryId, phone}` -> Cashfree payment session |
| POST | /api/cashfree/webhook | Verify Cashfree webhook and confirm paid inquiry or service order |
| POST | /api/cashfree/verify | Re-check a Cashfree order server-side for the payment return page |
| GET | /api/guide/:orderId | Authenticated owner reads guide status and the completed guide |
| GET | /api/admin/inquiries?status=&q=&page= | List (header `x-api-key`) |
| GET | /api/admin/stats | Counts + revenue |
| GET | /api/admin/orders | List paid and pending service orders |
| GET | /api/admin/orders/analytics?from=&to= | Date-filtered Cashfree totals, order status counts, and daily trend |
| PATCH | /api/admin/orders/:id/assign | Assign an approved expert to a paid order |
| PATCH | /api/admin/orders/:id/status | Update a service-order status |
| GET/PATCH | /api/admin/users, /api/admin/users/:id/role | Search accounts / change student or expert role |
| GET | /api/admin/experts | List expert profiles |
| PATCH | /api/admin/experts/:id/approval | Approve or revoke an expert profile |
| GET | /api/admin/inquiries/:id | View inquiry and its replies |
| PATCH | /api/admin/inquiries/:id/status | Update inquiry status |
| POST | /api/admin/inquiries/:id/replies | Send a reply to the customer |
| GET | /api/pricing | Public subject package catalog |
| GET | /api/ai/usage | Authenticated user's daily AI allowance and token usage |
| POST | /api/ai/draft-feedback, /api/ai/research-planner, /api/ai/citation-formatter | Guardrailed Claude guidance |
| GET | /api/admin/pricing | Subject packages and prices (header `x-api-key`) |
| POST/PUT | /api/admin/pricing/subjects[/id] | Add a subject or update its package prices |

Demo, Basic, and Final package prices are stored in MongoDB and managed from the admin Pricing page. Computer Science thesis templates target 75-100 pages (Demo), 150-200 (Basic), and 250-300 (Final); bundled samples are 80, 175, and 275 pages. They include repository-grounded diagrams and clearly marked blank empirical-chart/evidence areas, not fabricated study results. Package prices use USD as the admin catalog's base and are displayed and charged in INR. Packages stay unavailable until enabled by an admin. Legacy calculator rates remain in `src/config/pricing.js`.

Both inquiry checkout and service orders use Cashfree Checkout. Cashfree's signed webhook at `/api/cashfree/webhook` confirms all payments.
