/**
 * ReservationService
 */
export class ReservationService {

    static async getReservations(params = {}) {
        const qs = new URLSearchParams({ action: 'reservations', ...params }).toString();
        const res = await fetch(`api/index.php?${qs}`);
        return res.json();
    }

    static async reserve(bookId, notes = '') {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'reserve', book_id: bookId, notes }),
        });
        return res.json();
    }

    static async cancel(id) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'cancel_reservation', id }),
        });
        return res.json();
    }
}
