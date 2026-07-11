# 💰 Personal Finance App

A production-ready, full-stack personal finance platform built with Node.js, Swift/SwiftUI, and Kotlin/Jetpack Compose. Every feature — from real bank connections via Plaid to TOTP multi-factor authentication — is implemented end-to-end across a REST API backend and native clients for both iOS and Android.

---

## 🎯 Project Purpose

This project was built to demonstrate full-stack, cross-platform mobile engineering at a professional level:

- **Monorepo structure** — backend, iOS, and Android live side-by-side with a shared API contract, making it easy to keep clients in sync with server changes
- **Real banking integration** — Plaid's transaction sync API is implemented with delta cursor paging, institution branding, and automatic background refresh every 6 hours
- **Security-first** — short-lived JWT access tokens (15 min) with refresh token rotation, bcrypt password hashing (cost 12), TOTP multi-factor auth with QR enrollment, iOS Keychain / Android EncryptedSharedPreferences for token storage, and a full immutable audit log
- **Native mobile UX** — SwiftUI on iOS with `async/await` and actor-based networking; Jetpack Compose on Android with Hilt DI, StateFlow, and Material 3
- **Background intelligence** — four scheduled jobs handle Plaid syncing, recurring transaction creation, daily net-worth snapshots, and budget alert emails without any user action
- **Data model depth** — 19 Prisma models covering everything from hierarchical categories and split transactions to export jobs and configurable alert thresholds

This is the kind of platform that powers apps like Mint, YNAB, and Monarch Money.

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Client Applications                       │
│                                                             │
│   ┌──────────────────────┐   ┌──────────────────────────┐  │
│   │    iOS (SwiftUI)     │   │  Android (Jetpack Compose)│  │
│   │    Swift 5.9         │   │  Kotlin 1.9 + Hilt        │  │
│   │    URLSession actor  │   │  Retrofit + OkHttp        │  │
│   │    iOS Keychain      │   │  EncryptedSharedPrefs     │  │
│   └──────────┬───────────┘   └────────────┬─────────────┘  │
└──────────────┼──────────────────────────── ┼────────────────┘
               │  HTTPS  Bearer <JWT>        │
               └──────────────┬──────────────┘
                              ▼
        ┌─────────────────────────────────────────┐
        │          Node.js REST API (port 3000)    │
        │          Express 4 · TypeScript 5        │
        │                                          │
        │  Helmet · CORS · Rate Limiting (global   │
        │  100 req/15min + auth 20 req/15min)      │
        │                                          │
        │  ┌──────────────────────────────────┐   │
        │  │         Route Layer (7 modules)   │   │
        │  │  /auth  /users  /accounts         │   │
        │  │  /transactions  /budgets          │   │
        │  │  /goals  /analytics               │   │
        │  └──────────────┬───────────────────┘   │
        │                 │                        │
        │  ┌──────────────▼───────────────────┐   │
        │  │      Service / Controller Layer   │   │
        │  │  AuthController  AnalyticsService │   │
        │  │  PlaidService    EmailService     │   │
        │  │  AuditService                     │   │
        │  └──────────────┬───────────────────┘   │
        │                 │                        │
        │  ┌──────────────▼───────────────────┐   │
        │  │         Prisma ORM               │   │
        │  │    19 models · migrations        │   │
        │  └──────────────┬───────────────────┘   │
        └─────────────────┼───────────────────────┘
                          │
                          ▼
              ┌───────────────────────┐
              │  PostgreSQL 15        │
              │  (19-table schema)    │
              └───────────────────────┘

  Background Jobs (node-cron):
  ┌──────────────────┐  ┌────────────────────────┐
  │  Plaid Sync      │  │  Recurring Transactions │
  │  every 6 hours   │  │  daily 01:00            │
  └──────────────────┘  └────────────────────────┘
  ┌──────────────────┐  ┌────────────────────────┐
  │  Net Worth       │  │  Budget Alert Emails    │
  │  Snapshot 02:00  │  │  daily 09:00            │
  └──────────────────┘  └────────────────────────┘

  Third-party integrations:
  ┌─────────┐  ┌─────────┐  ┌──────────┐  ┌──────────────┐
  │  Plaid  │  │ Stripe  │  │ SMTP     │  │   S3-compat  │
  │  (bank  │  │(billing)│  │ (email   │  │  (receipt    │
  │  sync)  │  │         │  │  alerts) │  │  uploads)    │
  └─────────┘  └─────────┘  └──────────┘  └──────────────┘
