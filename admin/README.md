# ScholarEdge Admin

The admin interface is a separate Next.js app and runs on port 3001:

```sh
Copy-Item .env.local.example .env.local
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` in `.env.local` to the server API URL when it is not `http://localhost:5000`.
Set `ADMIN_APP_URL` in the client deployment to this app's public URL so the client's
`/admin` route redirects to the separate admin app.

The admin app is self-contained in this directory; deploy it with `admin` as the Next.js
project root.

The Operations section includes order review, expert approvals, account role management,
payment analytics, private file downloads, and order conversations.
