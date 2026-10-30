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
| `POST` | `/api/v1/jobs/:jobId/bookmark` | Authenticated | Bookmark/save a job (Idempotent: returns existing if already saved) |
| `DELETE` | `/api/v1/jobs/:jobId/bookmark` | Authenticated | Remove job bookmark (Idempotent: returns success if already removed) |
| `POST` | `/api/v1/jobs/:jobId/bookmark/toggle` | Authenticated | Atomically toggle bookmark state (race-condition free) |
| `GET` | `/api/v1/jobs/:jobId/bookmark/status` | Authenticated | Get current bookmark state (`isBookmarked`, `savedAt`) |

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

### 6.1 Profile & Personalization (`/api/v1/users`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/users/me` | Authenticated | Get current profile |
| `PATCH` | `/api/v1/users/me` | Authenticated | Update name or profile image |
| `GET` | `/api/v1/users/me/saved-jobs`| Authenticated | Get user's bookmarked circulars (with `search`, `status` filter, and application tracker cross-reference) |
| `GET` | `/api/v1/users/me/applications`| Authenticated | Get user's tracked job applications |
| `GET` | `/api/v1/users/me/preferences` | Authenticated | Get user's preferred categories and keywords |
| `PUT` | `/api/v1/users/me/preferences` | Authenticated | Atomically replace preferred categories and keywords |
| `POST` | `/api/v1/users/me/keywords` | Authenticated | Add a single keyword to user preferences |
| `DELETE` | `/api/v1/users/me/keywords` | Authenticated | Remove a keyword from user preferences |
| `POST` | `/api/v1/users/me/categories/:categoryId` | Authenticated | Add a category to user preferences |
| `DELETE` | `/api/v1/users/me/categories/:categoryId` | Authenticated | Remove a category from user preferences |
| `GET` | `/api/v1/users/me/personalized-jobs` | Authenticated | Get personalized job feed matching user categories & keywords |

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

#### `POST /api/v1/applications` & `PATCH /api/v1/applications/:id` Payload Fields
| Field | Type | Description |
|---|---|---|
| `jobId` | String (UUID) | ID of the job circular (required for POST) |
| `status` | Enum | One of the allowed application statuses (default `SAVED`) |
| `applicationUsername` | String (max 150) | User ID / Roll Number / Registration ID on employer portal |
| `applicationPassword` | String (max 255) | External portal password (Encrypted at rest using AES-256-GCM) |
| `rollNumber` | String (max 150) | Exam roll / index number |
| `admitCardUrl` | String (URL) | Link to download the official admit card |
| `paymentTrxId` | String (max 150) | Payment transaction ID (e.g. bKash, Nagad, Teletalk SMS) |
| `notes` | String (max 3000) | Personal candidate diary notes |
| `examDate` | String (ISO 8601) | Scheduled exam/viva datetime |

*Note: For security, `applicationPassword` is encrypted using AES-256-GCM at rest in PostgreSQL, and decrypted only when requested by the authenticated owner.*

### 6.3 Preferences & Personalization Details
#### `PUT /api/v1/users/me/preferences` Payload
```json
{
  "categoryIds": ["c4a3b8d1-1234-5678-90ab-cdef12345678"],
  "keywords": ["Bank Job", "Officer", "BCS Cadre", "Software Engineer"]
}
```
*Keywords are automatically trimmed, excess spaces collapsed, and deduplicated case-insensitively.*

#### `POST /api/v1/users/me/keywords` & `DELETE /api/v1/users/me/keywords` Payload
```json
{
  "keyword": "Senior Developer"
}
```

#### `GET /api/v1/users/me/personalized-jobs` Response Format
```json
{
  "success": true,
  "message": "Personalized jobs retrieved successfully",
  "data": [
    {
      "id": "job-uuid",
      "title": "Senior Software Engineer",
      "organization": { "name": "Bangladesh Bank" },
      "availabilityStatus": "OPEN",
      "isClosingSoon": false,
      "isSaved": false,
      "categories": [ ... ]
    }
  ],
  "hasPreferences": true,
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 5,
    "totalPages": 1
  }
}
```
*If a user has not set any categories or keywords yet, `hasPreferences` will be `false`, and the latest active published jobs will be returned as discovery suggestions.*