```

---

## 📦 Platform Overview

| Platform | Language | UI Framework | Min Version | Architecture |
|----------|----------|--------------|-------------|--------------|
| Backend  | TypeScript 5 | Express 4 | Node.js 20 LTS | MVC · Prisma ORM |
| iOS | Swift 5.9 | SwiftUI | iOS 16 | MVVM · actor networking |
| Android | Kotlin 1.9 | Jetpack Compose + Material 3 | API 26 (Android 8.0) | MVVM · Hilt · StateFlow |

---

## ✅ Prerequisites

Before you start, make sure you have these installed:

| Tool | Version | Purpose | Install |
|------|---------|---------|---------|
| Node.js | 20 LTS | Run the backend | [nodejs.org](https://nodejs.org) |
| npm | 10+ | Package manager | Included with Node.js |
| PostgreSQL | 15+ | Primary database | [postgresql.org](https://postgresql.org) |
| Xcode | 15+ | Build and run the iOS app | Mac App Store |
| Android Studio | Iguana+ | Build and run the Android app | [developer.android.com](https://developer.android.com/studio) |
| Git | Any | Clone this repo | [git-scm.com](https://git-scm.com) |

> **Note:** Xcode is only needed for iOS and requires macOS. Android Studio works on macOS, Windows, and Linux.

---

## 🚀 Quick Start

### Step 1 — Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/personal-finance-app.git
cd personal-finance-app
```

### Step 2 — Set up the backend

```bash
cd backend

# Install all dependencies
npm install

# Copy the environment template and fill in your values
cp .env.example .env
```

Open `.env` in any text editor. The **minimum** values you must change to run locally:

```bash
# These two MUST be changed — use any random string of 32+ characters
JWT_ACCESS_SECRET=change_me_to_something_long_and_random_32plus
JWT_REFRESH_SECRET=change_me_to_something_different_32plus

# Point this at your local PostgreSQL instance
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/financeapp
```

Everything else (Plaid, Stripe, SMTP, S3) can remain as-is for local development — those integrations will simply be unavailable until you add real credentials.

### Step 3 — Run database migrations

```bash
# Generate the Prisma client from the schema
npm run prisma:generate

# Create all 19 tables in PostgreSQL
npm run prisma:migrate

# (Optional) Open Prisma Studio to browse your database in the browser
npm run prisma:studio
```

### Step 4 — Start the backend

```bash
npm run dev
```

The API will be running at `http://127.0.0.1:3000`. Verify with:

```bash
curl http://127.0.0.1:3000/health
# → {"status":"ok","timestamp":"..."}
```

### Step 5 — Run the iOS app

```bash
cd ios/FinanceApp
open FinanceApp.xcodeproj
```

- The base URL defaults to `http://127.0.0.1:3000/api` — no changes needed for simulator
- Select any iPhone simulator in the Xcode toolbar and press **⌘R**
- For a physical device on the same network, update `baseURL` in [`APIClient.swift`](ios/FinanceApp/FinanceApp/Services/APIClient.swift) to your machine's LAN IP

### Step 6 — Run the Android app

```bash
cd android
# Open in Android Studio → File → Open → select the android/ folder
# Click "Sync Project with Gradle Files"
# Then Run → Run 'app' (or Shift+F10)
```

- The base URL is set in [`NetworkModule.kt`](android/app/src/main/java/com/financeapp/di/NetworkModule.kt) as `http://127.0.0.1:3000/api/`
- For a physical device, change `127.0.0.1` to your machine's LAN IP (e.g. `192.168.1.x`)

---

## 🧪 Testing the API

Once the backend is running, try these example calls:

**Register a new account**
```bash
curl -X POST http://127.0.0.1:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "SecurePass123!",
    "firstName": "Alice",
    "lastName": "Smith"
  }'
```

**Log in and get tokens**
```bash
curl -X POST http://127.0.0.1:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "alice@example.com", "password": "SecurePass123!"}'
# Save the accessToken from the response as TOKEN=...
```

**Get your dashboard summary**
```bash
curl http://127.0.0.1:3000/api/analytics/dashboard \
  -H "Authorization: Bearer $TOKEN"
```

