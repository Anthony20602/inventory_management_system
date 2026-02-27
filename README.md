# ✦ Aspire Project Suite

A monorepo containing two independent, full-stack business applications — an **Inventory Management System** and a **Library Management System** — sharing the same XAMPP environment and the same design philosophy: no frameworks, no build tools, just clean PHP + MySQL + Vanilla JavaScript.

---

## Applications

| App | URL | Purpose |
|---|---|---|
| **Landing page** | `http://localhost/aspire_project` | Hub that links to both systems |
| **Inventory** | `http://localhost/aspire_project/inventory/login.html` | Stock tracking, categories, AI health analysis |
| **Library** | `http://localhost/aspire_project/library/login.html` | Book catalog, circulation, reservations, AI insights |

---

## Quick Start

### 1. Start XAMPP
Open the XAMPP Control Panel and start **Apache** and **MySQL**.

### 2. Import both databases

**Inventory**
1. Open [http://localhost/phpmyadmin](http://localhost/phpmyadmin)
2. Create database `u419636451_aspireinvent` *(or update `inventory/api/config/database.php` to a name you prefer)*
3. Import `inventory/database/schema.sql`

**Library**
1. Create database `aspire_library`
2. Import `library/database/schema.sql`

> Both schemas include seed data — demo users, categories/genres, and sample records.

### 3. Open the suite
```
http://localhost/aspire_project
```
Click **Open Inventory** or **Open Library** to reach the login page of each app.

---

## Demo Credentials

### Inventory

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | Full access including audit log and user list |
| `manager` | `manager123` | Create, edit, delete items |
| `viewer` | `viewer123` | Read-only access |

### Library

| Username | Password | Role |
|---|---|---|
| `admin` | `password` | Full access — users, audit log, all AI features |
| `librarian` | `password` | Catalog, circulation, insights, risk analysis |
| `member` | `password` | Browse, borrow, reserve, review |

> The Library login page has clickable quick-fill cards for all three accounts.

---

## Application Flow

### Inventory System Flow

```
Browser → login.html
       → POST api/?action=login  (PHP session created)
       → index.html (SPA loads)
           ├── GET  ?action=items        → renders inventory grid
           ├── GET  ?action=statistics   → updates stat cards
           ├── POST ?action=create_item  → add new stock item
           ├── POST ?action=update_item  → edit quantity / status
           ├── POST ?action=delete_item  → remove item
           ├── GET  ?action=ai_analysis  → Groq AI health report
           └── GET  ?action=audit_log    → admin audit trail
```

1. **Login** — session is created, role is stored in `$_SESSION`
2. **Dashboard** loads statistics (total, low-stock, ordered, discontinued)
3. **Inventory grid** — search, filter by category or status, inline edit/delete
4. **Add / Edit modal** — form posts to the PHP API, grid refreshes
5. **AI Analysis** — one click fetches all items → builds a prompt → calls Groq → displays narrative + restock priority list
6. **Audit Log** (admin) — every mutation is recorded with user, action, timestamp

---

### Library System Flow

```
Browser → login.html
       → POST api/?action=login  (PHP session created)
       → index.html (SPA loads)
           ├── GET  ?action=statistics         → dashboard cards + charts
           ├── GET  ?action=books              → book catalog (search / filter / paginate)
           ├── POST ?action=checkout           → issue book to member
           ├── POST ?action=checkin            → return book, auto-calculate fine
           ├── POST ?action=reserve            → reserve an unavailable book
           ├── POST ?action=add_review         → star rating + comment
           ├── GET  ?action=ai_recommendations → personalised picks via Groq
           ├── GET  ?action=ai_insights        → reading analytics + AI commentary
           ├── GET  ?action=ai_overdue_risk    → per-checkout risk scoring
           ├── GET  ?action=ai_book_insights   → full library health report
           └── POST ?action=ai_chat            → floating chat assistant
```

1. **Login** — role determines which sidebar nav items are visible
2. **Dashboard** — live stats (books, members, checkouts, fines, overdue count) + top books + genre chart
3. **Book Catalog** — grid/list toggle, live search, genre + status filter; staff see edit/delete buttons
4. **Circulation** — staff check out a book to a member; due date auto-set to 14 days; return triggers fine calculation at $0.50/day
5. **My Checkouts** — members see their own borrowing history and can renew
6. **Reservations** — members reserve books; 3-day expiry; cancellable
7. **Reviews** — after returning a book, members rate 1–5 stars; one review per member per book
8. **Members** — admin/librarian add, edit, or deactivate accounts
9. **Audit Log** (admin) — login, logout, checkout, return, fine paid, book CRUD all logged
10. **AI Features** — recommendations, description generator, reading insights, overdue risk, library health report, chat assistant

---

## Shared Architecture

Both apps follow the same pattern:

```
login.html          Static login page
index.html          Single-page application shell
js/
  auth.js           Auth guard — redirects to login.html if no session
  services/         Thin fetch wrappers (no business logic)
  app.js            UI orchestrator — wires services to DOM
api/
  index.php         Action-based REST router (GET / POST / PUT / DELETE)
  config/
    database.php    PDO singleton
    ai_config.php   Groq key + model constants
  middleware/
    Auth.php        requireLogin() / requireRole()
  controllers/      One class per domain (Book, Circulation, AI, …)
css/
  styles.css        CSS custom properties design system
database/
  schema.sql        DDL + seed data
```

| Concern | Handled by |
|---|---|
| Auth | PHP `$_SESSION` + `Auth` middleware |
| Data access | PDO prepared statements in controllers |
| Routing | `api/index.php` switch on `$action` |
| UI state | Vanilla JS ES modules in `app.js` |
| AI | Groq cURL calls inside `AIController` / `AIAnalysisController` |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | PHP 8+ (PDO, sessions, cURL) |
| Database | MySQL 8 via XAMPP |
| Frontend | Vanilla JS ES Modules — no bundler |
| Styling | CSS custom properties |
| AI | Groq Cloud API — `llama-3.3-70b-versatile` |

---

## Project Structure

```
aspire_project/
├── index.html              ← Suite landing page (this file)
│
├── inventory/
│   ├── api/
│   │   ├── index.php
│   │   ├── config/         database.php · ai_config.php
│   │   ├── controllers/    InventoryController · AuthController · AIAnalysisController · AuditController
│   │   └── middleware/     Auth.php
│   ├── css/styles.css
│   ├── database/schema.sql
│   ├── js/
│   │   ├── app.js
│   │   ├── auth.js
│   │   ├── services/       AuthService · InventoryService · AIService · StorageService
│   │   ├── controllers/    InventoryController.js
│   │   ├── models/         InventoryItem.js
│   │   └── ui/             UIController.js
│   ├── index.html
│   ├── login.html
│   └── seed-users.php
│
└── library/
    ├── api/
    │   ├── index.php
    │   ├── config/         database.php · ai_config.php
    │   ├── controllers/    AuthController · BookController · CirculationController
    │   │                   ReservationController · ReviewController · AuditController · AIController
    │   └── middleware/     Auth.php
    ├── css/styles.css
    ├── database/schema.sql
    ├── js/
    │   ├── app.js
    │   ├── auth.js
    │   └── services/       AuthService · BookService · CirculationService
    │                       ReservationService · AIService
    ├── index.html
    ├── login.html
    └── seed-users.php
```

---

## License

MIT — free to use and modify.
