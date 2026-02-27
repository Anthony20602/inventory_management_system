import { InventoryController } from './controllers/InventoryController.js';
import { AuthService } from './services/AuthService.js';

document.addEventListener('DOMContentLoaded', async () => {
    // Verify session before rendering the app
    const authResult = await AuthService.getMe();
    if (!authResult.success) {
        window.location.href = 'login.html';
        return;
    }

    // Reveal the app only after auth is confirmed
    document.getElementById('auth-loader').style.display = 'none';
    document.getElementById('app').style.display = '';

    const app = new InventoryController(authResult.user);
    app.initialize();
});
