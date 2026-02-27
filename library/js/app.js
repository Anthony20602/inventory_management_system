/**
 * app.js – Main Application Controller
 * Aspire Library Management System
 */

import { requireAuth }         from './auth.js';
import { AuthService }         from './services/AuthService.js';
import { BookService }         from './services/BookService.js';
import { CirculationService }  from './services/CirculationService.js';
import { ReservationService }  from './services/ReservationService.js';
import { AIService }           from './services/AIService.js';

// ============================================================
// State
// ============================================================
const state = {
    user:          null,
    genres:        [],
    books:          [],
    currentView:   'dashboard',
    bookSearch:    '',
    bookGenre:     '',
    bookStatus:    '',
    editing:       { bookId: null, memberId: null },
    deleting:      { bookId: null },
    reviewRating:  0,
    viewMode:      'grid',  // grid | list
};

// ============================================================
// Toast
// ============================================================
function toast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `
        <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
        <span style="flex:1;">${message}</span>
        <span class="toast-close" onclick="this.parentElement.remove()">✕</span>`;
    container.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, duration);
}

// ============================================================
// Navigation
// ============================================================
function navigateTo(viewName) {
    state.currentView = viewName;

    document.querySelectorAll('.tab-panel[id^="view-"]').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-item[data-view]').forEach(n => n.classList.remove('active'));

    const panel = document.getElementById(`view-${viewName}`);
    if (panel) panel.classList.add('active');

    const navItem = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (navItem) navItem.classList.add('active');

    const titles = {
        dashboard:       'Dashboard',
        books:           'Book Catalog',
        search:          'Search Books',
        circulation:     'Circulation',
        'my-checkouts':  'My Checkouts',
        reservations:    'Reservations',
        members:         'Members',
        audit:           'Audit Log',
        recommendations: 'AI Recommendations',
        'ai-insights':   'AI Insights',
        'overdue-risk':  'Overdue Risk Analysis',
    };
    document.getElementById('viewTitle').textContent = titles[viewName] || viewName;

    // Lazy-load view data
    switch (viewName) {
        case 'dashboard':       loadDashboard();      break;
        case 'books':           loadBooks();           break;
        case 'circulation':     loadCirculation();     break;
        case 'my-checkouts':    loadMyCheckouts();     break;
        case 'reservations':    loadReservations();    break;
        case 'members':         loadMembers();         break;
        case 'audit':           loadAuditLog();        break;
        case 'recommendations': loadRecommendations(); break;
        case 'ai-insights':     loadInsights();        break;
        case 'overdue-risk':    break; // loaded on button click
    }
}

// ============================================================
// Expose globally so inline onclick= can call it
// ============================================================
window.app = { navigateTo, toast };

// ============================================================
// Modal helpers
// ============================================================
function openModal(id)  { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

// Close modal on backdrop click
document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
        if (e.target === backdrop) closeModal(backdrop.id);
    });
});
// Close on ✕ buttons
document.querySelectorAll('[data-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.modal));
});

// ============================================================
// Helpers
// ============================================================
function statusBadge(status) {
    const map = {
        available:   'badge-success',
        checked_out: 'badge-danger',
        reserved:    'badge-warning',
        maintenance: 'badge-gray',
        lost:        'badge-danger',
    };
    const label = status.replace('_', ' ');
    return `<span class="badge ${map[status] || 'badge-gray'}">${label}</span>`;
}

function checkoutStatusBadge(status) {
    const map = {
        active:   'badge-info',
        returned: 'badge-success',
        overdue:  'badge-danger',
        lost:     'badge-danger',
    };
    return `<span class="badge ${map[status] || 'badge-gray'}">${status}</span>`;
}

function stars(avg) {
    const full  = Math.round(avg);
    let s = '';
    for (let i = 1; i <= 5; i++) {
        s += `<span style="color:${i <= full ? '#FBBF24' : '#D1D5DB'}">★</span>`;
    }
    return `<span style="font-size:13px;">${s}</span>`;
}

function bookCoverHTML(book, height = 180) {
    const colours = ['#312E81','#1E3A5F','#064E3B','#7C2D12','#1F2937','#4C1D95'];
    const colour  = colours[book.id % colours.length];
    if (book.cover_url) {
        return `<img src="${book.cover_url}" alt="${book.title}" style="width:100%;height:${height}px;object-fit:cover;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
                <div style="display:none;height:${height}px;background:${colour};align-items:center;justify-content:center;font-size:40px;">📖</div>`;
    }
    return `<div style="height:${height}px;background:${colour};display:flex;align-items:center;justify-content:center;font-size:40px;">📖</div>`;
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
}

function isOverdue(dueDate, status) {
    return (status === 'active' || status === 'overdue') && new Date(dueDate) < new Date();
}

// ============================================================
// Dashboard
// ============================================================
async function loadDashboard() {
    const [statsRes, checkoutsRes] = await Promise.all([
        BookService.getStatistics(),
        CirculationService.getCheckouts({ limit: 10 }),
    ]);

    if (statsRes.success) renderStats(statsRes.data);
    if (checkoutsRes.success) renderRecentCheckouts(checkoutsRes.data);
}

