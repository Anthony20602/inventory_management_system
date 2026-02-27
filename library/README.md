# 📚 Aspire Library Management System

A full-featured, AI-powered Library Management System built with **PHP + MySQL + Vanilla JavaScript**, running on XAMPP. No frameworks, no build tools — just open the browser and go.

---

## Quick Start

### 1. Start XAMPP
Open the XAMPP Control Panel and start **Apache** and **MySQL**.

### 2. Import the database
1. Go to [http://localhost/phpmyadmin](http://localhost/phpmyadmin)
2. Create a database named `aspire_library`
3. Select it → **Import** → choose `library/database/schema.sql` → click **Go**

> The schema seeds 10 genres, 20 books, and 3 demo users automatically.

### 3. (Optional) Reset demo users
If login fails, visit this URL once to recreate all demo accounts:
```
http://localhost/aspire_project/library/seed-users.php
```

### 4. Open the app
```
http://localhost/aspire_project/library/login.html
```

---

## Demo Credentials

| Username | Password | Role |
|---|---|---|
| `admin` | `password` | Full access — users, audit, all AI features |
| `librarian` | `password` | Catalog, circulation, insights, risk analysis |
| `member` | `password` | Browse, borrow, reserve, review |

> All three accounts are clickable quick-fill cards on the login page.

---

## Features

### 🔐 Authentication
- Session-based PHP login with bcrypt password hashing
- Google SSO button (stub — ready to wire up OAuth)
- Automatic redirect to login when session expires
- Role-based UI — menus and buttons adapt per role

---

### 📖 Book Catalog
- Add, edit, and delete books with full metadata: title, author, ISBN, genre, publisher, year, language, pages, shelf location, tags, cover image URL
- Grid view and list view toggle
- Live search by title, author, or keyword
- Filter by genre and availability status
- Availability badge per book (available / checked out / reserved / maintenance)
- Star rating display pulled from member reviews
- Copies tracker — shows available out of total

---

### 📤 Circulation (Check-out / Check-in)
- Staff can check out a book to any member in one form
- 14-day loan period assigned automatically
- Renew a checkout (extends due date by 14 days)
- Return a book — fine calculated automatically on check-in
- Active checkouts table with colour-coded overdue rows
- Full history table with status filter (active / returned / overdue / lost)

---

### 💰 Fine Management
- $0.50 per day for every overdue day
- Fine displayed on the checkout row
- "Pay Fine" button marks it as paid instantly
- Checkout is blocked if a member has more than $5.00 in unpaid fines

---

### 🔖 Reservations
- Members can reserve any book (available or not)
- Reservations expire automatically after 3 days
- Members can cancel a pending reservation
- Staff see all reservations across the library

---

### ⭐ Reviews & Ratings
- Members leave a 1–5 star rating plus an optional comment
- One review per member per book (editing updates the existing one)
- Reviews displayed inside the book detail modal with reviewer name and date
- Average rating shown on every book card

---

### 📊 Dashboard
- Live stats cards: total books, available copies, active members, active checkouts, overdue count, outstanding fines
- Top borrowed books ranked list
- Genre activity bar chart
- Recent checkouts feed

---

### 👥 Member Management *(admin / librarian)*
- View all members with role, status, membership number, and join date
- Add a new member with role assignment (admin / librarian / member)
- Edit name, email, phone, role
- Delete a member (with confirmation)
- Search members by name, username, or email

---

### 📋 Audit Log *(admin only)*
- Every significant action is recorded: logins, logouts, checkouts, returns, book CRUD, fines paid, reservations
- Displays: timestamp, username, action type, entity, details, IP address
- Colour-coded action badges

---

### 🤖 AI Features *(powered by Groq · llama-3.3-70b-versatile)*

| Feature | Who | Description |
|---|---|---|
| **Personalised Recommendations** | All | Analyses your borrowing history and suggests 5 books from the catalog with a reason for each |
| **AI Book Description** | Staff | Type a title and author in the Add Book form → one click generates a description |
| **Reading Insights** | Staff | Asks AI for a library health summary, genre activity breakdown, and monthly trend chart |
| **Overdue Risk Analysis** | Staff | Scores every active checkout as High / Medium / Low risk with an AI-written reason |
| **AI Library Insights** *(new)* | Staff | Full library health report: collection gaps, frequently borrowed candidates, strategic recommendations |
| **Chat Assistant** | All | Floating chat widget — ask anything about library policies, books, or your account |

---

### 🔍 Advanced Search
- Dedicated search view with combined keyword + genre + status filters
- Clear button resets all filters
- Results count displayed above the grid

---

### 🎨 UI / UX
- Navy and gold design system with CSS custom properties
- Sidebar navigation with role-based visibility (`.admin-only`, `.staff-only`)
- Toast notifications (success / error / warning / info)
- Loading overlay on startup
- Responsive layout — sidebar collapses on mobile with hamburger toggle
- All modals closable by clicking the backdrop or the ✕ button

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | PHP 8+ with PDO, session auth, action-based REST router |
| Database | MySQL 8 (XAMPP) |
| Frontend | Vanilla JS ES Modules — no framework, no build step |
| Styling | CSS custom properties design system |
| AI | Groq Cloud API (`llama-3.3-70b-versatile`) |

---

## Project Structure

```
library/
├── api/
│   ├── index.php                  # REST router (GET / POST / PUT / DELETE)
│   ├── config/
│   │   ├── database.php           # PDO singleton
│   │   └── ai_config.php          # Groq key, model, fine rate constants
│   ├── controllers/
│   │   ├── AuthController.php     # Login, logout, SSO stub, user CRUD
│   │   ├── BookController.php     # Book CRUD, genres, statistics
│   │   ├── CirculationController.php  # Checkout, checkin, renew, fines
│   │   ├── ReservationController.php  # Reserve, cancel, auto-expiry
│   │   ├── ReviewController.php   # Ratings and comments
│   │   ├── AuditController.php    # Audit log (admin)
│   │   └── AIController.php       # All AI endpoints incl. ai_book_insights
│   └── middleware/
│       └── Auth.php               # requireLogin, requireRole, session helpers
├── css/
│   └── styles.css
├── database/
│   └── schema.sql                 # Full schema + seed data
├── js/
│   ├── app.js                     # Main SPA controller
│   ├── auth.js                    # Auth guard (redirects to login.html)
│   └── services/
│       ├── AuthService.js
│       ├── BookService.js
│       ├── CirculationService.js
│       ├── ReservationService.js
│       └── AIService.js
├── index.html                     # Single-page application shell
├── login.html
└── seed-users.php                 # One-shot user seeder / resetter
```

---

## Business Rules

| Rule | Value |
|---|---|
| Loan period | 14 days |
| Max active checkouts per member | 5 books |
| Fine rate | $0.50 per overdue day |
| Checkout blocked when unpaid fines exceed | $5.00 |
| Reservation expiry | 3 days |

---

## License

MIT — free to use and modify.
