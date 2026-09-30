# Bangladesh Job Circular Portal - Backend Architecture

## 1. Architectural Overview

The backend is built as a **High-Performance Modular Monolith** using **Node.js, Express.js, TypeScript, PostgreSQL, and Prisma ORM**. It is strictly decoupled from any frontend technology and exposes a versioned REST API (`/api/v1`) ready to serve web clients (Next.js), native/cross-platform mobile applications (React Native, Flutter, Android/iOS), and administrative dashboards.

```
+---------------------------------------------------------------------------------+
|                                CLIENTS                                          |
|   Next.js Web Frontend   |   Flutter / Mobile App   |   Admin Dashboard         |
+---------------------------------------------------------------------------------+
                                      | (HTTPS / JSON)
                                      v
+---------------------------------------------------------------------------------+
|                       REVERSE PROXY & SECURITY LAYER                            |
|                 Nginx (SSL Termination, Gzip, DDoS Mitigations)                 |
+---------------------------------------------------------------------------------+
                                      | (Reverse Proxy to Port 5000)
                                      v
+---------------------------------------------------------------------------------+
|                           EXPRESS API APPLICATION                               |
|                                                                                 |
|  [Security Middleware]  --> Helmet, CORS, Express-Rate-Limit, Cookie-Parser     |
|  [Routing Layer]        --> /api/v1 (Auth, Jobs, Categories, Orgs, Users, Admin)|
|  [Validation Layer]     --> Zod Middleware (Body, Params, Query)                |
|  [Auth & Role Guard]    --> JWT Access Verification, RBAC (ADMIN, EDITOR, USER) |
|  [Controller Layer]     --> Thin Request/Response Handlers                      |
|  [Service Layer]        --> Pure Business Logic, Transactions, Timezone/Deadline|
|  [Prisma ORM Layer]     --> Data Mapping, Singleton Connection Pooling          |
|  [Storage Abstraction]  --> Local File System / Cloudflare R2 / AWS S3 Adapter  |
+---------------------------------------------------------------------------------+
                                      |
                                      v
+---------------------------------------------------------------------------------+
|                       PERSISTENCE LAYER (PostgreSQL)                            |
|             Users, RefreshTokens, Jobs, Organizations, Taxonomies,              |
|             SavedJobs, ApplicationTracker, JobViews, AuditLogs                  |
+---------------------------------------------------------------------------------+
```

---

## 2. Directory Structure

```
.
├── prisma/
│   ├── schema.prisma          # PostgreSQL relational schema and indexing
│   └── seed.ts                # Production & development seeding script
├── src/
│   ├── config/
│   │   ├── env.ts             # Zod-validated environment configuration
│   │   ├── database.ts        # Singleton PrismaClient with graceful lifecycle
│   │   └── storage.ts         # Storage abstraction (Local disk / S3 / R2)
│   ├── controllers/           # Thin controllers (Request -> Service -> Response)
│   │   ├── admin.controller.ts
│   │   ├── analytics.controller.ts
│   │   ├── application.controller.ts
│   │   ├── auth.controller.ts
│   │   ├── bookmark.controller.ts
│   │   ├── category.controller.ts
│   │   ├── education.controller.ts
│   │   ├── job.controller.ts
│   │   ├── location.controller.ts
│   │   ├── organization.controller.ts
│   │   └── user.controller.ts
│   ├── middleware/            # Interceptors and guards
│   │   ├── auth.middleware.ts # JWT token validation & req.user attachment
│   │   ├── error.middleware.ts# Centralized error handler & Prisma translation
│   │   ├── not-found.middleware.ts
│   │   ├── rate-limit.middleware.ts
│   │   ├── role.middleware.ts # Role-based access control (RBAC)
│   │   └── validate.middleware.ts # Zod request validator
│   ├── routes/                # Route definitions mounted under /api/v1
│   │   ├── admin.routes.ts
│   │   ├── application.routes.ts
│   │   ├── auth.routes.ts
│   │   ├── bookmark.routes.ts
│   │   ├── category.routes.ts
│   │   ├── education.routes.ts
│   │   ├── index.ts           # Master /api/v1 router
│   │   ├── job.routes.ts
│   │   ├── location.routes.ts
│   │   ├── organization.routes.ts
│   │   └── user.routes.ts
│   ├── services/              # Domain logic & Prisma operations
│   │   ├── admin.service.ts
│   │   ├── analytics.service.ts
│   │   ├── application.service.ts
│   │   ├── audit.service.ts
│   │   ├── auth.service.ts
│   │   ├── bookmark.service.ts
│   │   ├── category.service.ts
│   │   ├── education.service.ts
│   │   ├── job.service.ts
│   │   ├── location.service.ts
│   │   ├── organization.service.ts
│   │   └── user.service.ts
│   ├── types/                 # Shared TypeScript interfaces & declarations
│   │   ├── express.d.ts
│   │   └── index.ts
│   ├── utils/                 # Pure helper functions
│   │   ├── deadline.ts        # Dynamic deadline & Bangladesh timezone calculation
│   │   ├── errors.ts          # Custom AppError hierarchy
│   │   ├── jwt.ts             # JWT token helpers
│   │   ├── pagination.ts      # Pagination bounds and formatting
│   │   ├── response.ts        # Uniform JSON response structures
│   │   ├── slug.ts            # Unicode-safe slug generator
│   │   └── url.ts             # URL validation & IP hashing
│   ├── app.ts                 # Express application factory
│   └── server.ts              # HTTP listener & process lifecycle
├── tests/                     # Vitest unit and integration tests
├── .env.example               # Template environment configuration
├── API.md                     # Comprehensive REST API specifications
├── ARCHITECTURE.md            # Architecture documentation
├── package.json
├── tsconfig.json
└── README.md
```

