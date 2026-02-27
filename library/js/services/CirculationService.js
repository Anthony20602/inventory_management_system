/**
 * CirculationService
 * Checkout, checkin, renew, history API calls.
 */
export class CirculationService {

    static async getCheckouts(params = {}) {
        const qs = new URLSearchParams({ action: 'checkouts', ...params }).toString();
        const res = await fetch(`api/index.php?${qs}`);
        return res.json();
    }

    static async checkout(bookId, userId, notes = '') {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'checkout', book_id: bookId, user_id: userId, notes }),
        });
        return res.json();
    }

    static async checkin(checkoutId) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'checkin', checkout_id: checkoutId }),
        });
        return res.json();
    }

    static async renew(checkoutId) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'renew', checkout_id: checkoutId }),
        });
        return res.json();
    }

    static async payFine(checkoutId) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'pay_fine', checkout_id: checkoutId }),
        });
        return res.json();
    }
}
