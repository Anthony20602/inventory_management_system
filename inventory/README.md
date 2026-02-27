# Aspire Inventory Management System

> A clean, fast, and genuinely useful inventory management system — built from scratch with PHP, MySQL, and vanilla JavaScript. No bloated frameworks, no unnecessary dependencies. Just solid, readable code that does exactly what a small business needs.

---

## What is this?

Aspire is a full-stack inventory management system designed to be simple enough to understand in an afternoon, but capable enough to run in a real environment. It lets you track items, manage categories, monitor stock levels, get an **AI-powered inventory analysis**, and enforce **role-based access control** — all behind a proper login screen.

It was built with one principle in mind: every line of code should be easy to read, easy to change, and easy to own.

---

## ✨ Features

### Authentication & Access Control
- **Login page** (`login.html`) — clean sign-in form with session-based authentication
- **Session guard** — all API endpoints (except `login` and `me`) require an active session; unauthenticated requests get a `401`
- **Role-based access control** — three roles with distinct permissions (see table below)
- **Session fixation protection** — session ID is regenerated on every successful login
- **User management** — admins can list all users via `?action=users`

### Role Permissions

| Action | admin | manager | viewer |
|---|:---:|:---:|:---:|
| View inventory & statistics | ✅ | ✅ | ✅ |
| AI analysis | ✅ | ✅ | ✅ |
| Create / update items | ✅ | ✅ | ❌ |
| Delete items | ✅ | ✅ | ❌ |
| View audit log | ✅ | ❌ | ❌ |
| List users | ✅ | ❌ | ❌ |

### Core Inventory
- **Full CRUD** — add, edit, delete, and view inventory items with a clean modal UI
- **Live statistics** — total items, in-stock, low-stock, ordered, and discontinued counts update instantly
- **Search & filter** — filter by name, category, or status simultaneously
- **Category management** — categories are created on the fly when you add an item

### AI Inventory Assistant
- One-click **AI analysis** of your entire inventory powered by **Llama 3.3** via Groq
- Identifies items that are out of stock, critically low, or operationally risky
- Highlights patterns across categories (e.g. an entire product line running low)
- Generates a **deterministic restock priority list** server-side — no AI required for the recommendations themselves
- Works with any OpenAI-compatible API (Groq, OpenAI, etc.)

### Audit Log
- Every create, update, and delete operation is recorded with username, action, item details, and timestamp
- Viewable by admins only via `?action=audit_log`
- Log entries are written silently — a logging failure never breaks the main operation

### Technical
- **RESTful PHP API** with clean action-based routing
- **MySQL + PDO** with prepared statements throughout
- **Session-based auth** with PHP's built-in `$_SESSION`
- **ES6 modules** — no bundler needed, works directly in the browser
- **Responsive design** — usable on any screen size
- **Zero frameworks** — pure vanilla JS and PHP

---

## 🖥️ Prerequisites

Before you start, make sure you have:

- **XAMPP** (or any Apache + PHP + MySQL stack)
- PHP 7.4 or higher
- A modern browser (Chrome, Firefox, Edge)
- A Groq API key (free) — or an OpenAI API key if you prefer

---

## ⚙️ Getting Started

### 1. Place the project

Put the `aspire_project` folder inside your XAMPP `htdocs` directory:
```
C:\xampp\htdocs\aspire_project\
```

### 2. Set up the database

**Quick way (Windows):**
```bash
setup-database.bat
```

**Manual way:**
1. Open `http://localhost/phpmyadmin`
2. Import `database/schema.sql`
3. Confirm the `aspire_inventory` database was created with sample data

### 3. Check your database config

Open `api/config/database.php`. The defaults work for a standard XAMPP install:
```php
private $host     = 'localhost';
private $database = 'aspire_inventory';
private $username = 'root';
private $password = '';   // empty by default in XAMPP
```
Change these only if your setup differs.

### 4. Configure the AI Assistant

Open `api/config/ai_config.php` and add your API key:
```php
define('OPENAI_API_KEY', 'your-key-here');
define('OPENAI_MODEL',   'llama-3.3-70b-versatile');
define('OPENAI_API_URL', 'https://api.groq.com/openai/v1/chat/completions');
```

