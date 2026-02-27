/**
 * BookService
 * CRUD + genre + statistics API calls.
 */
export class BookService {

    static async getBooks(params = {}) {
        const qs = new URLSearchParams({ action: 'books', ...params }).toString();
        const res = await fetch(`api/index.php?${qs}`);
        return res.json();
    }

    static async getBook(id) {
        const res = await fetch(`api/index.php?action=book&id=${id}`);
        return res.json();
    }

    static async createBook(data) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'create_book', ...data }),
        });
        return res.json();
    }

    static async updateBook(data) {
        const res = await fetch('api/index.php', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update_book', ...data }),
        });
        return res.json();
    }

    static async deleteBook(id) {
        const res = await fetch('api/index.php', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete_book', id }),
        });
        return res.json();
    }

    static async getGenres() {
        const res = await fetch('api/index.php?action=genres');
        return res.json();
    }

    static async getStatistics() {
        const res = await fetch('api/index.php?action=statistics');
        return res.json();
    }
}