**Create a manual bank account**
```bash
curl -X POST http://127.0.0.1:3000/api/accounts \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Chase Checking", "type": "CHECKING", "balance": 2500.00, "currency": "USD"}'
```

**Add a transaction**
```bash
curl -X POST http://127.0.0.1:3000/api/transactions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accountId": "ACCOUNT_ID",
    "amount": 45.99,
    "date": "2024-06-01",
    "name": "Whole Foods Market",
    "type": "DEBIT"
  }'
```

**Create a monthly budget**
```bash
curl -X POST http://127.0.0.1:3000/api/budgets \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "June 2024",
    "period": "MONTHLY",
    "startDate": "2024-06-01",
    "items": [{"categoryId": "CATEGORY_ID", "allocated": 500.00}]
  }'
```

**Get spending by category**
```bash
curl "http://127.0.0.1:3000/api/analytics/spending-by-category?startDate=2024-06-01&endDate=2024-06-30" \
  -H "Authorization: Bearer $TOKEN"
```

---

## 🧑‍💻 Backend Scripts Reference

```bash
# Development (hot reload)
npm run dev

# Production build
npm run build && npm start

# Run tests
npm test

# Run tests with coverage report
npm run test:coverage

# Lint source files
npm run lint

# Auto-fix lint issues
npm run lint:fix

# Prisma commands
npm run prisma:generate   # Regenerate client after schema changes
npm run prisma:migrate    # Run pending migrations
npm run prisma:studio     # Open database browser at localhost:5555
```

---

## 📁 Project Structure

```
.
├── backend/                          # Node.js REST API
│   ├── prisma/
│   │   └── schema.prisma             # 19-model PostgreSQL schema
│   ├── src/
│   │   ├── config/                   # env validation, database, logger
│   │   ├── controllers/              # auth, user, account, transaction,
│   │   │                             # budget, goal, analytics, category
│   │   ├── middleware/               # JWT auth, error handler, validator
│   │   ├── routes/                   # 7 Express router modules
│   │   ├── services/                 # PlaidService, AnalyticsService,
│   │   │                             # EmailService, AuditService
│   │   ├── jobs/
│   │   │   └── scheduler.ts          # 4 node-cron background jobs
│   │   ├── utils/                    # AppError, jwt helpers, response utils
│   │   └── server.ts                 # Express app entry point
│   ├── .env.example                  # Environment variable template
│   ├── package.json
│   └── tsconfig.json
│
├── ios/                              # iOS app (Swift / SwiftUI)
│   └── FinanceApp/
│       └── FinanceApp/
│           ├── App/
│           │   ├── FinanceApp.swift  # @main entry point, scene setup
│           │   └── MainTabView.swift # 5-tab root navigation
│           ├── Models/
│           │   └── Models.swift      # All Codable data models
│           ├── Services/
│           │   ├── APIClient.swift   # actor-based URLSession client,
│           │   │                     # token refresh, Keychain helper
│           │   └── AuthService.swift # @Published auth state + session
│           ├── ViewModels/
│           │   └── ViewModels.swift  # 7 @MainActor ObservableObjects
│           └── Views/
│               ├── Auth/             # LoginView, RegisterView
│               ├── Dashboard/        # Net worth card, goals preview,
│               │                     # recent transactions
│               ├── Accounts/         # Account list, detail, add sheet
│               ├── Transactions/     # Paginated list, swipe actions,
│               │                     # detail + tag display
│               ├── Budget/           # Budget list + per-category progress
│               └── More/             # Goals, Analytics, Notifications,
│                                     # Settings, Security/MFA, Change Password
│
└── android/                          # Android app (Kotlin / Jetpack Compose)
    └── app/
        ├── build.gradle.kts          # Hilt, Compose, Retrofit, Room deps
        └── src/main/java/com/financeapp/
            ├── FinanceApplication.kt # @HiltAndroidApp entry point
            ├── MainActivity.kt       # Single activity, edge-to-edge
            ├── data/
            │   ├── remote/
            │   │   ├── api/
            │   │   │   └── FinanceApi.kt   # Retrofit interface (40+ endpoints)
            │   │   └── dto/
            │   │       └── Dtos.kt         # @Serializable request/response DTOs
            │   └── repository/
            │       └── FinanceRepository.kt # Single repo + sealed Result<T>
            ├── di/
            │   └── NetworkModule.kt   # Hilt module — Retrofit, OkHttp,
            │                          # auth interceptor, TokenManager
            ├── utils/
            │   └── TokenManager.kt    # EncryptedSharedPreferences token store
            └── ui/
                ├── Navigation.kt      # NavHost + 5-item bottom NavBar
                ├── auth/              # LoginScreen, RegisterScreen,
                │                      # AuthViewModel
                ├── dashboard/         # DashboardScreen, DashboardViewModel
                ├── accounts/          # AccountsScreen, AccountsViewModel
                ├── transactions/      # TransactionsScreen (paginated search)
                │                      # TransactionsViewModel
                ├── budget/            # BudgetScreen, BudgetViewModel
                ├── analytics/         # AnalyticsScreen (parallel async loads)
                │                      # AnalyticsViewModel
                └── settings/          # SettingsScreen (logout, export, MFA)
```