function renderStats(data) {
    document.getElementById('statsGrid').innerHTML = `
        <div class="stat-card primary">
            <div class="stat-icon">📚</div>
            <div class="stat-value">${data.total_books || 0}</div>
            <div class="stat-label">Total Books</div>
        </div>
        <div class="stat-card success">
            <div class="stat-icon">✅</div>
            <div class="stat-value">${data.available_books || 0}</div>
            <div class="stat-label">Available Copies</div>
        </div>
        <div class="stat-card info">
            <div class="stat-icon">👥</div>
            <div class="stat-value">${data.total_members || 0}</div>
            <div class="stat-label">Members</div>
        </div>
        <div class="stat-card ${data.overdue_checkouts > 0 ? 'danger' : 'warning'}">
            <div class="stat-icon">📤</div>
            <div class="stat-value">${data.active_checkouts || 0}</div>
            <div class="stat-label">Active Checkouts <small style="color:var(--danger-color);font-size:11px;">${data.overdue_checkouts > 0 ? `(${data.overdue_checkouts} overdue)` : ''}</small></div>
        </div>
        <div class="stat-card warning">
            <div class="stat-icon">🔖</div>
            <div class="stat-value">${data.pending_reservations || 0}</div>
            <div class="stat-label">Pending Reservations</div>
        </div>
        <div class="stat-card ${data.total_fines > 0 ? 'danger' : 'success'}">
            <div class="stat-icon">💰</div>
            <div class="stat-value">$${parseFloat(data.total_fines || 0).toFixed(2)}</div>
            <div class="stat-label">Outstanding Fines</div>
        </div>
    `;

    // Update nav badge
    if (data.overdue_checkouts > 0) {
        const badge = document.getElementById('overdueNavBadge');
        badge.textContent = data.overdue_checkouts;
        badge.classList.remove('hidden');
    }

    // Top books
    if (data.top_books?.length) {
        document.getElementById('topBooksCard').innerHTML = data.top_books.map((b, i) => `
            <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--gray-100);">
                <div style="width:24px;height:24px;background:var(--primary-${i<3?600:200});color:${i<3?'#fff':'var(--primary-600)'};border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;flex-shrink:0;">${i+1}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${b.title}</div>
                    <div style="font-size:11px;color:var(--text-muted);">${b.author}</div>
                </div>
                <div style="font-size:12px;font-weight:700;color:var(--primary-600);">${b.borrow_count}×</div>
            </div>`).join('');
    } else {
        document.getElementById('topBooksCard').innerHTML = '<div class="empty-state" style="padding:30px;"><div class="empty-state-icon" style="font-size:30px;">📊</div><div class="empty-state-text">No checkout data yet</div></div>';
    }

    // Genre stats
    if (data.popular_genres?.length) {
        const max = Math.max(...data.popular_genres.map(g => g.checkout_count));
        document.getElementById('genreStatsCard').innerHTML = data.popular_genres.map(g => `
            <div style="margin-bottom:12px;">
                <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:12px;">
                    <span style="font-weight:600;">${g.name}</span>
                    <span style="color:var(--text-muted);">${g.checkout_count} checkouts</span>
                </div>
                <div style="background:var(--gray-100);border-radius:4px;height:8px;overflow:hidden;">
                    <div style="width:${(g.checkout_count/max*100).toFixed(1)}%;height:100%;background:${g.color || 'var(--primary-600)'};border-radius:4px;"></div>
                </div>
            </div>`).join('');
    } else {
        document.getElementById('genreStatsCard').innerHTML = '<div class="empty-state" style="padding:30px;"><div class="empty-state-icon" style="font-size:30px;">📚</div><div class="empty-state-text">No genre data yet</div></div>';
    }
}

function renderRecentCheckouts(checkouts) {
    if (!checkouts.length) {
        document.getElementById('recentCheckoutsTable').innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔄</div><div class="empty-state-text">No recent checkouts</div></div>';
        return;
    }
    document.getElementById('recentCheckoutsTable').innerHTML = `
        <div class="table-wrapper">
            <table>
                <thead><tr><th>Book</th><th>Member</th><th>Due Date</th><th>Status</th></tr></thead>
                <tbody>${checkouts.slice(0,8).map(c => `
                    <tr>
                        <td><div style="font-weight:600;font-size:13px;">${c.book_title}</div><div style="font-size:11px;color:var(--text-muted);">${c.author}</div></td>
                        <td><div style="font-size:13px;">${c.member_name}</div><div style="font-size:11px;color:var(--text-muted);">${c.membership_no || ''}</div></td>
                        <td style="font-size:13px;${isOverdue(c.due_date, c.status)?'color:var(--danger-color);font-weight:700;':''}">${formatDate(c.due_date)}</td>
                        <td>${checkoutStatusBadge(isOverdue(c.due_date, c.status) && c.status === 'active' ? 'overdue' : c.status)}</td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>`;
}

// ============================================================
// Books
// ============================================================
let searchDebounce;

async function loadBooks() {
    const params = {};
    if (state.bookSearch) params.search = state.bookSearch;
    if (state.bookGenre)  params.genre  = state.bookGenre;
    if (state.bookStatus) params.status = state.bookStatus;

    const res = await BookService.getBooks(params);
    if (res.success) {
        state.books = res.data;
        if (state.viewMode === 'grid') renderBooksGrid(res.data);
        else renderBooksList(res.data);
    }
}

function renderBooksGrid(books) {
    document.getElementById('booksGrid').classList.remove('hidden');
    document.getElementById('booksListView').classList.add('hidden');

    if (!books.length) {
        document.getElementById('booksGrid').innerHTML = `
            <div class="empty-state" style="grid-column:1/-1;">
                <div class="empty-state-icon">📚</div>
                <div class="empty-state-title">No books found</div>
                <div class="empty-state-text">Try adjusting your search or filters.</div>
                ${state.user?.role !== 'member' ? '<button class="btn btn-primary" id="emptyAddBook">+ Add First Book</button>' : ''}
            </div>`;
        document.getElementById('emptyAddBook')?.addEventListener('click', openAddBookModal);
        return;
    }

    document.getElementById('booksGrid').innerHTML = books.map(book => `
        <div class="book-card" data-book-id="${book.id}">
            <div class="book-cover" style="cursor:pointer;" onclick="app.openBookDetail(${book.id})">
                ${bookCoverHTML(book)}
                <div class="book-availability ${book.status}">${book.status.replace('_',' ')}</div>
            </div>
            <div class="book-body">
                <div class="book-title" style="cursor:pointer;" onclick="app.openBookDetail(${book.id})">${book.title}</div>
                <div class="book-author">${book.author}</div>
                ${book.genre_name ? `<div class="book-genre-tag" style="background:${book.genre_color||'#6366F1'}">${book.genre_name}</div>` : ''}
                <div class="book-meta">
                    <span class="book-meta-item">📄 ${book.available_copies}/${book.total_copies}</span>
                    ${book.published_year ? `<span class="book-meta-item">📅 ${book.published_year}</span>` : ''}
                </div>
                <div>${stars(parseFloat(book.avg_rating))} <span style="font-size:11px;color:var(--text-muted);">(${book.review_count})</span></div>
            </div>
            <div class="book-actions">
                <button class="btn btn-sm ${book.available_copies > 0 ? 'btn-success' : 'btn-secondary'}"
                        style="flex:1;" onclick="app.openBookDetail(${book.id})">
                    ${book.available_copies > 0 ? '📤 Borrow' : '🔖 Reserve'}
                </button>
                ${state.user?.role !== 'member' ? `
                <button class="btn btn-ghost btn-sm btn-icon" title="Edit" onclick="app.openEditBook(${book.id})">✏️</button>
                <button class="btn btn-ghost btn-sm btn-icon" title="Delete" onclick="app.openDeleteBook(${book.id},'${book.title.replace(/'/g,"\\'")}')">🗑️</button>
                ` : ''}
            </div>
        </div>`).join('');
}

function renderBooksList(books) {
    document.getElementById('booksGrid').classList.add('hidden');
    document.getElementById('booksListView').classList.remove('hidden');

    if (!books.length) {
        document.getElementById('booksListBody').innerHTML = `
            <tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text-muted);">No books found.</td></tr>`;
        return;
    }

    document.getElementById('booksListBody').innerHTML = books.map(book => `
        <tr>
            <td>
                <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:36px;height:48px;border-radius:4px;overflow:hidden;flex-shrink:0;">${bookCoverHTML(book, 48)}</div>
                    <div>
                        <div style="font-weight:600;cursor:pointer;" onclick="app.openBookDetail(${book.id})">${book.title}</div>
                        <div style="font-size:11px;color:var(--text-muted);">${book.isbn || '—'}</div>
                    </div>
                </div>
            </td>
            <td>${book.author}</td>
            <td>${book.genre_name ? `<span class="badge" style="background:${book.genre_color||'#6366F1'}20;color:${book.genre_color||'#6366F1'};">${book.genre_name}</span>` : '—'}</td>
            <td style="font-size:12px;color:var(--text-muted);">${book.isbn || '—'}</td>
            <td><span style="font-weight:600;">${book.available_copies}</span>/<span style="color:var(--text-muted);">${book.total_copies}</span></td>
            <td>${statusBadge(book.status)}</td>
            <td>${stars(parseFloat(book.avg_rating))}</td>
            <td class="staff-only">
                <div style="display:flex;gap:4px;">
                    <button class="btn btn-ghost btn-sm btn-icon" onclick="app.openEditBook(${book.id})" title="Edit">✏️</button>
                    <button class="btn btn-ghost btn-sm btn-icon" onclick="app.openDeleteBook(${book.id},'${book.title.replace(/'/g,"\\'")}')">🗑️</button>
                </div>
            </td>
        </tr>`).join('');
}

