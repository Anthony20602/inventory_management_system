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

    /**
     * Check if the current session is valid.
     * Returns { success: true, user: {...} } or { success: false }.
     */
    static async getMe() {
        try {
            const res = await fetch('api/index.php?action=me');
            return res.json();
        } catch {
            return { success: false };
        }
    }
}