---

## 🔌 API Endpoint Reference

All endpoints below `/api/auth/register` and `/api/auth/login` require:
`Authorization: Bearer <accessToken>`

### Auth (`/api/auth`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | Public | Create a new account |
| POST | `/api/auth/login` | Public | Login, returns access + refresh tokens |
| POST | `/api/auth/mfa/verify` | Public | Verify TOTP code after login |
| POST | `/api/auth/refresh` | Public | Rotate refresh token, get new access token |
| POST | `/api/auth/logout` | JWT | Revoke refresh token |
| GET | `/api/auth/mfa/setup` | JWT | Generate TOTP secret + QR code |
| POST | `/api/auth/mfa/enable` | JWT | Confirm and activate MFA |
| POST | `/api/auth/forgot-password` | Public | Send password reset email |
| GET | `/api/auth/verify-email/:token` | Public | Verify email address |

### Users & Profile (`/api/users`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users/me` | Get your profile |
| PATCH | `/api/users/me` | Update profile (name, currency, timezone) |
| POST | `/api/users/me/change-password` | Change password (revokes all sessions) |
| DELETE | `/api/users/me` | Soft-delete account |
| GET | `/api/users/me/notifications` | List notifications (last 50) |
| PATCH | `/api/users/me/notifications/:id/read` | Mark one notification read |
| POST | `/api/users/me/notifications/read-all` | Mark all notifications read |
| GET | `/api/users/categories` | List categories (system + custom) |
| POST | `/api/users/categories` | Create custom category |
| PATCH | `/api/users/categories/:id` | Update custom category |
| DELETE | `/api/users/categories/:id` | Delete custom category |

### Accounts (`/api/accounts`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/accounts` | List accounts + net worth summary |
| POST | `/api/accounts` | Create manual account |
| GET | `/api/accounts/:id` | Get account details |
| PATCH | `/api/accounts/:id` | Update account |
| DELETE | `/api/accounts/:id` | Delete account |
| GET | `/api/accounts/:id/balance-history` | Get 90-day balance history |
| POST | `/api/accounts/plaid/link-token` | Generate Plaid Link token |
| POST | `/api/accounts/plaid/exchange` | Exchange public token, sync accounts |
| POST | `/api/accounts/:id/plaid/sync` | Trigger manual Plaid sync |

### Transactions (`/api/transactions`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/transactions` | List transactions — paginated, filterable by account, category, type, date range, amount range, search, tags, flagged |
| POST | `/api/transactions` | Create transaction |
| GET | `/api/transactions/:id` | Get transaction details |
| PATCH | `/api/transactions/:id` | Update transaction |
| DELETE | `/api/transactions/:id` | Soft-delete transaction |
| POST | `/api/transactions/:id/flag` | Toggle flagged status |
| POST | `/api/transactions/:id/split` | Split into sub-transactions |
| POST | `/api/transactions/bulk/categorize` | Categorize multiple transactions |

### Budgets (`/api/budgets`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/budgets` | List active budgets with items |
| POST | `/api/budgets` | Create budget with category items |
| GET | `/api/budgets/:id` | Get budget with actual spending |
| PATCH | `/api/budgets/:id` | Update budget or items |
| DELETE | `/api/budgets/:id` | Archive budget |
| GET | `/api/budgets/:id/progress` | Get real-time spending progress |