// ============================================================
// Book Detail
// ============================================================
async function openBookDetail(bookId) {
    const res = await BookService.getBook(bookId);
    if (!res.success) { toast('Failed to load book details.', 'error'); return; }

    const book = res.data;
    document.getElementById('detailTitle').textContent = book.title;
    document.getElementById('detailAuthor').textContent = `by ${book.author}`;

    const reviewsHTML = book.reviews?.length
        ? book.reviews.map(r => `
            <div style="padding:10px 0;border-bottom:1px solid var(--gray-100);">
                <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px;">
                    <div style="width:28px;height:28px;border-radius:50%;background:var(--primary-100);color:var(--primary-700);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;">${r.full_name?.charAt(0) || 'U'}</div>
                    <div>
                        <div style="font-weight:600;font-size:12px;">${r.full_name}</div>
                        <div>${stars(r.rating)}</div>
                    </div>
                    <div style="margin-left:auto;font-size:11px;color:var(--text-muted);">${formatDate(r.created_at)}</div>
                </div>
                ${r.comment ? `<div style="font-size:13px;color:var(--text-secondary);margin-left:36px;">${r.comment}</div>` : ''}
            </div>`).join('')
        : '<div style="color:var(--text-muted);font-size:13px;text-align:center;padding:20px 0;">No reviews yet. Be the first!</div>';

    document.getElementById('bookDetailBody').innerHTML = `
        <div style="display:flex;gap:20px;flex-wrap:wrap;">
            <div style="width:140px;height:200px;border-radius:8px;overflow:hidden;flex-shrink:0;box-shadow:var(--shadow-md);">
                ${bookCoverHTML(book, 200)}
            </div>
            <div style="flex:1;min-width:240px;">
                <div style="margin-bottom:12px;">
                    ${book.genre_name ? `<span class="badge" style="background:${book.genre_color||'#6366F1'}20;color:${book.genre_color||'#6366F1'};">${book.genre_name}</span>` : ''}
                    ${statusBadge(book.status)}
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;margin-bottom:16px;">
                    ${book.isbn ? `<div><span style="color:var(--text-muted);">ISBN:</span> ${book.isbn}</div>` : ''}
                    ${book.publisher ? `<div><span style="color:var(--text-muted);">Publisher:</span> ${book.publisher}</div>` : ''}
                    ${book.published_year ? `<div><span style="color:var(--text-muted);">Year:</span> ${book.published_year}</div>` : ''}
                    ${book.language ? `<div><span style="color:var(--text-muted);">Language:</span> ${book.language}</div>` : ''}
                    ${book.pages ? `<div><span style="color:var(--text-muted);">Pages:</span> ${book.pages}</div>` : ''}
                    ${book.location ? `<div><span style="color:var(--text-muted);">Location:</span> ${book.location}</div>` : ''}
                    <div><span style="color:var(--text-muted);">Copies:</span> <strong>${book.available_copies}</strong> of ${book.total_copies} available</div>
                </div>
                <div style="margin-bottom:12px;">
                    ${stars(parseFloat(book.avg_rating))}
                    <span style="font-size:12px;color:var(--text-muted);margin-left:4px;">${parseFloat(book.avg_rating).toFixed(1)} (${book.review_count} reviews)</span>
                </div>
                ${book.description ? `<p style="font-size:13px;color:var(--text-secondary);line-height:1.6;">${book.description}</p>` : ''}
                ${book.tags ? `<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;">${book.tags.split(',').map(t=>`<span class="badge badge-gray">${t.trim()}</span>`).join('')}</div>` : ''}
            </div>
        </div>
        <div style="margin-top:24px;">
            <div style="font-weight:700;font-size:14px;margin-bottom:12px;">📝 Reviews</div>
            ${reviewsHTML}
        </div>`;

    // Footer actions
    const isAvail = book.available_copies > 0;
    document.getElementById('bookDetailFooter').innerHTML = `
        <button class="btn btn-secondary" data-modal="bookDetailModal">Close</button>
        <button class="btn btn-primary btn-sm" onclick="app.openReview(${book.id},'${book.title.replace(/'/g,"\\'")}')">⭐ Review</button>
        ${state.user?.role === 'member' && isAvail ? `<button class="btn btn-success" onclick="app.memberReserve(${book.id})">🔖 Reserve</button>` : ''}
        ${state.user?.role !== 'member' && isAvail ? `<button class="btn btn-primary" onclick="app.quickCheckout(${book.id},'${book.title.replace(/'/g,"\\'")}')">📤 Check Out</button>` : ''}
        ${!isAvail ? `<button class="btn btn-warning" onclick="app.memberReserve(${book.id})">🔖 Reserve</button>` : ''}
    `;

    document.querySelectorAll('[data-modal]').forEach(btn => {
        btn.addEventListener('click', () => closeModal(btn.dataset.modal));
    });

    openModal('bookDetailModal');
}

// ============================================================
// Add / Edit Book
// ============================================================
function openAddBookModal() {
    state.editing.bookId = null;
    document.getElementById('bookModalTitle').textContent = 'Add New Book';
    document.getElementById('bookId').value = '';
    ['bookTitle','bookAuthor','bookIsbn','bookDescription','bookPublisher','bookYear',
     'bookLocation','bookCover','bookTags'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('bookCopies').value = 1;
    document.getElementById('bookGenre').value = '';
    document.getElementById('bookLanguage').value = 'English';
    document.getElementById('bookPages').value = '';
    openModal('bookModal');
}

async function openEditBook(bookId) {
    const res = await BookService.getBook(bookId);
    if (!res.success) { toast('Failed to load book.', 'error'); return; }

    const b = res.data;
    state.editing.bookId = bookId;
    document.getElementById('bookModalTitle').textContent = 'Edit Book';
    document.getElementById('bookId').value     = b.id;
    document.getElementById('bookTitle').value       = b.title || '';
    document.getElementById('bookAuthor').value      = b.author || '';
    document.getElementById('bookIsbn').value        = b.isbn || '';
    document.getElementById('bookGenre').value       = b.genre_id || '';
    document.getElementById('bookDescription').value = b.description || '';
    document.getElementById('bookPublisher').value   = b.publisher || '';
    document.getElementById('bookYear').value        = b.published_year || '';
    document.getElementById('bookCopies').value      = b.total_copies || 1;
    document.getElementById('bookLocation').value    = b.location || '';
    document.getElementById('bookCover').value       = b.cover_url || '';
    document.getElementById('bookTags').value        = b.tags || '';
    document.getElementById('bookLanguage').value    = b.language || 'English';
    document.getElementById('bookPages').value       = b.pages || '';
    openModal('bookModal');
}

async function saveBook() {
    const id = document.getElementById('bookId').value;
    const data = {
        isbn:          document.getElementById('bookIsbn').value.trim(),
        title:         document.getElementById('bookTitle').value.trim(),
        author:        document.getElementById('bookAuthor').value.trim(),
        genre_id:      document.getElementById('bookGenre').value || null,
        description:   document.getElementById('bookDescription').value.trim(),
        publisher:     document.getElementById('bookPublisher').value.trim(),
        published_year: document.getElementById('bookYear').value || null,
        total_copies:  parseInt(document.getElementById('bookCopies').value) || 1,
        location:      document.getElementById('bookLocation').value.trim(),
        cover_url:     document.getElementById('bookCover').value.trim(),
        tags:          document.getElementById('bookTags').value.trim(),
        language:      document.getElementById('bookLanguage').value,
        pages:         document.getElementById('bookPages').value || null,
    };

    if (!data.title || !data.author) { toast('Title and author are required.', 'error'); return; }

    const btn = document.getElementById('saveBookBtn');
    btn.disabled = true;
    btn.textContent = 'Saving…';

    try {
        const res = id
            ? await BookService.updateBook({ id, ...data })
            : await BookService.createBook(data);

        if (res.success) {
            toast(id ? 'Book updated!' : 'Book added!', 'success');
            closeModal('bookModal');
            loadBooks();
        } else {
            toast(res.error || 'Failed to save book.', 'error');
        }
    } finally {
        btn.disabled = false;
        btn.textContent = '💾 Save Book';
    }
}

function openDeleteBook(bookId, title) {
    state.deleting.bookId = bookId;
    document.getElementById('deleteBookName').textContent = `"${title}" will be permanently deleted.`;
    openModal('deleteModal');
}

async function confirmDelete() {
    if (!state.deleting.bookId) return;
    const res = await BookService.deleteBook(state.deleting.bookId);
    if (res.success) {
        toast('Book deleted.', 'success');
        closeModal('deleteModal');
        loadBooks();
    } else {
        toast(res.error || 'Failed to delete book.', 'error');
    }
}

// ============================================================
// Circulation
// ============================================================
async function loadCirculation() {
    await Promise.all([loadActiveCheckouts(), loadCheckoutDropdowns()]);
}

async function loadActiveCheckouts() {
    const res = await CirculationService.getCheckouts({ status: 'active' });
    if (!res.success) return;

    const tbody = document.getElementById('activeCheckoutsBody');
    if (!res.data.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-muted);">No active checkouts.</td></tr>`;
        return;
    }

    tbody.innerHTML = res.data.map(c => {
        const overdue = isOverdue(c.due_date, c.status);
        return `<tr ${overdue ? 'style="background:var(--danger-light);"' : ''}>
            <td>${c.id}</td>
            <td><div style="font-weight:600;font-size:13px;">${c.book_title}</div><div style="font-size:11px;color:var(--text-muted);">${c.isbn||''}</div></td>
            <td><div>${c.member_name}</div><div style="font-size:11px;color:var(--text-muted);">${c.membership_no||''}</div></td>
            <td>${formatDate(c.checkout_date)}</td>
            <td style="${overdue ? 'color:var(--danger-color);font-weight:700;' : ''}">${formatDate(c.due_date)}</td>
            <td>${checkoutStatusBadge(overdue ? 'overdue' : c.status)}</td>
            <td>${c.fine_amount > 0 ? `<span style="color:var(--danger-color);font-weight:700;">$${parseFloat(c.fine_amount).toFixed(2)}</span>` : '—'}</td>
            <td>
                <div style="display:flex;gap:4px;">
                    <button class="btn btn-success btn-sm" onclick="app.doCheckin(${c.id})">📥 Return</button>
                    <button class="btn btn-secondary btn-sm" onclick="app.doRenew(${c.id})">↻ Renew</button>
                    ${c.fine_amount > 0 && !c.fine_paid ? `<button class="btn btn-warning btn-sm" onclick="app.payFine(${c.id})">💰 Pay Fine</button>` : ''}
                </div>
            </td>
        </tr>`;
    }).join('');
}

