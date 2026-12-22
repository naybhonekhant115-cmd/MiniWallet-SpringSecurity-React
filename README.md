# Mini Wallet Web Application (MMK • Security- & Report-Ready Skeleton)

Full-stack **Mini Wallet Web Application** built with **Spring Boot 3 (Java 21 + Maven + MySQL)** and **React 18 (Vite + TypeScript + Plain CSS)**.

## Core Domain Rules & Scope

- **Currency (`MMK` Only):** All wallets, transfers, deposits, and platform revenue ledgers operate strictly in **MMK**.
- **Local Payment Deposit Approval Flow (0% Deposit Fee):**
  - Standard users deposit MMK via local payment providers (`KBZPay`, `WavePay`, `CB Pay`, `AYA Pay`, `UAB Pay`) by submitting the amount, **last 6 digits of the transaction ID**, and uploading a **transaction receipt photo** (`multipart/form-data`).
  - Deposits carry **0.00 MMK fee** and remain `PENDING` until the **Platform Owner (`ROLE_BUSINESS`)** reviews the receipt photo and confirms (crediting 100% of the deposit) or declines with a reason.
- **0.5% Platform Fee on Transfers (`@Transactional`):**
  - Wallet-to-wallet transfers compute `fee = amount * 0.005` (`RoundingMode.HALF_UP`, 2 decimal places), deduct `amount + fee` from sender, credit `amount` to recipient, and automatically credit `fee` to the single Platform Owner revenue wallet (`MW-OWNER-001`).
- **Email OTP Verification (Sign Up & Forgot Password):**
  - Multi-step sign up (`/register`) and password reset (`/forgot-password`) verify a 6-digit email OTP persisted in `otp_verifications` (logged and previewed locally via `devOtpPreview` until SMTP is wired).
- **Clean Extension Boundaries:**
  - **Zero** Spring Security / JWT / OAuth2 / LDAP / SAML / password encoder / PDF / CSV libraries installed yet.
  - **Zero** Tailwind or CSS frameworks — 100% plain CSS with CSS variables (`:root`), Flexbox, and CSS Grid.

---

## Project Structure

```text
├── backend/     # Spring Boot 4.2 (Java 21, Maven, Spring Web, Data JPA, Validation, MySQL)
├── frontend/    # React 18 (Vite, TypeScript, React Router v6, Axios, Lucide React, Plain CSS)
└── README.md
```

---

## Setup & Running Locally

### 1. MySQL Configuration
Ensure MySQL 8.x is running on `localhost:3306`. By default, `backend/src/main/resources/application.properties` uses:
- Database: `mini_wallet_db` (auto-created via `createDatabaseIfNotExist=true`)
- Username: `${DB_USERNAME:root}`
- Password: `${DB_PASSWORD:root}`

Override via environment variables if your MySQL credentials differ:
```powershell
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
```

### 2. Run Backend (`/backend`)
```powershell
cd backend
mvn spring-boot:run
```
Backend listens on `http://localhost:8080`. On first startup (when `users` is empty), `DataSeeder` seeds:
- **Platform Owner (`ROLE_BUSINESS`):** `owner` (`MW-OWNER-001`) + `PlatformProfile` (`0.0050` fee rate)
- **Standard Users (`ROLE_USER`):** `alice` (`MW-100001`), `bob` (`MW-100002`), `charlie` (`MW-100003`)
- **Security Admin (`ROLE_SEC_ADMIN`):** `secadmin`
- **21 seeded transactions** (confirmed deposits, 14 fee-generating transfers, 2 pending local deposits awaiting owner confirmation, 1 declined deposit)
- **10 seeded `SecurityEvent` alerts** across `LOW`, `MEDIUM`, `HIGH`, and `CRITICAL` severities

All seeded accounts use password `password123`.

### 3. Run Frontend (`/frontend`)
```powershell
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`. Use the **Dev Persona Switcher** in the top navbar to switch between `alice`, `bob`, `charlie`, `owner`, and `secadmin`.

---

## Verification Commands

```powershell
# Backend compile & unit tests
cd backend
mvn clean compile
mvn test

# Frontend TypeScript check & production build
cd frontend
npm run build
```

---

## Index of `// TODO: SECURITY` & `// TODO: REPORT` Hooks