### Savings Goals (`/api/goals`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/goals` | List all goals with contributions |
| POST | `/api/goals` | Create savings goal |
| GET | `/api/goals/:id` | Get goal with full contribution history |
| PATCH | `/api/goals/:id` | Update goal |
| DELETE | `/api/goals/:id` | Delete goal |
| POST | `/api/goals/:id/contributions` | Add a contribution |

### Analytics (`/api/analytics`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/analytics/dashboard` | Full dashboard summary (accounts, income, expenses, bills, goals, recent transactions) |
| GET | `/api/analytics/spending-by-category` | Category breakdown with percentages for a date range |
| GET | `/api/analytics/income-vs-expense` | Month-over-month income/expense data (default 6 months) |
| GET | `/api/analytics/net-worth-trend` | Daily net worth snapshot history |
| GET | `/api/analytics/cash-flow` | Inflow, outflow, and net for any period |
| GET | `/api/analytics/top-merchants` | Highest-spend merchants for a period |
| GET | `/api/analytics/spending-trend` | Monthly spending trend, optionally filtered by category |

### System

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | Public | Liveness check — returns `{"status":"ok"}` |

---

## 🗄 Database Schema

The full Prisma schema lives at [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma). The 19 models are grouped below:

**Identity & Auth**
| Model | Purpose |
|-------|---------|
| `User` | Profile, MFA secret, currency/locale preferences, RBAC role, soft-delete status |
| `RefreshToken` | Per-device refresh tokens with expiry, revocation, and IP tracking |
| `AuditLog` | Immutable append-only log of all sensitive actions |

**Banking**
| Model | Purpose |
|-------|---------|
| `Account` | All account types (checking, savings, credit card, investment, loan, mortgage, cash) — manual or Plaid-linked |
| `BalanceHistory` | Daily balance snapshots per account for trend charts |
| `PlaidItem` | Plaid access token, institution metadata, sync status |
| `PlaidSyncCursor` | Delta cursor for efficient incremental transaction sync |

**Transactions**
| Model | Purpose |
|-------|---------|
| `Transaction` | Every financial movement — amount, type, status, merchant, geolocation, Plaid ID |
| `Tag` / `TransactionTag` | User-defined labels on transactions |
| `TransactionSplit` | Split one transaction across multiple accounts/purposes |
| `RecurringTransaction` | Subscriptions and bills with 6 frequency options; drives the daily scheduler |
| `TransactionRule` | Priority-ordered auto-categorization rules |

**Budgeting & Goals**
| Model | Purpose |
|-------|---------|
| `Category` | Hierarchical income/expense/transfer categories — system defaults + user custom |
| `Budget` / `BudgetItem` | Period budgets with per-category spend targets and rollover support |
| `SavingsGoal` / `GoalContribution` | Goals with target amounts, target dates, and a contribution history |
| `NetWorthSnapshot` | Daily net worth snapshots for trend charts |

**System**
| Model | Purpose |
|-------|---------|
| `Notification` | In-app notification inbox |
| `Alert` | Configurable threshold-based alert definitions |
| `Report` / `ExportJob` | Async report and export job queue (CSV, PDF, JSON, OFX) |
| `Attachment` | Receipt images linked to transactions |

---

## 🔑 Environment Variables Reference

Copy [`backend/.env.example`](backend/.env.example) to `backend/.env`. **Never commit `.env` to Git.**

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ Yes | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | ✅ Yes | HMAC secret for access tokens — min 32 chars |
| `JWT_REFRESH_SECRET` | ✅ Yes | HMAC secret for refresh tokens — min 32 chars (different from access) |
| `JWT_ACCESS_EXPIRY` | No (default: `15m`) | Access token lifetime |
| `JWT_REFRESH_EXPIRY` | No (default: `30d`) | Refresh token lifetime |
| `PLAID_CLIENT_ID` | For bank linking | Your Plaid dashboard client ID |
| `PLAID_SECRET` | For bank linking | Plaid secret for the chosen environment |
| `PLAID_ENV` | No (default: `sandbox`) | `sandbox`, `development`, or `production` |
| `STRIPE_SECRET_KEY` | For billing | Use `sk_test_...` for local testing |
| `STRIPE_WEBHOOK_SECRET` | For webhooks | Stripe webhook signing secret |
| `SMTP_HOST` | For email alerts | SMTP server hostname |
| `SMTP_PORT` | No (default: `587`) | SMTP port |
| `SMTP_USER` | For email alerts | SMTP authentication username |
| `SMTP_PASS` | For email alerts | SMTP authentication password |
| `SMTP_FROM` | For email alerts | Sender address shown in emails |
| `S3_BUCKET` | For attachments | S3-compatible bucket name for receipt uploads |
| `S3_REGION` | For attachments | AWS region |
| `S3_ACCESS_KEY` | For attachments | S3 access key |
| `S3_SECRET_KEY` | For attachments | S3 secret key |
| `S3_ENDPOINT` | For attachments | S3 endpoint URL (use for non-AWS providers) |
| `APP_URL` | No (default: `http://localhost:3000`) | Public base URL — used in email links |
| `ALLOWED_ORIGINS` | No | Comma-separated CORS origin allow-list |
| `RATE_LIMIT_WINDOW_MS` | No (default: `900000`) | Rate limit window in milliseconds (15 min) |
| `RATE_LIMIT_MAX` | No (default: `100`) | Max requests per window |