async function loadCheckoutDropdowns() {
    const [booksRes, membersRes] = await Promise.all([
        BookService.getBooks({ status: 'available' }),
        AuthService.getMembers(),
    ]);

    if (booksRes.success) {
        const sel = document.getElementById('checkoutBookSelect');
        sel.innerHTML = '<option value="">Select a book…</option>' +
            booksRes.data.map(b => `<option value="${b.id}">${b.title} (${b.available_copies} avail.)</option>`).join('');
    }
    if (membersRes.success) {
        const sel = document.getElementById('checkoutMemberSelect');
        sel.innerHTML = '<option value="">Select a member…</option>' +
            membersRes.data.filter(m => m.role === 'member').map(m => `<option value="${m.id}">${m.full_name} (${m.membership_no||''})</option>`).join('');
    }
}

async function doCheckin(checkoutId) {
    const res = await CirculationService.checkin(checkoutId);
    if (res.success) {
        toast(res.message, 'success');
        loadActiveCheckouts();
    } else {
        toast(res.error || 'Failed to check in.', 'error');
    }
}

async function doRenew(checkoutId) {
    const res = await CirculationService.renew(checkoutId);
    if (res.success) {
        toast(res.message, 'success');
        loadActiveCheckouts();
    } else {
        toast(res.error || 'Failed to renew.', 'error');
    }
}

async function payFine(checkoutId) {
    const res = await CirculationService.payFine(checkoutId);
    if (res.success) {
        toast('Fine marked as paid.', 'success');
        loadActiveCheckouts();
    } else {
        toast(res.error || 'Failed.', 'error');
    }
}

