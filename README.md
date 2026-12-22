# GradStudio

This file dedicate to running the project.

Photo-studio booking site: React front end (`client/`) and Express + PostgreSQL back end (`server/`).
Needs Node 22 and PostgreSQL 16 (or Docker for the database).

## 1. Database

Create PostgreSQL using docker. This is a requirement to run the backend.

```sh
docker compose -f server/docker-compose.dev.yml up -d
```

You can use your own by the way.

## 2. Server

```sh
cd server
cp .env.example .env      # then edit .env: DATABASE_URL and JWT_SECRET (a long random value)
npm ci --ignore-scripts
npm run seed              # tables and starting data; safe to run again
npm start                 # http://localhost:3001
```

For JWT_SECRET, you can use `openssl rand -hex 32 ` to get one.

The VNPay settings (`VNP_*`) and the mail settings (`SMTP_*`) are in `.env` too. Without the VNPay settings, payments answer 503 and everything else works.

Other commands in `server/`:

```sh
npm test                  # needs an EMPTY database
npm run reminders         # send due reminder e-mails once
npm run scan:history      # look for secrets in every commit
```

## 3. Client

```sh
cd client
npm ci --ignore-scripts
npm run dev               # http://localhost:5173, /api goes to the server on 3001
npm run build             # rebuilds client/dist (commit it)
npx vite preview          # serves the build at http://localhost:4173
```

## 4. Demo accounts

| Account | Role | E-mail | Password |
|---|---|---|---|
| linh | customer | linh@gradstudio.test | linh-demo |
| thao | admin | thao@gradstudio.test | thao-demo |
| mai | staff (make-up) | mai@gradstudio.test | mai-demo |
| tuan | staff (photographer) | tuan@gradstudio.test | tuan-demo |
| superadmin | superadmin | superadmin@gradstudio.test | superadmin-demo |

## 5. Checks

```sh
bash server/scripts/check-contract.sh   # each docs/api file, each on a fresh seed
bash tools/check-dist.sh                # client/dist matches client/src
```

## 6. Before zipping

This is WIP

Use an empty database, then:

```sh
export DATABASE_URL="postgres://USER:PASSWORD@localhost:PORT/gradstudio_check"
export JWT_SECRET="$(openssl rand -hex 32)"
bash tools/pre-zip.sh                    # runs every check, stops at the first problem
bash tools/pre-zip.sh <StudentID> <total>   # same, then makes ../<StudentID>_<total>.zip
```

More detail: `BACKEND.md` (server), `FRONTEND.md` (client), `docs/api/` (the contract).