> **Getting a free Groq key:** Sign up at [console.groq.com](https://console.groq.com) — no credit card needed. The free tier is more than enough for this app.

> **Using OpenAI instead:** Change the URL to `https://api.openai.com/v1/chat/completions` and set your `gpt-4o-mini` model. Requires a paid account.

### 5. Seed demo users

Open this URL once in your browser:
```
http://localhost/aspire_project/seed-users.php
```

This creates three demo accounts:

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | Full access (CRUD + audit log + user list) |
| `manager` | `manager123` | CRUD + AI analysis |
| `viewer` | `viewer123` | Read-only + AI analysis |

> **Security reminder:** Delete `seed-users.php` after running it in any environment beyond local development.

### 6. Launch

Start Apache and MySQL in the XAMPP Control Panel, then open:
```
http://localhost/aspire_project/
```
You will be redirected to the login page automatically.

---

## 📁 Project Structure

```
aspire_project/
├── api/
│   ├── config/
│   │   ├── database.php              # DB connection (PDO singleton)
│   │   └── ai_config.php             # AI API key & model config
│   ├── controllers/
│   │   ├── InventoryController.php   # CRUD business logic
│   │   ├── AIAnalysisController.php  # AI analysis pipeline
│   │   ├── AuthController.php        # Login / logout / me / users
│   │   └── AuditController.php       # Audit log read & write
│   ├── middleware/
│   │   └── Auth.php                  # Session guard & role enforcement
│   └── index.php                     # API router
│
├── database/
│   ├── schema.sql                    # Tables + 15 seed items
│   └── README.md
│
├── js/
│   ├── app.js                        # Entry point
│   ├── auth.js                       # Login page logic
│   ├── controllers/
│   │   └── InventoryController.js    # Orchestrates UI + services
│   ├── models/
│   │   └── InventoryItem.js          # Item data model
│   ├── services/
│   │   ├── InventoryService.js       # CRUD operations
│   │   ├── StorageService.js         # API communication layer
│   │   ├── AuthService.js            # Login / logout / me calls
│   │   └── AIService.js              # AI endpoint client
│   └── ui/
│       └── UIController.js           # DOM rendering & modals
│
├── css/
│   └── styles.css                    # Full stylesheet
│
├── index.html                        # Main app page (requires login)
├── login.html                        # Login page
├── seed-users.php                    # One-time demo user seeder
└── README.md
```

---

## 🔌 API Reference

All requests go to `api/index.php`.

### Authentication Endpoints

| Method | Action | Auth required | Description |
|---|---|---|---|
| POST | `login` | No | Start a session |
| GET | `?action=logout` | No | Destroy the session |
| GET | `?action=me` | No | Return current user or `401` |
| GET | `?action=users` | admin | List all users |
| GET | `?action=audit_log` | admin | View last 200 audit entries |

#### POST — Login
```json
{ "action": "login", "username": "admin", "password": "admin123" }
```
Response:
```json
{
  "success": true,
  "user": { "username": "admin", "full_name": "System Administrator", "role": "admin" }
}
```

### Inventory Endpoints

All inventory endpoints require a valid session (`401` otherwise). Write operations (create / update / delete) also require the `admin` or `manager` role (`403` otherwise).

| Method | Action | Description |
|---|---|---|
| GET | `?action=items` | Fetch all inventory items (with category name) |
| GET | `?action=item&id={id}` | Fetch a single item by ID |
| GET | `?action=categories` | List all categories |
| GET | `?action=statistics` | Get stock-level counts |
| GET | `?action=ai_analysis` | Run the AI inventory analysis |

### POST — Create item
```json
{
  "action": "create",
  "id": "INV-016",
  "name": "Mechanical Keyboard",
  "quantity": 20,
  "category": "Electronics",
  "status": "inStock"
}
```

### PUT — Update item
```json
{
  "id": "INV-016",
  "name": "Mechanical Keyboard Pro",
  "quantity": 18,
  "status": "inStock"
}
```

### DELETE — Remove item
```json
{ "id": "INV-016" }
```

### AI Analysis response shape
```json
{
  "success": true,
  "analysis": "Your inventory is generally healthy, but three items are out of stock...",
  "restock_recommendations": [
    { "name": "USB-C Hub", "reason": "Out of stock — immediate reorder required" },
    { "name": "Standing Desk", "reason": "Flagged as low stock — reorder soon" }
  ],
  "timestamp": "2026-02-26T10:02:06+01:00"
}
```

---

## 🗄️ Database Schema

### `users`
| Column | Type | Notes |
|---|---|---|
| `id` | INT | Auto-increment PK |
| `username` | VARCHAR(50) | Unique |
| `password_hash` | VARCHAR(255) | bcrypt hash |
| `role` | ENUM | `admin`, `manager`, `viewer` |
| `full_name` | VARCHAR(100) | |
| `created_at` | TIMESTAMP | Auto-managed |

### `categories`
| Column | Type | Notes |
|---|---|---|
| `id` | INT | Auto-increment PK |
| `name` | VARCHAR(100) | Unique |
| `description` | TEXT | Optional |
| `created_at` / `updated_at` | TIMESTAMP | Auto-managed |

### `inventory_items`
| Column | Type | Notes |
|---|---|---|
| `id` | VARCHAR(50) | Custom PK (e.g. `INV-001`) |
| `name` | VARCHAR(255) | |
| `quantity` | INT | ≥ 0 |
| `category_id` | INT | FK → categories |
| `status` | ENUM | `inStock`, `lowStock`, `ordered`, `discontinued` |
| `created_at` / `updated_at` | TIMESTAMP | Auto-managed |

### `audit_log`
| Column | Type | Notes |
|---|---|---|
| `id` | INT | Auto-increment PK |
| `user_id` | INT | FK → users (nullable) |
| `username` | VARCHAR(50) | Denormalized for readability |
| `action` | VARCHAR(20) | `create`, `update`, `delete` |
| `item_id` | VARCHAR(50) | |
| `item_name` | VARCHAR(255) | |
| `details` | TEXT | Optional extra context |
| `created_at` | TIMESTAMP | Auto-managed |

The database ships with **15 sample items** across 5 categories (Electronics, Furniture, Stationery, Hardware, Accessories) so you can see everything working immediately.

---

## 🏗️ Architecture Notes

### Backend
The PHP API follows a simple, linear structure — no magic, no autoloading, no service containers. `api/index.php` routes the request, instantiates the right controller, and returns JSON. Each controller method is self-contained and easy to trace.

**Auth middleware** (`api/middleware/Auth.php`) exposes two key methods:
- `Auth::requireLogin()` — returns `401` and exits if no session exists
- `Auth::requireRole(['admin', 'manager'])` — returns `403` and exits if the session role doesn't match

Every protected route calls one of these at the top of its handler, so it's impossible to accidentally add an unguarded endpoint.

The `AIAnalysisController` has four focused helper functions:
- `fetchInventoryData()` — SQL query, returns clean rows
- `buildAIPrompt()` — formats rows into a business-oriented prompt
- `callOpenAI()` — cURL POST, handles errors gracefully
- `generateRestockHints()` — deterministic priority logic, no AI needed

`AuditController::log()` is a static helper called from `InventoryController` after every write. It catches all exceptions internally so a logging failure never breaks the actual operation.

### Frontend
Pure ES6 modules with an MVC-ish split:
- **Models** hold data shape
- **Services** talk to the API (`AuthService`, `InventoryService`, `AIService`)
- **UIController** handles all DOM work
- **InventoryController** connects everything

On page load, `app.js` calls `AuthService.getMe()`. If the session is invalid, the user is redirected to `login.html`. The login page does the same check in reverse — if already authenticated, it skips straight to `index.html`.

The AI panel is driven entirely by `AIService.js` + the `runAIAnalysis()` method — isolated so it won't interfere with the rest of the app.

---

## 🔧 Troubleshooting

**"Database connection failed"**
- Make sure MySQL is running in XAMPP
- Double-check credentials in `api/config/database.php`
- Open phpMyAdmin and confirm `aspire_inventory` exists

**"Invalid username or password" on first login**
- Make sure you ran `seed-users.php` first: `http://localhost/aspire_project/seed-users.php`
- Confirm the `users` table exists in `aspire_inventory` (check phpMyAdmin)

**Redirected back to login immediately after signing in**
- PHP sessions require cookies — make sure your browser allows them for `localhost`
- Check that `session_start()` isn't being called twice (look for duplicate `Auth::startSession()` calls)

**"Items not loading"**
- Open browser DevTools (F12) → Console tab for errors
- Test the API directly after logging in: `http://localhost/aspire_project/api/index.php?action=items`

**AI returns HTTP 429**
- Your API quota is exhausted — add billing credits (OpenAI) or check your Groq rate limits
- Groq free tier resets daily, so try again tomorrow if you've hit the limit

**AI returns "API key not configured"**
- Open `api/config/ai_config.php` and make sure the key is set and not the placeholder string

**CORS or 404 errors**
- Confirm Apache is running
- Make sure the folder is at `C:\xampp\htdocs\aspire_project\` — the path matters

---

## 🔒 Security

- All database queries use **PDO prepared statements** — SQL injection is not possible
- Passwords are stored as **bcrypt hashes** via `password_hash()` — plaintext passwords are never stored or logged
- **Session fixation protection** — `session_regenerate_id(true)` is called on every successful login
- **Role-based access control** enforced server-side on every protected endpoint — frontend role checks are UI-only
- Input is validated on both the PHP and JS sides before touching the database
- The AI API key lives in a server-side config file — it's never exposed to the browser
- CORS headers are intentionally permissive for local development; tighten them before any public deployment
- `seed-users.php` should be deleted after initial setup in any non-local environment

---

## 🛠️ Technologies

| Layer | Technology |
|---|---|
| Backend | PHP 7.4+, vanilla (no framework) |
| Auth | PHP sessions, `password_hash` / `password_verify` |
| Database | MySQL 5.7+ / MariaDB, PDO |
| Frontend | Vanilla JavaScript (ES6 modules) |
| AI | Llama 3.3 via Groq (OpenAI-compatible) |
| UI | HTML5, CSS3, Material Icons, Google Fonts |

---

## 🤝 Extending the Project

Want to add something? Here's where to look:

| Goal | Where to change |
|---|---|
| Add a new item field | `schema.sql` → `InventoryController.php` → `InventoryItem.js` → form in `index.html` |
| Add a new API endpoint | New `case` in `api/index.php` + method in the relevant controller |
| Add a new role | `schema.sql` ENUM → `Auth.php` `requireRole()` calls → `seed-users.php` |
| Change password policy | `seed-users.php` / registration logic + `AuthController::login()` |
| Change the AI model or provider | `api/config/ai_config.php` — just swap the URL and model name |
| Modify the AI prompt | `AIAnalysisController.php` → `buildAIPrompt()` |
| Restyle the UI | `css/styles.css` — CSS variables at the top control the whole colour palette |

---

## 📄 License

Open source — free to use, learn from, and build on.

---

*Built with care for people who just want their inventory to work.*