async function quickCheckout(bookId, title) {
    const membersRes = await AuthService.getMembers();
    if (!membersRes.success) { toast('Failed to load members.', 'error'); return; }

    const member = prompt(`Check out "${title}"\nEnter member ID or leave blank to cancel:\n${membersRes.data.filter(m=>m.role==='member').map(m=>`${m.id}: ${m.full_name}`).join('\n')}`);
    if (!member) return;

    const res = await CirculationService.checkout(bookId, parseInt(member));
    if (res.success) {
        toast(res.message, 'success');
        closeModal('bookDetailModal');
        loadBooks();
    } else {
        toast(res.error || 'Checkout failed.', 'error');
    }
}

// ============================================================
// My Checkouts
// ============================================================
async function loadMyCheckouts() {
    const res = await CirculationService.getCheckouts();
    const tbody = document.getElementById('myCheckoutsBody');

    if (!res.success || !res.data.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--text-muted);">
            <div style="font-size:36px;margin-bottom:8px;">📚</div>
            <div>No checkouts yet. Browse the catalog to borrow books!</div>
            <button class="btn btn-primary btn-sm" style="margin-top:12px;" onclick="app.navigateTo('books')">Browse Books</button>
        </td></tr>`;
        return;
    }

    tbody.innerHTML = res.data.map(c => {
        const overdue = isOverdue(c.due_date, c.status);
        return `<tr ${overdue ? 'style="background:rgba(239,68,68,.05);"' : ''}>
            <td><div style="font-weight:600;">${c.book_title}</div></td>
            <td>${c.author}</td>
            <td>${formatDate(c.checkout_date)}</td>
            <td style="${overdue ?'color:var(--danger-color);font-weight:700;':''}">
                ${formatDate(c.due_date)}
                ${overdue ? '<br><span style="font-size:11px;">OVERDUE</span>' : ''}
            </td>
            <td>${checkoutStatusBadge(overdue && c.status === 'active' ? 'overdue' : c.status)}</td>
            <td>${c.fine_amount > 0 ? `<span style="color:var(--danger-color);">$${parseFloat(c.fine_amount).toFixed(2)}</span>` : '—'}</td>
            <td>
                ${c.status === 'active'
                    ? `<button class="btn btn-secondary btn-sm" onclick="app.doRenew(${c.id})">↻ Renew</button>`
                    : `<button class="btn btn-primary btn-sm" onclick="app.openReview(${c.book_id},'')">⭐ Review</button>`}
            </td>
        </tr>`;
    }).join('');
}

// ============================================================
// Reservations
// ============================================================
async function loadReservations() {
    const res = await ReservationService.getReservations();
    const tbody = document.getElementById('reservationsBody');

    if (!res.success || !res.data.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--text-muted);">No reservations.</td></tr>`;
        return;
    }

    tbody.innerHTML = res.data.map(r => `
        <tr>
            <td><div style="font-weight:600;">${r.title}</div><div style="font-size:11px;color:var(--text-muted);">${r.author}</div></td>
            <td>${formatDate(r.reserved_at)}</td>
            <td>${formatDate(r.expires_at)}</td>
            <td><span class="badge badge-${r.status === 'pending' ? 'warning' : r.status === 'fulfilled' ? 'success' : 'gray'}">${r.status}</span></td>
            <td>${r.status === 'pending' ? `<button class="btn btn-danger btn-sm" onclick="app.cancelReservation(${r.id})">✕ Cancel</button>` : '—'}</td>
        </tr>`).join('');
}

async function memberReserve(bookId) {
    const res = await ReservationService.reserve(bookId);
    if (res.success) {
        toast(res.message, 'success');
        closeModal('bookDetailModal');
    } else {
        toast(res.error || 'Reservation failed.', 'error');
    }
}

async function cancelReservation(id) {
    const res = await ReservationService.cancel(id);
    if (res.success) { toast('Reservation cancelled.', 'success'); loadReservations(); }
    else toast(res.error || 'Failed.', 'error');
}

// ============================================================
// Members
// ============================================================
async function loadMembers() {
    const res = await AuthService.getMembers();
    if (!res.success) return;

    let members = res.data;
    const query = document.getElementById('memberSearchInput')?.value?.toLowerCase() || '';
    if (query) {
        members = members.filter(m =>
            m.full_name.toLowerCase().includes(query) ||
            m.username.toLowerCase().includes(query) ||
            (m.email || '').toLowerCase().includes(query)
        );
    }

    const roleColors = { admin: 'badge-danger', librarian: 'badge-warning', member: 'badge-info' };

    document.getElementById('membersBody').innerHTML = members.map(m => `
        <tr>
            <td><div style="font-weight:600;">${m.full_name}</div></td>
            <td style="font-family:monospace;font-size:12px;">${m.username}</td>
            <td style="font-size:12px;color:var(--text-muted);">${m.email || '—'}</td>
            <td style="font-family:monospace;font-size:12px;">${m.membership_no || '—'}</td>
            <td><span class="badge ${roleColors[m.role] || 'badge-gray'}">${m.role}</span></td>
            <td><span class="badge ${m.is_active ? 'badge-success' : 'badge-danger'}">${m.is_active ? 'Active' : 'Inactive'}</span></td>
            <td style="font-size:12px;color:var(--text-muted);">${formatDate(m.joined_at)}</td>
            <td class="admin-only">
                <div style="display:flex;gap:4px;">
                    <button class="btn btn-ghost btn-sm btn-icon" onclick="app.openEditMember(${m.id})" title="Edit">✏️</button>
                    <button class="btn btn-ghost btn-sm btn-icon" onclick="app.deleteMember(${m.id},'${m.full_name.replace(/'/g,"\\'")}')">🗑️</button>
                </div>
            </td>
        </tr>`).join('') || `<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-muted);">No members found.</td></tr>`;
}

function openAddMember() {
    state.editing.memberId = null;
    document.getElementById('memberModalTitle').textContent = 'Add Member';
    document.getElementById('memberId').value  = '';
    document.getElementById('memberName').value = '';
    document.getElementById('memberUsername').value = '';
    document.getElementById('memberEmail').value = '';
    document.getElementById('memberPassword').value = '';
    document.getElementById('memberPhone').value = '';
    document.getElementById('memberRole').value = 'member';
    document.getElementById('pwdRequired').textContent = '*';
    openModal('memberModal');
}

async function openEditMember(id) {
    const res = await AuthService.getMembers();
    if (!res.success) return;
    const m = res.data.find(x => x.id === id);
    if (!m) return;

    state.editing.memberId = id;
    document.getElementById('memberModalTitle').textContent = 'Edit Member';
    document.getElementById('memberId').value       = id;
    document.getElementById('memberName').value     = m.full_name;
    document.getElementById('memberUsername').value = m.username;
    document.getElementById('memberEmail').value    = m.email || '';
    document.getElementById('memberPassword').value = '';
    document.getElementById('memberPhone').value    = m.phone || '';
    document.getElementById('memberRole').value     = m.role;
    document.getElementById('pwdRequired').textContent = '';
    openModal('memberModal');
}

