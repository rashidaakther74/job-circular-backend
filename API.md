# Bangladesh Job Circular Portal - REST API Documentation

**Base URL**: `/api/v1`  
**Protocol**: `HTTPS` / `HTTP` (JSON REST API)  
**Authentication**: Bearer JWT (`Authorization: Bearer <access_token>`) & HttpOnly Refresh Cookie (`jid`)

---

## 1. Response Standards

### 1.1 Success Response Single Item
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {
    "id": "c1618685-94be-4f65-8b17-761a293ceba0",
    "title": "Assistant Director (General)"
  }
}
```

### 1.2 Paginated List Response
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 140,
    "totalPages": 7
  }
}
```

### 1.3 Error Response
```json
{
  "success": false,
  "message": "Resource not found"
}
```

### 1.4 Validation Error Response (HTTP 422)
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "email": "Please provide a valid email address",
    "applicationStart": "Application start date cannot be after the deadline date"
  }
}
```

---

## 2. Health Check

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Service uptime and status check |
| `GET` | `/health/db` | Public | Live PostgreSQL connectivity check |

---

## 3. Authentication API (`/api/v1/auth`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/send-registration-otp` | Public (Rate Limited & 60s cooldown) | Send 6-digit email verification OTP prior to registration |
| `POST` | `/api/v1/auth/verify-registration-otp` | Public (Rate Limited & lockout) | Verify 6-digit OTP and receive registration token |
| `POST` | `/api/v1/auth/register` | Public (Rate Limited & Verification Guard) | Complete registration (requires email verified with OTP) |
| `POST` | `/api/v1/auth/login` | Public (Rate Limited) | Login with email & password |
| `POST` | `/api/v1/auth/refresh` | Public | Rotate refresh token and get fresh access token |
| `POST` | `/api/v1/auth/logout` | Public | Revoke refresh token and clear cookie |
| `POST` | `/api/v1/auth/forgot-password` | Public (Rate Limited) | Send 6-digit OTP for password reset |
| `POST` | `/api/v1/auth/verify-otp` | Public (Rate Limited) | Verify OTP for password reset or registration |
| `POST` | `/api/v1/auth/reset-password` | Public (Rate Limited) | Reset account password using verified token |
| `GET` | `/api/v1/auth/me` | Authenticated | Get current authenticated user details |

### `POST /api/v1/auth/register`
**Body:**
```json
{
  "name": "Rahim Ahmed",
  "email": "rahim@example.com",
  "password": "SecurePassword123!"
}
```
**Response (201 Created):**
```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "user": {
      "id": "a988d407-3a1b-410d-8526-0e9e2b10287f",
      "name": "Rahim Ahmed",
      "email": "rahim@example.com",
      "role": "USER",
      "image": null,
      "createdAt": "2026-09-30T06:00:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

## 4. Public Jobs API (`/api/v1/jobs`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/jobs` | Public | Filtered search & pagination for published jobs |
| `GET` | `/api/v1/jobs/:slug` | Public | Get single published job by slug or ID |
| `GET` | `/api/v1/jobs/:id/related` | Public | Get related published job circulars |
| `POST` | `/api/v1/jobs/:jobId/bookmark` | Authenticated | Bookmark/save a job |
| `DELETE` | `/api/v1/jobs/:jobId/bookmark` | Authenticated | Remove job bookmark |

### Query Parameters for `GET /api/v1/jobs`
- `search` (string): Search in title, description, requirements, organization
- `category` (string): Category slug (e.g. `government`, `bank`, `it-software`)
- `categories` (string): Comma-separated category slugs
- `education` (string): Education level slug (e.g. `bachelor`, `masters`, `diploma`)
- `location` (string): Location slug (e.g. `dhaka`, `chattogram`, `remote`)
- `organization` (string): Organization slug (e.g. `bangladesh-bank`)
- `experience` (string): Experience keyword filter
- `featured` (boolean): `true` or `false`
- `sort` (string): `newest` (default), `oldest`, `deadline`, `salary`
- `page` (number): Page number (default `1`)
- `limit` (number): Items per page (default `20`, max `100`)

### Job Availability Status Calculation
Each job contains dynamic computed fields:
- `availabilityStatus`: `OPEN`, `CLOSING_SOON` (within 3 days), `EXPIRED` (past deadline), `CLOSED`, `CANCELLED`
- `isClosingSoon`: `true` | `false`
- `isSaved`: `true` | `false` (if user is authenticated)

---

## 5. Taxonomies & Directory API

### 5.1 Categories (`/api/v1/categories`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/categories` | Public | List all categories with published job count |
| `GET` | `/api/v1/categories/:slug` | Public | Get category details by slug |

