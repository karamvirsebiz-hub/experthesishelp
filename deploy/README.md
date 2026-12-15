# Hostinger VPS deployment

This deployment targets Ubuntu 24.04, with the client, admin app, and API on one VPS:

| Service | Public URL | Local port |
| --- | --- | ---: |
| Client | `https://expertthesishelp.com` | 3000 |
| Admin | `https://expertthesishelpadmin.com` | 3001 |
| API | `https://api.expertthesishelp.com` | 5000 |

The browser sends API requests through each frontend's `/gateway` rewrite. This keeps
refresh cookies first-party on both separate frontend domains; the API hostname remains
available for webhooks and direct server checks.

## 1. Prepare the VPS

Point DNS A records for all three hostnames to the VPS IPv4 address. Install Node.js 20
LTS, Nginx, Certbot, and PM2, then allow SSH and HTTP/HTTPS in the VPS firewall. Keep
ports 3000, 3001, 5000, and MongoDB's port private.

Clone the repository to `/var/www/scholaredge` and run the following in each app folder:

```bash
cd /var/www/scholaredge/server && npm ci
cd /var/www/scholaredge/client && npm ci
cd /var/www/scholaredge/admin && npm ci
```

## 2. Configure production environment

Create `server/.env` from `server/.env.example`; do not commit it. Set at least:

```dotenv
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/scholaredge
CLIENT_URL=https://expertthesishelp.com,https://expertthesishelpadmin.com
JWT_SECRET=<unique-random-secret-at-least-32-characters>
ADMIN_API_KEY=<unique-random-secret>
CASHFREE_ENV=production
CASHFREE_APP_ID=<production-app-id>
CASHFREE_SECRET_KEY=<production-secret>
```

Use a managed MongoDB URI if MongoDB is not installed on the VPS. Configure the
Cloudinary values for private order files and provider keys only if those features are
enabled. Keep `.env` readable only by the deployment user.

Create `client/.env.production.local`:

```dotenv
NEXT_PUBLIC_API_URL=/gateway
API_PROXY_URL=http://127.0.0.1:5000
ADMIN_APP_URL=https://expertthesishelpadmin.com
```

Create `admin/.env.production.local`:

```dotenv
NEXT_PUBLIC_API_URL=/gateway
API_PROXY_URL=http://127.0.0.1:5000
```

`NEXT_PUBLIC_API_URL` and `ADMIN_APP_URL` are included in the frontend build, so create
these files before building. Then build both frontend apps with a clean production output:

```bash
cd /var/www/scholaredge/client && rm -rf .next && npm run build
cd /var/www/scholaredge/admin && rm -rf .next && npm run build
```

## 3. Start the three services

From the repository root:

```bash
cd /var/www/scholaredge
pm2 start deploy/ecosystem.config.cjs --env production
pm2 save
pm2 startup
```

Run the command printed by `pm2 startup` to enable restart-on-boot. Check all three with
`pm2 status` and verify `curl http://127.0.0.1:5000/api/health` returns `{"ok":true}`.
The PM2 process names are `hme-api`, `hme-client`, and `hme-admin`.

## 4. Configure Nginx and HTTPS

Install the included site config and verify it:

```bash
sudo ln -s /var/www/scholaredge/deploy/nginx/scholaredge.conf /etc/nginx/sites-available/scholaredge
sudo ln -s /etc/nginx/sites-available/scholaredge /etc/nginx/sites-enabled/scholaredge
sudo nginx -t
sudo systemctl reload nginx
```

Issue certificates and enable HTTPS redirects:

```bash
sudo certbot --nginx --redirect \
  -d expertthesishelp.com \
  -d expertthesishelpadmin.com \
  -d api.expertthesishelp.com
```

After DNS and HTTPS are active, set the Cashfree production webhook to
`https://api.expertthesishelp.com/api/cashfree/webhook` and whitelist the client domain in
Cashfree. Confirm the client, admin login/session refresh, API health endpoint, checkout,
and webhook before announcing the deployment.

## Updating the deployment

Pull the release, run `npm ci` in the changed app(s), rebuild changed frontend apps, then
reload the existing `hme-*` processes with
`pm2 startOrReload deploy/ecosystem.config.cjs --env production --update-env`. Remove any
obsolete `scholaredge-*` processes only after confirming the `hme-*` apps are healthy.
Keep production `.env` files and generated `.next` build output out of source control.
