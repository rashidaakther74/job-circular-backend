# Bangladesh Job Circular / Job Information Portal - Backend API

An enterprise-ready, standalone Node.js, Express, TypeScript, and PostgreSQL backend architecture designed specifically for a Bangladesh Job Circular & Information Portal.

---

## 🚀 Key Features

- **Decoupled REST API (`/api/v1`)**: Ready for Next.js web frontend, mobile applications, and admin panels.
- **Relational Data Modeling (Prisma + PostgreSQL)**: Strict constraints, composite junction tables, cascading rules, and database indexes.
- **Dual-Token Authentication (JWT + Refresh Tokens)**: Short-lived access tokens (15m), HttpOnly refresh token cookies (30d), token rotation, and instant session revocation.
- **Role-Based Access Control (RBAC)**: `USER`, `EDITOR`, `ADMIN` with administrative lockout safety.
- **Real-Time Dynamic Deadline Engine**: Bangladesh Timezone (Asia/Dhaka) aware status calculation (`OPEN`, `CLOSING_SOON`, `EXPIRED`, `CLOSED`, `CANCELLED`).
- **Personal Application Tracker**: Separate personal job application tracking system with notes, exam dates, and stages.
- **File Storage Abstraction**: Local storage fallback with seamless Cloudflare R2 / AWS S3 integration.
- **Audit Logging**: Comprehensive admin activity tracking for transparency and security.
- **Privacy-Compliant Analytics**: Hashed IP job view tracking and platform statistics aggregation.
- **Zero-Frontend Purity**: Standalone JSON API with zero frontend coupling.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| **Node.js & Express.js** | High-throughput web server and API routing |
| **TypeScript (Strict mode)** | End-to-end type safety and compile-time verification |
| **PostgreSQL & Prisma ORM** | Relational persistence, migrations, and indexing |
| **Zod** | Runtime schema validation for requests and environment variables |
| **JWT & bcryptjs** | Stateless bearer authentication and password hashing |
| **Helmet & CORS** | HTTP security headers and cross-origin protection |
| **express-rate-limit** | Protection against brute-force and scraping |
| **Vitest** | Unit and integration test suite |

---

## ⚙️ Quick Start

### 1. Prerequisites
- Node.js `v18+` or `v20+` (tested with v24)
- PostgreSQL database (or Neon serverless PostgreSQL)

### 2. Environment Configuration
Copy `.env.example` to `.env` and configure your credentials:
```bash
cp .env.example .env
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Database Migration & Seeding
```bash
# Push schema to database
npm run prisma:push

# Generate Prisma client
npm run prisma:generate

# Seed initial admin, categories, locations, education levels, and sample jobs
npm run prisma:seed
```

### 5. Start Development Server
```bash
npm run dev
```
API will start on `http://localhost:5000`.

---

## 📋 Available NPM Scripts

| Script | Command | Description |
|---|---|---|
| `npm run dev` | `tsx watch src/server.ts` | Start development server with live reload |
| `npm run build` | `tsc` | Compile TypeScript to JavaScript in `dist/` |
| `npm run start` | `node dist/server.js` | Run compiled production build |
| `npm run typecheck`| `tsc --noEmit` | Check TypeScript types strictly |
| `npm run test` | `vitest run` | Run automated test suite |
| `npm run prisma:generate` | `prisma generate` | Generate Prisma client bindings |
| `npm run prisma:push` | `prisma db push` | Sync schema with live database |
| `npm run prisma:seed` | `tsx prisma/seed.ts` | Seed database with initial data |

---

## 📖 Documentation
- For full API specifications and endpoints, see [API.md](file:///d:/coding/work/job%20circular/job-circular-publishing-backend/API.md).
- For architectural breakdown and flow diagrams, see [ARCHITECTURE.md](file:///d:/coding/work/job%20circular/job-circular-publishing-backend/ARCHITECTURE.md).
