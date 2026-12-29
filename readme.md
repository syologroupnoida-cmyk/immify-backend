# Immify backend

Express API for immigration services, vendor onboarding, leads, subscriptions and jobs. It uses Prisma with PostgreSQL.

## Local setup

Install Node.js with npm and create a dedicated local PostgreSQL database. From the repository root in PowerShell, run

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` before running migrations.

- Point `DATABASE_URL` at your local database. Set `PORT` to the port you want to use.
- Set separate random values of at least 32 characters each for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` and `JWT_RESET_SECRET`.
- Configure SMTP, the sender address, Google client ID and Cloudinary credentials. See [environment validation](src/config/env.js) for the full list.
- Use `PAYMENT_PROVIDER=STUB` for local payment testing.

Apply the committed migrations, generate the Prisma client and start the development server.

```powershell
npm run prisma:deploy
npm run prisma:generate
npm run dev
```

For a local super admin, fill in all five `SUPERADMIN_*` fields in `.env` and run `npm run seed:super-admin`. Use `npm start` to run the server without file watching.

## Verify the API

With the sample port of 5000, run this in a second PowerShell window.

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

Import the [Postman collection](docs/postman/Immify-API.postman_collection.json) and [local environment](docs/postman/Immify-API-Local.postman_environment.json). Select the environment and set `baseUrl` to match your server, including `/api/v1`. The exported environment uses port 6000.

Set `superAdminPassword` locally in Postman. Keep passwords and session tokens out of shared exports and Git.

See section 27 of the [complete project flow in Hinglish](docs/guides/IMMIFY_COMPLETE_PROJECT_FLOW_HINGLISH.md) for the testing order.