### Backend Hooks (`// TODO: SECURITY`)
- `backend/src/main/resources/application.properties` — Security JWT/CORS/HTTPS config & `spring.mail.*` SMTP settings
- `backend/src/main/java/com/miniwallet/config/CorsConfig.java` — Move CORS config into Spring Security `CorsConfigurationSource`
- `backend/src/main/java/com/miniwallet/entity/User.java` — BCrypt/Argon2 password hashing & hashed `transactionPin` for Step-Up MFA
- `backend/src/main/java/com/miniwallet/entity/PlatformProfile.java` — Field-level masking/encryption for `taxId`
- `backend/src/main/java/com/miniwallet/entity/Transaction.java` — Unique `X-Idempotency-Key` replay protection
- `backend/src/main/java/com/miniwallet/entity/OtpVerification.java` — Hashed OTP storage & per-IP/email rate limiting
- `backend/src/main/java/com/miniwallet/dto/AuthDtos.java` — Remove `devOtpPreview` in production & send solely via SMTP
- `backend/src/main/java/com/miniwallet/dto/WalletDtos.java` — Enforce unique `X-Idempotency-Key` header validation
- `backend/src/main/java/com/miniwallet/controller/AuthController.java` — Dedicated `SecurityFilterChain` for `/api/auth/**`, BCrypt/compromised-password check, `AuthenticationManager` + JWT + Refresh Token, restrict `/demo-users` in production
- `backend/src/main/java/com/miniwallet/controller/WalletController.java` — `SecurityFilterChain` requiring `ROLE_USER`, `@PreAuthorize` ownership checks (IDOR protection), derive `walletId` from principal, Step-Up MFA for transfers > 500,000 MMK, receipt access control
- `backend/src/main/java/com/miniwallet/controller/BusinessController.java` — `SecurityFilterChain` requiring `ROLE_BUSINESS`
- `backend/src/main/java/com/miniwallet/controller/SecurityAdminController.java` — Strict `SecurityFilterChain` requiring `ROLE_SEC_ADMIN` + mTLS/IP allowlist, SSE (`SseEmitter`) / WebSocket live SIEM streaming
- `backend/src/main/java/com/miniwallet/controller/ReportController.java` — Role-based access control on `/api/reports/**`
- `backend/src/main/java/com/miniwallet/service/AuthService.java` — BCrypt encoding, JWT/Refresh Token auth + lockout, anti-enumeration on forgot-password, token revocation on password reset
- `backend/src/main/java/com/miniwallet/service/OtpService.java` — Real `JavaMailSender` SMTP dispatch & Redis OTP store with rate limiting
- `backend/src/main/java/com/miniwallet/service/FileStorageService.java` — Receipt magic-byte inspection, EXIF stripping, malware scanning
- `backend/src/main/java/com/miniwallet/service/WalletService.java` — Principal ownership enforcement, upload rate limiting, idempotency replay guard, Step-Up MFA
- `backend/src/main/java/com/miniwallet/service/BusinessService.java` — `ROLE_BUSINESS` authorization & audit logging on flag/confirm/decline actions
- `backend/src/main/java/com/miniwallet/service/SecurityAdminService.java` — `ROLE_SEC_ADMIN` enforcement, real Spring Security event listeners replacing simulation, JWT revocation on lock/ban

### Backend Hooks (`// TODO: REPORT`)
- `backend/src/main/java/com/miniwallet/controller/ReportController.java` — Stream PDF/CSV export attachments on `/transactions/export`, `/profit-by-user/export`, and `/threats/export` (currently returns HTTP `501 Not Implemented` with real `recordCount`)
- `backend/src/main/java/com/miniwallet/service/ReportService.java` — Generate PDF/CSV byte streams from fetched transaction, profit-by-user, and threat datasets

### Frontend Hooks (`// TODO: SECURITY`)
- `frontend/src/api/axiosClient.ts` — Attach `Authorization: Bearer <JWT>` & `X-XSRF-TOKEN` in request interceptor; handle 401 token refresh rotation & 403 redirect in response interceptor
- `frontend/src/components/ProtectedRoute.tsx` — Enforce authentication & role-based route interception
- `frontend/src/components/SsoButtons.tsx` — Wire Google OIDC, Corporate LDAP, Enterprise SAML 2.0, Intranet Kerberos SPNEGO, and WebAuthn/Passkey flows
- `frontend/src/pages/BusinessPage.tsx` — Field-level masking for `taxId`
- `frontend/src/pages/SecurityAdminPage.tsx` — Replace manual fetch with `EventSource` (SSE) or WebSocket live threat feed