async function saveMember() {
    const id = document.getElementById('memberId').value;
    const data = {
        full_name: document.getElementById('memberName').value.trim(),
        username:  document.getElementById('memberUsername').value.trim(),
        email:     document.getElementById('memberEmail').value.trim(),
        password:  document.getElementById('memberPassword').value,
        phone:     document.getElementById('memberPhone').value.trim(),
        role:      document.getElementById('memberRole').value,
    };

    if (!data.full_name || !data.username) { toast('Name and username required.', 'error'); return; }
    if (!id && !data.password) { toast('Password required for new member.', 'error'); return; }

    const btn = document.getElementById('saveMemberBtn');
    btn.disabled = true;

    try {
        const res = id
            ? await AuthService.updateUser({ id, ...data })
            : await AuthService.createUser(data);

        if (res.success) {
            toast(id ? 'Member updated!' : 'Member added!', 'success');
            closeModal('memberModal');
            loadMembers();
        } else {
            toast(res.error || 'Failed.', 'error');
        }
    } finally {
        btn.disabled = false;
    }
}

async function deleteMember(id, name) {
    if (!confirm(`Delete member "${name}"? This cannot be undone.`)) return;
    const res = await AuthService.deleteUser(id);
    if (res.success) { toast('Member deleted.', 'success'); loadMembers(); }
    else toast(res.error || 'Failed.', 'error');
}

// ============================================================
// Audit Log
// ============================================================
async function loadAuditLog() {
    const res = await fetch('api/index.php?action=audit_log&limit=100');
    const data = await res.json();
    if (!data.success) return;

    const actionColors = {
        login: 'badge-info', logout: 'badge-gray', checkout: 'badge-warning',
        checkin: 'badge-success', create_book: 'badge-primary', delete_book: 'badge-danger',
        reserve: 'badge-info', fine_paid: 'badge-success',
    };

    document.getElementById('auditBody').innerHTML = data.data.map(log => `
        <tr>
            <td style="font-size:11px;color:var(--text-muted);white-space:nowrap;">${new Date(log.created_at).toLocaleString()}</td>
            <td style="font-size:12px;font-weight:600;">${log.username}</td>
            <td><span class="badge ${actionColors[log.action] || 'badge-gray'}" style="font-size:10px;">${log.action}</span></td>
            <td style="font-size:12px;">${log.entity_type || '—'} ${log.entity_id ? `#${log.entity_id}` : ''}</td>
            <td style="font-size:12px;color:var(--text-secondary);max-width:240px;">${log.details || '—'}</td>
            <td style="font-size:11px;color:var(--text-muted);">${log.ip_address || '—'}</td>
        </tr>`).join('') || `<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-muted);">No log entries.</td></tr>`;
}

// ============================================================
// Reviews
// ============================================================
let currentReviewBookId = null;

function openReview(bookId, bookName) {
    currentReviewBookId = bookId;
    document.getElementById('reviewBookId').value = bookId;
    document.getElementById('reviewBookName').textContent = bookName;
    document.getElementById('reviewComment').value = '';
    state.reviewRating = 0;
    updateStars(0);
    openModal('reviewModal');
}

function updateStars(val) {
    state.reviewRating = val;
    const labels = ['','Poor','Fair','Good','Very Good','Excellent'];
    document.getElementById('ratingLabel').textContent = val ? labels[val] : 'Click to rate';
    document.querySelectorAll('#starRating .star').forEach(s => {
        s.classList.toggle('active', parseInt(s.dataset.value) <= val);
    });
}

async function submitReview() {
    if (!state.reviewRating) { toast('Please select a rating.', 'error'); return; }
    const res = await fetch('api/index.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'add_review',
            book_id: currentReviewBookId,
            rating: state.reviewRating,
            comment: document.getElementById('reviewComment').value.trim(),
        }),
    });
    const data = await res.json();
    if (data.success) {
        toast('Review submitted! Thank you!', 'success');
        closeModal('reviewModal');
    } else {
        toast(data.error || 'Failed to submit review.', 'error');
    }
}

