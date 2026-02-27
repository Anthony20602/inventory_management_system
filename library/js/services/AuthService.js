/**
 * AuthService
 * Thin wrapper around the auth API endpoints.
 */
export class AuthService {

    static async login(username, password) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'login', username, password }),
        });
        return res.json();
    }

    static async logout() {
        const res = await fetch('api/index.php?action=logout');
        return res.json();
    }

    static async getMe() {
        try {
            const res = await fetch('api/index.php?action=me');
            return res.json();
        } catch {
            return { success: false };
        }
    }

    static async getMembers() {
        const res = await fetch('api/index.php?action=members');
        return res.json();
    }

    static async createUser(data) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'create_user', ...data }),
        });
        return res.json();
    }

    static async updateUser(data) {
        const res = await fetch('api/index.php', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update_user', ...data }),
        });
        return res.json();
    }

    static async deleteUser(id) {
        const res = await fetch('api/index.php', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete_user', id }),
        });
        return res.json();
    }
}
