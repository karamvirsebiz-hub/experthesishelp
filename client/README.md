# ScholarEdge (Next.js + JavaScript)

    npm install
    npm run dev      # http://localhost:3000
    npm run build && npm start

Edit contact details, prices and subjects in `lib/data.js`.

The admin app is maintained separately in the repository's `admin` directory and runs on
port 3001. Set `ADMIN_APP_URL` in the client environment to its public URL; requests to
the client app's `/admin` route redirect there.