// ============================================================
// AI Recommendations
// ============================================================
async function loadRecommendations() {
    document.getElementById('recsContainer').innerHTML = `
        <div class="empty-state"><div><div class="spinner" style="margin:0 auto 12px;"></div>Getting your personalised picks…</div></div>`;

    const res = await AIService.getRecommendations();
    if (!res.success || !res.data?.length) {
        document.getElementById('recsContainer').innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">🤖</div>
                <div class="empty-state-title">No recommendations yet</div>
                <div class="empty-state-text">Borrow some books first so the AI can learn your preferences!</div>
                <button class="btn btn-primary" onclick="app.navigateTo('books')">Browse Books</button>
            </div>`;
        return;
    }

    document.getElementById('recsContainer').innerHTML = `
        <div style="font-size:14px;font-weight:700;margin-bottom:12px;color:var(--text-secondary);">Your Personalised Picks</div>
        <div class="books-grid">
            ${res.data.map(rec => `
            <div class="book-card" style="cursor:default;">
                <div style="height:120px;background:linear-gradient(135deg,var(--primary-800),var(--primary-600));display:flex;align-items:center;justify-content:center;font-size:40px;">📖</div>
                <div class="book-body">
                    <div class="book-title">${rec.title}</div>
                    <div class="book-author">${rec.author}</div>
                    <div style="margin-top:8px;font-size:12px;color:var(--gold-500);display:flex;gap:4px;align-items:flex-start;">
                        <span>🤖</span><span>${rec.reason}</span>
                    </div>
                </div>
                <div class="book-actions">
                    <button class="btn btn-primary btn-sm" style="width:100%;" onclick="app.searchForBook('${rec.title.replace(/'/g,"\\'")}')">Find in Catalog</button>
                </div>
            </div>`).join('')}
        </div>`;
}

function searchForBook(title) {
    navigateTo('search');
    setTimeout(() => {
        document.getElementById('advSearchInput').value = title;
        runAdvSearch();
    }, 100);
}

// ============================================================
// AI Insights
// ============================================================
async function loadInsights() {
    const res = await AIService.getInsights();
    if (!res.success) {
        document.getElementById('insightText').textContent = 'Failed to load insights.';
        return;
    }

    const lines = (res.insight || '').split('\n').filter(Boolean);
    document.getElementById('insightText').innerHTML = lines.map(l => `<div style="margin-bottom:6px;">${l}</div>`).join('');

    if (res.genre_stats?.length) {
        const max = Math.max(...res.genre_stats.map(g => g.total), 1);
        document.getElementById('genreActivityCard').innerHTML = res.genre_stats.map(g => `
            <div style="margin-bottom:10px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
                    <span style="font-weight:600;">${g.genre || 'Unknown'}</span>
                    <span style="color:var(--text-muted);">${g.total} total, ${g.overdue} overdue</span>
                </div>
                <div style="background:var(--gray-100);border-radius:4px;height:8px;overflow:hidden;">
                    <div style="width:${(g.total/max*100).toFixed(1)}%;height:100%;background:var(--primary-600);border-radius:4px;"></div>
                </div>
            </div>`).join('');
    }

    if (res.monthly?.length) {
        const max = Math.max(...res.monthly.map(m => m.count), 1);
        document.getElementById('monthlyTrendCard').innerHTML = `
            <div style="display:flex;align-items:flex-end;gap:6px;height:100px;">
                ${res.monthly.map(m => `
                    <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">
                        <div style="width:100%;background:var(--primary-600);border-radius:4px 4px 0 0;height:${(m.count/max*80)+20}px;"></div>
                        <div style="font-size:10px;color:var(--text-muted);writing-mode:vertical-lr;text-orientation:mixed;">${m.month.replace(/^\d{4}-/,'')}</div>
                        <div style="font-size:10px;font-weight:700;">${m.count}</div>
                    </div>`).join('')}
            </div>`;
    }
}

// ============================================================
// Overdue Risk
// ============================================================
async function loadOverdueRisk() {
    const container = document.getElementById('riskTableContainer');
    container.innerHTML = `<div style="text-align:center;padding:40px;"><div class="spinner" style="margin:0 auto;"></div><div style="margin-top:12px;color:var(--text-muted);">Analysing risk with AI…</div></div>`;

    const res = await AIService.getOverdueRisk();
    if (!res.success || !res.data?.length) {
        container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">✅</div><div class="empty-state-title">No active checkouts to analyse</div></div>`;
        return;
    }

    container.innerHTML = `
        <div class="table-wrapper">
            <table>
                <thead><tr><th>#</th><th>Book</th><th>Member</th><th>Due</th><th>Days Left</th><th>Past Overdue</th><th>Risk</th><th>Reason</th></tr></thead>
                <tbody>${res.data.map(c => `
                    <tr>
                        <td>${c.id}</td>
                        <td style="font-weight:600;font-size:13px;">${c.title}</td>
                        <td><div>${c.member_name}</div><div style="font-size:11px;color:var(--text-muted);">${c.membership_no||''}</div></td>
                        <td>${formatDate(c.due_date)}</td>
                        <td style="font-weight:700;color:${(c.days_remaining??0)<3?'var(--danger-color)':'var(--success-color)'}">${c.days_remaining??0}</td>
                        <td style="text-align:center;">${c.past_overdue || 0}</td>
                        <td><span class="risk-badge ${c.risk||'medium'}">${(c.risk||'medium').toUpperCase()}</span></td>
                        <td style="font-size:12px;color:var(--text-secondary);">${c.reason||'—'}</td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>`;
}

// ============================================================
// Search
// ============================================================
async function runAdvSearch() {
    const q      = document.getElementById('advSearchInput').value.trim();
    const genre  = document.getElementById('advGenreFilter').value;
    const status = document.getElementById('advStatusFilter').value;
    const params = {};
    if (q)      params.search = q;
    if (genre)  params.genre  = genre;
    if (status) params.status = status;

    document.getElementById('searchResults').innerHTML = '<div class="empty-state"><div class="spinner" style="margin:0 auto;"></div></div>';

    const res = await BookService.getBooks(params);
    document.getElementById('searchResultsCount').textContent = res.success ? `${res.total || res.data?.length || 0} results found` : '';

    if (!res.success || !res.data?.length) {
        document.getElementById('searchResults').innerHTML = `
            <div class="empty-state" style="grid-column:1/-1;">
                <div class="empty-state-icon">🔍</div>
                <div class="empty-state-title">No results</div>
                <div class="empty-state-text">Try a different search term or filter.</div>
            </div>`;
        return;
    }

    state.books = res.data;
    renderBooksGrid(res.data);
    document.getElementById('searchResults').innerHTML = document.getElementById('booksGrid').innerHTML;
}

// ============================================================
// Genre filters population
// ============================================================
async function populateGenreFilters() {
    const res = await BookService.getGenres();
    if (!res.success) return;
    state.genres = res.data;

    const opts = '<option value="">All Genres</option>' + res.data.map(g => `<option value="${g.name}">${g.name}</option>`).join('');

    ['genreFilter', 'advGenreFilter', 'bookGenre'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (id === 'bookGenre') {
                el.innerHTML = '<option value="">Select genre…</option>' + res.data.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
            } else {
                el.innerHTML = opts;
            }
        }
    });
}

// ============================================================
// Chat AI
// ============================================================
function setupChat() {
    const chatToggle = document.getElementById('chatToggleBtn');
    const chatBox    = document.getElementById('chatBox');
    const chatClose  = document.getElementById('chatCloseBtn');
    const chatInput  = document.getElementById('chatInput');
    const chatSend   = document.getElementById('chatSendBtn');

    chatToggle.addEventListener('click', () => chatBox.classList.toggle('open'));
    chatClose.addEventListener('click',  () => chatBox.classList.remove('open'));

    async function sendMessage() {
        const msg = chatInput.value.trim();
        if (!msg) return;
        chatInput.value = '';

        appendMsg('user', msg);
        appendMsg('bot', '<span class="spinner" style="width:16px;height:16px;border-width:2px;display:inline-block;"></span>', 'typing');

        const res = await AIService.chat(msg);
        removeTyping();
        appendMsg('bot', res.reply || 'Sorry, I could not respond right now.');
    }

    chatSend.addEventListener('click', sendMessage);
    chatInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
}

function appendMsg(role, content, cls = '') {
    const container = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = `chat-message ${role} ${cls}`;
    div.innerHTML = `<div class="chat-bubble">${content}</div>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function removeTyping() {
    document.querySelector('#chatMessages .typing')?.remove();
}

// ============================================================
// Role-based UI
// ============================================================
function applyRoleUI(role) {
    document.body.className = `role-${role}`;

    // Show Add Book button only for staff
    const addBtn = document.getElementById('addBookBtn');
    if (addBtn) addBtn.style.display = role === 'member' ? 'none' : '';
}

// ============================================================
// Sidebar user info
// ============================================================
function updateSidebarUser(user) {
    document.getElementById('sidebarName').textContent = user.full_name || user.username;
    document.getElementById('sidebarRole').textContent = user.role;
    const avatar = document.getElementById('sidebarAvatar');
    if (user.avatar_url) {
        avatar.innerHTML = `<img src="${user.avatar_url}" alt="${user.full_name}">`;
    } else {
        avatar.textContent = (user.full_name || user.username).charAt(0).toUpperCase();
    }
}

// ============================================================
// Setup event listeners
// ============================================================
function setupEventListeners() {
    // Nav
    document.querySelectorAll('.nav-item[data-view]').forEach(item => {
        item.addEventListener('click', () => navigateTo(item.dataset.view));
    });

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        await AuthService.logout();
        window.location.href = 'login.html';
    });

    // Add Book
    document.getElementById('addBookBtn')?.addEventListener('click', openAddBookModal);

    // Save Book
    document.getElementById('saveBookBtn').addEventListener('click', saveBook);

    // Delete confirm
    document.getElementById('confirmDeleteBtn').addEventListener('click', confirmDelete);

    // Book search
    document.getElementById('bookSearchInput').addEventListener('input', e => {
        state.bookSearch = e.target.value;
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(loadBooks, 350);
    });

    // Book filters
    document.getElementById('genreFilter').addEventListener('change', e => { state.bookGenre = e.target.value; loadBooks(); });
    document.getElementById('statusFilter').addEventListener('change', e => { state.bookStatus = e.target.value; loadBooks(); });

    // View toggle
    document.querySelectorAll('.view-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.view-toggle-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.viewMode = btn.dataset.view;
            if (state.viewMode === 'grid') renderBooksGrid(state.books);
            else renderBooksList(state.books);
        });
    });

    // Circulation tabs
    document.querySelectorAll('.tabs .tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.dataset.tab;
            document.querySelectorAll('.tabs .tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.querySelectorAll('[id^="tab-"]').forEach(p => p.classList.remove('active'));
            document.getElementById(`tab-${tabId}`)?.classList.add('active');
            if (tabId === 'all-history') loadAllHistory();
        });
    });

    // Refresh checkouts
    document.getElementById('refreshCheckoutsBtn')?.addEventListener('click', loadActiveCheckouts);
    document.getElementById('refreshAuditBtn')?.addEventListener('click', loadAuditLog);
    document.getElementById('refreshRiskBtn')?.addEventListener('click', loadOverdueRisk);
    document.getElementById('refreshRecsBtn')?.addEventListener('click', loadRecommendations);

    // Checkout form
    document.getElementById('confirmCheckoutBtn')?.addEventListener('click', async () => {
        const bookId   = document.getElementById('checkoutBookSelect').value;
        const userId   = document.getElementById('checkoutMemberSelect').value;
        const notes    = document.getElementById('checkoutNotes').value;
        if (!bookId || !userId) { toast('Please select both book and member.', 'error'); return; }
        const res = await CirculationService.checkout(parseInt(bookId), parseInt(userId), notes);
        if (res.success) {
            toast(res.message, 'success');
            document.getElementById('checkoutNotes').value = '';
            loadCirculation();
        } else {
            toast(res.error || 'Checkout failed.', 'error');
        }
    });

    // History status filter
    document.getElementById('historyStatusFilter')?.addEventListener('change', loadAllHistory);

    // Member search
    document.getElementById('memberSearchInput')?.addEventListener('input', loadMembers);

    // Add Member
    document.getElementById('addMemberBtn')?.addEventListener('click', openAddMember);
    document.getElementById('saveMemberBtn')?.addEventListener('click', saveMember);

    // Review modal
    document.getElementById('submitReviewBtn')?.addEventListener('click', submitReview);
    document.querySelectorAll('#starRating .star').forEach(star => {
        star.addEventListener('click', () => updateStars(parseInt(star.dataset.value)));
        star.addEventListener('mouseenter', () => {
            document.querySelectorAll('#starRating .star').forEach(s => {
                s.classList.toggle('hover', parseInt(s.dataset.value) <= parseInt(star.dataset.value));
            });
        });
        star.addEventListener('mouseleave', () => {
            document.querySelectorAll('#starRating .star').forEach(s => s.classList.remove('hover'));
        });
    });

    // AI description generator
    document.getElementById('aiDescBtn')?.addEventListener('click', async () => {
        const title  = document.getElementById('bookTitle').value.trim();
        const author = document.getElementById('bookAuthor').value.trim();
        if (!title || !author) { toast('Enter title and author first.', 'error'); return; }
        document.getElementById('aiDescBtn').textContent = '⏳ Generating…';
        document.getElementById('aiDescBtn').disabled = true;
        const res = await AIService.generateSummary(title, author);
        document.getElementById('aiDescBtn').textContent = '🤖 AI Generate';
        document.getElementById('aiDescBtn').disabled = false;
        if (res.success) {
            document.getElementById('bookDescription').value = res.summary;
            toast('AI description generated!', 'success');
        } else {
            toast('AI generation failed.', 'error');
        }
    });

    // Advanced search
    document.getElementById('advSearchBtn')?.addEventListener('click', runAdvSearch);
    document.getElementById('advSearchClear')?.addEventListener('click', () => {
        document.getElementById('advSearchInput').value = '';
        document.getElementById('advGenreFilter').value = '';
        document.getElementById('advStatusFilter').value = '';
        document.getElementById('searchResults').innerHTML = '';
        document.getElementById('searchResultsCount').textContent = '';
    });
    document.getElementById('advSearchInput')?.addEventListener('keydown', e => {
        if (e.key === 'Enter') runAdvSearch();
    });

    // Chat
    setupChat();

    // Sidebar toggle (mobile)
    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
    });
}