### 5.2 Organizations (`/api/v1/organizations`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/organizations` | Public | List organizations with published job count |
| `GET` | `/api/v1/organizations/:slug` | Public | Get organization details by slug |
| `GET` | `/api/v1/organizations/:slug/jobs` | Public | List published jobs for organization |

### 5.3 Education Levels (`/api/v1/education-levels`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/education-levels` | Public | List all education levels |

### 5.4 Locations (`/api/v1/locations`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/locations` | Public | List all divisional and regional locations |

---

## 6. User Profile & Personal Application Tracker

### 6.1 Profile (`/api/v1/users`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/users/me` | Authenticated | Get current profile |
| `PATCH` | `/api/v1/users/me` | Authenticated | Update name or profile image |
| `GET` | `/api/v1/users/me/saved-jobs`| Authenticated | Get user's bookmarked circulars |
| `GET` | `/api/v1/users/me/applications`| Authenticated | Get user's tracked job applications |

### 6.2 Application Tracker (`/api/v1/applications`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/applications` | Authenticated | List all tracked jobs for current user |
| `POST` | `/api/v1/applications` | Authenticated | Add a job to personal application tracker |
| `GET` | `/api/v1/applications/:id` | Authenticated | Get single tracker record (owner only) |
| `PATCH` | `/api/v1/applications/:id` | Authenticated | Update status (`APPLIED`, `EXAM_SCHEDULED`, etc.), notes, exam date |
| `DELETE` | `/api/v1/applications/:id` | Authenticated | Remove from tracker |

**Allowed Tracker Statuses**:
`SAVED`, `APPLIED`, `EXAM_SCHEDULED`, `EXAM_COMPLETED`, `RESULT_PUBLISHED`, `SELECTED`, `REJECTED`

---

## 7. Administrative API (`/api/v1/admin`)

*Requires role `ADMIN` or `EDITOR`.*

### 7.1 Analytics Overview
| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/analytics/overview` | `ADMIN`, `EDITOR` | Platform metrics (users, jobs, views, bookmarks) |

### 7.2 Job Circular Management
| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/jobs` | `ADMIN`, `EDITOR` | List all jobs (DRAFT, PUBLISHED, CLOSED, CANCELLED) |
| `POST` | `/api/v1/admin/jobs` | `ADMIN`, `EDITOR` | Create new job with categories, education, locations |
| `GET` | `/api/v1/admin/jobs/:id` | `ADMIN`, `EDITOR` | Get detailed job circular |
| `PATCH` | `/api/v1/admin/jobs/:id` | `ADMIN`, `EDITOR` | Update job fields and relations |
| `DELETE`| `/api/v1/admin/jobs/:id` | `ADMIN` | Permanently delete job circular |
| `POST` | `/api/v1/admin/jobs/:id/publish` | `ADMIN`, `EDITOR` | Verify completeness & publish |
| `POST` | `/api/v1/admin/jobs/:id/unpublish` | `ADMIN`, `EDITOR` | Revert to DRAFT |
| `POST` | `/api/v1/admin/jobs/:id/close` | `ADMIN`, `EDITOR` | Mark as CLOSED |

### 7.3 Attachments
| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `POST` | `/api/v1/admin/jobs/:jobId/attachments` | `ADMIN`, `EDITOR` | Add attachment metadata (`CIRCULAR`, `IMAGE`, `NOTICE`) |
| `DELETE`| `/api/v1/admin/jobs/:jobId/attachments/:attachmentId` | `ADMIN`, `EDITOR` | Delete attachment |

### 7.4 Taxonomies Administration
| Resource | POST (Create) | PATCH (Update) | DELETE (Admin Only) |
|---|---|---|---|
| Categories | `/api/v1/admin/categories` | `/api/v1/admin/categories/:id` | `/api/v1/admin/categories/:id` |
| Organizations | `/api/v1/admin/organizations` | `/api/v1/admin/organizations/:id` | `/api/v1/admin/organizations/:id` |
| Education | `/api/v1/admin/education-levels` | `/api/v1/admin/education-levels/:id` | `/api/v1/admin/education-levels/:id` |
| Locations | `/api/v1/admin/locations` | `/api/v1/admin/locations/:id` | `/api/v1/admin/locations/:id` |

### 7.5 User Administration (`ADMIN` Only)
| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/users` | `ADMIN` | List platform users with pagination |
| `GET` | `/api/v1/admin/users/:id` | `ADMIN` | Get user details |
| `PATCH` | `/api/v1/admin/users/:id/role` | `ADMIN` | Change role (`USER`, `EDITOR`, `ADMIN`) with last-admin guard |
| `PATCH` | `/api/v1/admin/users/:id/status` | `ADMIN` | Activate/deactivate user and revoke sessions |
