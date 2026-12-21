# Deploying tax-manager to the VPS (MySQL)

The app now uses **MySQL** (via Sequelize) instead of MongoDB. It's deployed the same way the other apps on this VPS are: **PM2** running Next's standalone server, behind a shared **Nginx** config, with a **MySQL** database local to the box. There is no control panel involved — everything is plain Ubuntu, managed over SSH.

- Host: **OVH** VPS, login `ssh ubuntu@151.80.152.224` (user `ubuntu`, use `sudo` for system commands)

- Domain: `https://tax-manager.lughaty.cloud`
- VPS IP: `151.80.152.224`
- App port: `3004` (lughaty=3001, flexjob=3002, talker=3003 — already in use)
- App path on server: `/var/www/tax-manager`

## 1. DNS

Add an **A record** for `tax-manager.lughaty.cloud` → `151.80.152.224` wherever `lughaty.cloud`'s DNS is managed. Each subdomain here has its own A record and its own Let's Encrypt certificate (no wildcard), matching how `talker.lughaty.cloud` is set up.

## 2. Get the code onto the server

```bash
sudo mkdir -p /var/www && sudo chown ubuntu:ubuntu /var/www
cd /var/www
git clone https://github.com/NizarNaser/tax-manager.git tax-manager
cd tax-manager
```

## 3. MySQL database

```bash
sudo mysql -e "CREATE DATABASE tax_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
sudo mysql -e "CREATE USER 'tax_manager'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD_HERE';"
sudo mysql -e "GRANT ALL PRIVILEGES ON tax_manager.* TO 'tax_manager'@'localhost'; FLUSH PRIVILEGES;"
# keep the password in .env only (step 4)
```

(Same naming convention as the other apps on this box: database and user both named after the app, no account prefix.)

Tables are created automatically on first connection (`sequelize.sync()` in [lib/db.js](lib/db.js)), then the data migrations in [lib/migrations.js](lib/migrations.js) run once. Do not import [database/legacy_schema_v1.sql](database/legacy_schema_v1.sql): it is the old v1 schema, kept only for the migration test.

## 4. `.env`

Create `/var/www/tax-manager/.env`:

```
NEXTAUTH_URL=https://tax-manager.lughaty.cloud
CLOAPP_BASE_URL=https://tax-manager.lughaty.cloud
NEXTAUTH_SECRET=<openssl rand -base64 32>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
MAIL_DB=...

DB_HOST=localhost
DB_PORT=3306
DB_NAME=tax_manager
DB_USER=tax_manager
DB_PASSWORD=<same password as step 3>

PORT=3004
UPLOADS_DIR=/var/www/tax-manager/uploads

# Impressum / Datenschutz (see .env.example for the full list)
OPERATOR_NAME=...
OPERATOR_STREET=...
OPERATOR_ZIP_CITY=...
OPERATOR_COUNTRY=Deutschland
OPERATOR_EMAIL=...
OPERATOR_PHONE=...
OPERATOR_CONTENT_RESPONSIBLE=...
HOSTING_PROVIDER=OVH SAS, 2 rue Kellermann, 59100 Roubaix, Frankreich
HOSTING_LOCATION=...
PRIVACY_UPDATED=...
```

Check the legal fields with `npm run check:legal` (exits with an error and lists missing fields).

`PORT` and `UPLOADS_DIR` matter specifically for this deployment style — see the Notes section below.

In Google Cloud Console, add `https://tax-manager.lughaty.cloud/api/auth/callback/google` as an authorized redirect URI for this OAuth client.

## 5. Install, build, start

```bash
npm ci
npm run build
```

`npm run build` automatically finishes the standalone bundle too (`postbuild` in `package.json` copies `public/` and `.next/static/` into `.next/standalone/`) — no separate manual copy step.

```bash
pm2 start .next/standalone/server.js \
  --name tax-manager \
  --cwd /var/www/tax-manager \
  --node-args="--env-file=/var/www/tax-manager/.env --dns-result-order=ipv4first"
pm2 save
```

(Same invocation style as the `lughaty` process — `pm2 show lughaty` to compare.)

`--dns-result-order=ipv4first` is required: this VPS's IPv6 range gets `403 Forbidden` from `googleapis.com`, which breaks Google sign-in (`OAUTH_CALLBACK_ERROR ... 403` in `pm2 logs`).

## 6. Nginx

Add a server block to `/etc/nginx/sites-available/apps.conf` (the same file every other app's block lives in), modeled on the `talker.lughaty.cloud` block already there:

```nginx
server { server_name tax-manager.lughaty.cloud; client_max_body_size 25m; location / { proxy_pass http://127.0.0.1:3004; include /etc/nginx/proxy_common.conf; } }
```

Then:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

`nginx -t` first, always — `reload` (not `restart`) so the other sites on this box aren't disrupted.

## 7. SSL

Once DNS has propagated:

```bash
sudo certbot --nginx -d tax-manager.lughaty.cloud
```

Certbot rewrites the block added in step 6 to add the `listen 443 ssl` lines and the matching HTTP→HTTPS redirect block, same as it did for the other domains.

## 8. Redeploying updates

**Always back up first** (database + uploads):

```bash
sudo mysqldump --single-transaction tax_manager > ~/backup-tax_manager-$(date +%F-%H%M).sql
tar czf ~/backup-uploads-$(date +%F-%H%M).tgz -C /var/www/tax-manager uploads
```

```bash
cd /var/www/tax-manager
git pull
npm ci
npm run build
pm2 restart tax-manager
```

## Notes

- **Why `PORT` and `UPLOADS_DIR` are required, not optional**: Next's generated standalone server (`.next/standalone/server.js`) calls `process.chdir(__dirname)` on boot, so at runtime the process's cwd is always `.next/standalone` — regardless of PM2's `--cwd` setting. Since `next build` recreates `.next` (and therefore `.next/standalone`) from scratch on every deploy, anything written under a `process.cwd()`-relative path would be silently deleted on the next `npm run build`. `UPLOADS_DIR` in [lib/uploads.js](lib/uploads.js) points uploads at a fixed absolute path outside `.next` instead, so they survive redeploys. This was verified directly: uploaded a file, ran a full rebuild, confirmed the file and its serving URL still worked afterward.
- MongoDB is no longer used; `MONGO_URI` has been removed.
- **Image storage**: invoice images and company logos are no longer sent to Cloudinary. They're decoded from the base64 upload and checked (magic bytes, size, images re-encoded with sharp) and written to `UPLOADS_DIR/<companyId>/<kind>/<uuid>` ([lib/uploads.js](lib/uploads.js)), then served back through [app/api/uploads/[...path]/route.js](app/api/uploads/[...path]/route.js) (deliberately not through Next's static `/public` handling — see the note above on why that would break under standalone output). Back up `UPLOADS_DIR` along with the database.
- **Upgrade from v1 (single user) to v2 (companies, GoBD)**: on the first start after the update, migration `001_legacy_single_user_to_companies` converts the old `Invoices`/`Settings` tables into users, companies, memberships and bookings (amounts → integer cents), and renames the old tables to `Legacy_Invoices` / `Legacy_Settings` (kept, not deleted). Migrated companies are flagged "needs review": the owner must complete the company profile (legal form, tax number, address) before issuing invoices. Migrated bookings carry `legacy = true` and no VAT rate, because v1 stored only gross amounts.