// ============================================================
// All History
// ============================================================
async function loadAllHistory() {
    const status = document.getElementById('historyStatusFilter')?.value || '';
    const params = status ? { status } : {};
    const res = await CirculationService.getCheckouts({ ...params, limit: 100 });
    if (!res.success) return;

    document.getElementById('allHistoryBody').innerHTML = res.data.map(c => `
        <tr>
            <td>${c.id}</td>
            <td style="font-weight:600;font-size:13px;">${c.book_title}</td>
            <td>${c.member_name}</td>
            <td style="font-size:12px;">${formatDate(c.checkout_date)}</td>
            <td style="font-size:12px;">${formatDate(c.due_date)}</td>
            <td style="font-size:12px;">${c.return_date ? formatDate(c.return_date) : '—'}</td>
            <td>${checkoutStatusBadge(c.status)}</td>
            <td>${c.fine_amount > 0 ? `<span style="color:var(--danger-color);">$${parseFloat(c.fine_amount).toFixed(2)}</span>` : '—'}</td>
            <td><span class="badge ${c.fine_paid ? 'badge-success' : 'badge-gray'}">${c.fine_paid ? 'Paid' : 'Unpaid'}</span></td>
        </tr>`).join('') || `<tr><td colspan="9" style="text-align:center;padding:30px;color:var(--text-muted);">No records.</td></tr>`;
}

// ============================================================
// Expose action functions to global scope for onclick handlers
// ============================================================
Object.assign(window.app, {
    openBookDetail, openEditBook, openDeleteBook,
    doCheckin, doRenew, payFine, quickCheckout,
    memberReserve, cancelReservation,
    openEditMember, deleteMember,
    openReview, searchForBook,
});

// ============================================================
// Bootstrap
// ============================================================
async function init() {
    const user = await requireAuth();
    if (!user) return;

    state.user = user;
    updateSidebarUser(user);
    applyRoleUI(user.role);

    await populateGenreFilters();
    setupEventListeners();

    document.getElementById('loadingOverlay').style.display = 'none';

    navigateTo('dashboard');
}

init();