---

## 🔒 Security Design

| Layer | Implementation |
|-------|---------------|
| Password hashing | bcryptjs, cost factor 12 |
| Access tokens | HMAC-SHA256 JWT, 15-minute expiry |
| Refresh tokens | 30-day expiry, one-time-use rotation, stored with IP + device |
| Multi-factor auth | TOTP (RFC 6238) via otplib, QR code enrollment via qrcode |
| Token storage (iOS) | Keychain Services — hardware-backed on devices with Secure Enclave |
| Token storage (Android) | EncryptedSharedPreferences with AES-256-GCM + AES-256-SIV key wrapping |
| Transport | Server binds to `127.0.0.1` only; all API traffic via loopback in development |
| Request headers | Helmet sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Content-Security-Policy`, and more |
| Rate limiting | Global: 100 req/15 min; auth routes: 20 req/15 min |
| Input validation | express-validator on all route parameters + Zod on env variables at startup |
| Audit trail | Every register, login, account create/delete, and password change written to `AuditLog` with IP and user-agent |
| Account deletion | Soft-delete (`DELETED` status) — data retained for audit, access immediately blocked |

---

## ⚙️ Background Jobs

All jobs are registered at startup via [`backend/src/jobs/scheduler.ts`](backend/src/jobs/scheduler.ts) using node-cron. They only run when `NODE_ENV !== 'test'`.

| Job | Schedule | What it does |
|-----|----------|-------------|
| **Plaid sync** | Every 6 hours (`0 */6 * * *`) | Fetches new, modified, and removed transactions for every active Plaid item using the incremental cursor API |
| **Recurring transactions** | Daily at 01:00 (`0 1 * * *`) | Creates transaction records for any recurring entry whose `nextDueDate` is today or in the past, then advances `nextDueDate` by the correct frequency interval |
| **Net worth snapshot** | Daily at 02:00 (`0 2 * * *`) | Sums all account balances per user and writes a `NetWorthSnapshot` record for trend charts |
| **Budget alerts** | Daily at 09:00 (`0 9 * * *`) | For every active budget item that has reached ≥90% of its allocation, sends an alert email and creates an in-app notification |

---

## 🛣 Possible Next Steps

### Immediate Enhancements
- **Push notifications** — APNs (iOS) and FCM (Android) for real-time budget alerts and bill reminders without polling
- **Biometric authentication** — Face ID / Touch ID on iOS (LocalAuthentication framework) and Fingerprint / Face on Android (BiometricPrompt API)
- **PDF report generation** — Use a library like `pdf-lib` on the backend to generate monthly statements and tax summaries for the existing `ExportJob` queue
- **Bill detection** — Scan merchant names and amounts against known subscription patterns to automatically classify recurring transactions

### Scalability Improvements
- **Redis caching** — Cache analytics responses (dashboard, category totals) with short TTLs to reduce repeated PostgreSQL aggregation queries
- **Database indexing** — Add composite indexes on `(userId, date)` and `(userId, categoryId, date)` in the transactions table for faster analytics queries at scale
- **Connection pooling** — Add PgBouncer in front of PostgreSQL for handling many concurrent API connections in production

### Production Hardening
- **HTTPS / TLS** — Terminate TLS at nginx or a load balancer; enforce HSTS via `Strict-Transport-Security` headers
- **Secrets management** — Migrate from `.env` files to HashiCorp Vault or AWS Secrets Manager for production deployments
- **Distributed tracing** — Add OpenTelemetry instrumentation on the backend to trace requests across controllers, services, and database calls
- **Dockerfile + Docker Compose** — Containerise the backend and PostgreSQL for a one-command local start

### Feature Additions
- **Investment portfolio tracking** — Pull brokerage account holdings via Plaid Investments and display unrealised gain/loss
- **Multi-currency FX** — Integrate an exchange rate API to convert foreign transactions to the user's home currency in analytics
- **Family / shared accounts** — Allow multiple users to share a budget or account view with granular read/write permissions
- **Tax summary export** — Aggregate income and deductible expense categories into a structured CSV for accountants
- **Dark mode** — SwiftUI supports `@Environment(\.colorScheme)` and Compose supports `isSystemInDarkTheme()` — both are additive changes to the existing views
- **iOS WidgetKit / Android Glance** — Home screen widgets showing net worth, this month's spending, and upcoming bills

---

## 🎓 Skills Demonstrated

Add these to your résumé under **Technical Skills**:

### Languages
- **TypeScript 5** — strict mode, generics, discriminated unions, async/await
- **Swift 5.9** — actors, structured concurrency, property wrappers, Codable
- **Kotlin 1.9** — coroutines, Flow, sealed classes, data classes, extension functions

### Frameworks & Libraries
**Backend**
- Express 4, Prisma ORM 5, express-validator, Zod, Winston, Helmet, node-cron, Morgan
- jsonwebtoken (HMAC-SHA256 JWT), bcryptjs, otplib (TOTP/RFC 6238), qrcode
- Plaid Node SDK 26, Stripe Node SDK 15, Nodemailer, Multer

**iOS**
- SwiftUI, Combine, URLSession (async/await actor pattern), Keychain Services
- `@StateObject`, `@ObservedObject`, `@EnvironmentObject`, `@MainActor`

**Android**
- Jetpack Compose, Material 3, Hilt (Dagger), Retrofit 2, OkHttp 4
- kotlinx.serialization, Room, EncryptedSharedPreferences, Navigation Compose
- `ViewModel`, `StateFlow`, `LaunchedEffect`, `collectAsState`

### Databases & Storage
- **PostgreSQL 15** — relational data, UUID primary keys, composite indexes, Prisma migrations
- **Keychain Services (iOS)** — hardware-backed credential storage
- **EncryptedSharedPreferences (Android)** — AES-256-GCM encrypted key-value store

### Third-Party Integrations
- **Plaid** — Link flow, public token exchange, incremental transaction sync with delta cursor
- **Stripe** — payment intents, webhook verification
- **SMTP / Nodemailer** — transactional email (budget alerts, password reset, email verification)
- **S3-compatible storage** — receipt attachment upload and retrieval

### Security
- JWT / HMAC-SHA256, bcrypt (cost 12), TOTP multi-factor auth
- Refresh token rotation (one-time-use), per-device token tracking
- Rate limiting, CORS allow-listing, Helmet security headers
- Soft-delete, immutable audit logging, input validation
- iOS Keychain, Android EncryptedSharedPreferences

### Architecture & Patterns
- MVC / MVVM across all three platforms
- Repository pattern (Android — single `FinanceRepository` with sealed `Result<T>`)
- Actor-based networking (Swift — thread-safe `APIClient` and `TokenManager`)
- Dependency injection (Android — Hilt `@Singleton` modules)
- Background job scheduling (node-cron)
- Incremental/delta sync (Plaid cursor-based transaction sync)
- Optimistic UI updates (transactions list, flag toggle, goal contributions)

### Build Tools
- npm / TypeScript compiler (`tsc`)
- Xcode build system
- Gradle (Kotlin DSL) + `build.gradle.kts`

---

## 📊 Project Stats

| Metric | Count |
|--------|-------|
| Platforms | 3 (backend, iOS, Android) |
| Database models (Prisma) | 19 |
| REST API endpoints | 40+ |
| Background scheduled jobs | 4 |
| Third-party integrations | 4 (Plaid, Stripe, SMTP, S3) |
| Swift source files | 8 |
| Kotlin source files | 14 |
| TypeScript source files | 22 |
| Lines of code (approx.) | 10,000+ |

---

Built with ❤️ using Node.js · TypeScript · Swift · Kotlin
