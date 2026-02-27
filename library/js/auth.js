/**
 * auth.js
 * Redirect to login if not authenticated.
 * Imported at the top of app.js.
 */
import { AuthService } from './services/AuthService.js';

export async function requireAuth() {
    const res = await AuthService.getMe();
    if (!res.success) {
        window.location.href = 'login.html';
        return null;
    }
    return res.user;
}