### 6.4 Notifications & Web Push Alerts (`/api/v1/notifications`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/notifications/vapid-public-key` | Public | Get public VAPID key for browser push registration |
| `POST` | `/api/v1/notifications/push/subscribe` | Authenticated | Register or update browser push subscription |
| `POST` | `/api/v1/notifications/push/unsubscribe` | Authenticated | Unregister browser push subscription |
| `GET` | `/api/v1/notifications` | Authenticated | List in-app notifications (`page`, `limit`, `unreadOnly`) |
| `PATCH` | `/api/v1/notifications/read-all` | Authenticated | Mark all notifications as read |
| `PATCH` | `/api/v1/notifications/:id/read` | Authenticated | Mark single notification as read |

#### `POST /api/v1/notifications/push/subscribe` Payload
```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/...",
  "keys": {
    "p256dh": "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QT9P04q8ioNxW1ec31U3GTU2Bp-eukOjIbF35DmnoY",
    "auth": "tBHItJI5svbpez7KI4CCXg"
  },
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0"
}
```

#### `GET /api/v1/notifications` Response Format
```json
{
  "success": true,
  "message": "Notifications retrieved successfully",
  "data": [
    {
      "id": "notif-uuid",
      "title": "New Job Match: Senior Software Engineer",
      "message": "Bangladesh Bank has published \"Senior Software Engineer\" matching your preferences.",
      "type": "JOB_ALERT",
      "actionUrl": "/jobs/senior-software-engineer-123",
      "isRead": false,
      "createdAt": "2026-10-27T12:00:00.000Z",
      "job": {
        "id": "job-uuid",
        "title": "Senior Software Engineer",
        "slug": "senior-software-engineer-123",
        "organization": {
          "name": "Bangladesh Bank",
          "logo": "https://..."
        }
      }
    }
  ],
  "unreadCount": 3,
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 15,
    "totalPages": 1
  }
}
```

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

### 7.6 Rich Text Content Formatting & Enterprise XSS Sanitization Engine

Job circular content fields (`description`, `responsibilities`, `requirements`, `eligibility`, and `applicationProcess`) support HTML rich text formatting with automatic enterprise sanitization:

#### Supported HTML Tags & Attributes
- **Headings**: `<h1>`, `<h2>`, `<h3>`, `<h4>`, `<h5>`, `<h6>`
- **Blocks & Containers**: `<p>`, `<div>`, `<blockquote>`, `<pre>`, `<code>`, `<hr>`, `<br>`
- **Lists**: `<ul>`, `<ol>`, `<li>`
- **Typography & Formatting**: `<b>`, `<i>`, `<strong>`, `<em>`, `<u>`, `<s>`, `<strike>`, `<del>`, `<mark>`, `<small>`, `<sub>`, `<sup>`, `<span>`
- **Tables (Quota Breakdown, Pay Scales, Grade Distributions)**:
  - `<table>`, `<thead>`, `<tbody>`, `<tfoot>`, `<tr>`, `<th>`, `<td>`
  - Attributes: `border`, `cellpadding`, `cellspacing`, `colspan`, `rowspan`, `align`, `valign`, `class`
- **Hyperlinks**:
  - `<a>` with allowed schemes: `http`, `https`, `mailto`, `tel`
  - Anti-Tabnabbing & Anti-Phishing: `target="_blank"` and `rel="noopener noreferrer nofollow"` are automatically injected into all links.

#### Security & Quality Guarantees
1. **Stored XSS Elimination**: All `<script>`, `<iframe>`, `<style>`, `<embed>`, `<object>`, and inline event handlers (`onload`, `onerror`, `onclick`, `onmouseover`, etc.) are stripped completely.
2. **Pseudo-Scheme Blocking**: Pseudo-protocols like `javascript:` and `data:` in `href` attributes are automatically stripped.
3. **Control Character Stripping**: Invisible control bytes (`\u0000-\u0008`, `\u000B-\u000C`, `\u000E-\u001F`) are stripped before parsing to prevent parser evasion.
4. **Length Bounding**: Maximum 50,000 characters per rich text field. The `description` field is validated to ensure at least 10 characters remain after sanitization.
5. **Search Indexing & Match Cleanliness**: Search indexing and automated notification match algorithms strip HTML tags using `stripHtml` to prevent markup tags from causing false-positive user keyword matches.
6. **Bangla / Unicode Preserved**: Full UTF-8 support for Bengali circulars without encoding anomalies.