---

## 3. Request Lifecycle

```
Incoming HTTP Request
       │
       ▼
[app.use(helmet())]  ──► Enforce security headers
       │
       ▼
[app.use(cors())]    ──► Validate client origin against FRONTEND_URL
       │
       ▼
[app.use(rateLimit)] ──► Prevent brute-force / DDoS attacks
       │
       ▼
[validate(schema)]   ──► Parse and validate req.body, req.query, req.params with Zod
       │                 └── If invalid: throw ValidationError (422)
       ▼
[authenticate]       ──► Extract Bearer JWT, verify signature, load active user
       │                 └── If invalid: throw UnauthorizedError (401)
       ▼
[requireRole(...)]   ──► Check user role permissions
       │                 └── If unauthorized: throw ForbiddenError (403)
       ▼
[Controller]         ──► Extract clean inputs, invoke corresponding service method
       │
       ▼
[Service]            ──► Execute business logic, deadline computations, Prisma queries
       │
       ▼
[sendSuccess / sendPaginated] ──► Output standardized JSON envelope to client
       │
   (On Error)
       ▼
[errorHandler]       ──► Catch AppError, Prisma exceptions, mask secrets, format error JSON
```

---

## 4. Authentication & Token Lifecycle

The authentication system employs a **dual-token architecture with secure token rotation and revocation**:

1. **Access Token**: Short-lived (15 minutes), passed via `Authorization: Bearer <token>` header. Contains `{ userId, email, role, name }`.
2. **Refresh Token**: Long-lived (30 days), stored in an `HttpOnly`, `SameSite=Strict`, `Secure` cookie named `jid`.
3. **Database Token Session**: SHA-256 hashed refresh tokens are tracked in the `RefreshToken` table.
4. **Token Rotation**: Each refresh request revokes the old refresh token and issues a new access/refresh pair. If a revoked token is used, all user sessions are immediately invalidated to neutralize replay attacks.

```
+--------+                    +--------------+                  +---------------+
| Client |                    | Express Auth |                  | PostgreSQL DB |
+--------+                    +--------------+                  +---------------+
    |                                |                                  |
    | 1. POST /api/v1/auth/login     |                                  |
    |------------------------------->|                                  |
    |                                | 2. Validate passwordHash         |
    |                                |--------------------------------->|
    |                                | 3. Generate Access + Refresh JWT |
    |                                | 4. Store hashed refresh token    |
    |                                |--------------------------------->|
    | 5. Return AccessToken + Cookie |                                  |
    |<-------------------------------|                                  |
    |                                |                                  |
    | 6. API Request (Bearer Token)  |                                  |
    |------------------------------->| 7. Authenticate & execute        |
    |                                |                                  |
    | 8. POST /api/v1/auth/refresh   |                                  |
    |------------------------------->| 9. Validate & Revoke old token   |
    |                                | 10. Issue & store new rotated    |
    | 11. New AccessToken + Cookie   |--------------------------------->|
    |<-------------------------------|                                  |
```

---

## 5. Domain Logic & Deadline Calculation

Unlike simplistic portals, **`CLOSING_SOON` is never stored in the database** to avoid stale state. Instead, it is computed in real time using Bangladesh Time (Asia/Dhaka, UTC+6):

- `deadline <= now`: `EXPIRED`
- `deadline - now <= 3 days`: `CLOSING_SOON`
- `status == CLOSED`: `CLOSED`
- `status == CANCELLED`: `CANCELLED`
- `status == PUBLISHED` & future: `OPEN`

---

## 6. Relational Database Schema & Prisma Optimization

- **Composite Junction Tables**: `JobCategory`, `JobEducation`, and `JobLocation` use composite primary keys (`@@id([jobId, relationId])`) to prevent duplicate assignments while ensuring index-assisted relational filtering.
- **Privacy-Compliant Analytics**: `JobView` stores an HMAC-SHA256 salted hash of client IP addresses (`ipHash`) rather than raw IP addresses.
- **Audit Logging**: Sensitive mutations (creation, updates, deletions, publishing status changes, role modifications) trigger non-blocking records in `AuditLog`.

---

## 7. Storage Abstraction Layer

Files (PDF circular notifications, official notices, images) are kept separate from the PostgreSQL database:
- `IStorageService` provides a unified contract (`uploadFile`, `deleteFile`, `validateFile`).
- `LocalStorageService`: Writes to `/uploads` on disk during local development.
- `S3StorageService`: Ready for Cloudflare R2 or AWS S3 in production without modifying service or controller layers.
- Strict MIME type verification, file extension validation, and maximum size boundaries (10MB for PDF, 5MB for images). Executable extensions are prohibited.

---

## 8. Production Deployment Architecture

```
                                 [ Internet ]
                                      │
                                      ▼
                      [ Nginx Reverse Proxy / VPS ]
                      - SSL (Let's Encrypt / Certbot)
                      - Gzip & Brotli compression
                      - Static asset proxy /uploads
                      - Rate limiting & DDoS filters
                                      │
                                      ▼ (localhost:5000)
                     [ PM2 Process Manager / Node.js ]
                     - Cluster Mode (Workers per CPU core)
                     - Automatic restart on failure
                     - Zero-downtime rolling reload
                                      │
                                      ▼
                        [ PostgreSQL 15+ / Neon ]
                        - Connection Pooling
                        - Encrypted SSL connection
```
