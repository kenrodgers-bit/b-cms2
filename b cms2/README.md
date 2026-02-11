# Lab Inventory Management System (MVP)

Deployment-ready monorepo for a hospital lab inventory system with:
- JWT auth and role-based access (`Admin`, `Staff`)
- Department-scoped inventory management
- Staff request + admin approval workflow (including partial approvals)
- Tamper-resistant audit logging
- PDF and Excel report exports
- Mobile-responsive React frontend
- Render deployment config (`render.yaml`)

## Project Structure

- `server` - Node.js + Express + Prisma + PostgreSQL
- `client` - React + Vite dashboard
- `render.yaml` - one-click Render blueprint

## Quick Start (Local)

1. Backend
```bash
cd server
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

2. Frontend
```bash
cd client
npm install
npm run dev
```

## First Admin Bootstrapping

Use:
- `POST /api/auth/register-admin`
- Header: `x-admin-init-key: <ADMIN_INIT_KEY>`

This route only works when no admin exists yet.

## Render Deployment

Push this repository, then create a new Render Blueprint service using `render.yaml`.
