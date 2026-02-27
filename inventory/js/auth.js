import { AuthService } from './services/AuthService.js';

document.addEventListener('DOMContentLoaded', async () => {
    // If already logged in, skip the login page
    const meResult = await AuthService.getMe();
    if (meResult.success) {
        window.location.href = 'index.html';
        return;
    }

    const form    = document.getElementById('login-form');
    const errorEl = document.getElementById('login-error');
    const btn     = document.getElementById('login-btn');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;

        if (!username || !password) {
            showError('Please enter both username and password.');
            return;
        }

        btn.disabled        = true;
        btn.innerHTML       = '<span class="material-icons spin">sync</span><span>Signing in…</span>';
        errorEl.style.display = 'none';

        try {
            const result = await AuthService.login(username, password);
            if (result.success) {
                window.location.href = 'index.html';
            } else {
                showError(result.error || 'Login failed. Please try again.');
            }
        } catch {
            showError('Could not reach the server. Make sure Apache and MySQL are running.');
        } finally {
            btn.disabled  = false;
            btn.innerHTML = '<span>Sign In</span>';
        }
    });

    function showError(msg) {
        errorEl.textContent   = msg;
        errorEl.style.display = 'block';
    }
});
