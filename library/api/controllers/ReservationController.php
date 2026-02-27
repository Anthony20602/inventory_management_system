<?php
/**
 * ReservationController
 * Book reservation management.
 */

class ReservationController {

    private PDO $db;
    private const EXPIRY_DAYS = 3;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -----------------------------------------------------------------------
    // Create reservation
    // -----------------------------------------------------------------------
    public function create(array $data): string {
        Auth::requireLogin();

        if (empty($data['book_id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'book_id is required.']);
        }

        $bookId = (int)$data['book_id'];
        $userId = $_SESSION['role'] === 'member' ? (int)$_SESSION['user_id'] : (int)($data['user_id'] ?? $_SESSION['user_id']);

        // Check book exists
        $bStmt = $this->db->prepare("SELECT id, title, available_copies FROM books WHERE id = :id");
        $bStmt->execute([':id' => $bookId]);
        $book = $bStmt->fetch();
        if (!$book) {
            http_response_code(404);
            return json_encode(['success' => false, 'error' => 'Book not found.']);
        }

        // Check no duplicate pending reservation
        $dupStmt = $this->db->prepare(
            "SELECT id FROM reservations WHERE book_id = :bid AND user_id = :uid AND status = 'pending'"
        );
        $dupStmt->execute([':bid' => $bookId, ':uid' => $userId]);
        if ($dupStmt->fetch()) {
            return json_encode(['success' => false, 'error' => 'You already have a pending reservation for this book.']);
        }

        $expires = date('Y-m-d H:i:s', strtotime('+' . self::EXPIRY_DAYS . ' days'));

        $stmt = $this->db->prepare(
            "INSERT INTO reservations (book_id, user_id, expires_at, notes)
             VALUES (:bid, :uid, :exp, :notes)"
        );
        $stmt->execute([
            ':bid'   => $bookId,
            ':uid'   => $userId,
            ':exp'   => $expires,
            ':notes' => $data['notes'] ?? null,
        ]);
        $id = $this->db->lastInsertId();

        $this->logAudit('reserve', 'reservation', $id, "Reserved \"{$book['title']}\" for member #{$userId}");

        return json_encode([
            'success'    => true,
            'message'    => "Reservation placed. Expires: $expires",
            'id'         => $id,
            'expires_at' => $expires,
        ]);
    }

    // -----------------------------------------------------------------------
    // Cancel reservation
    // -----------------------------------------------------------------------
    public function cancel(array $data): string {
        Auth::requireLogin();

        if (empty($data['id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Reservation ID required.']);
        }

        $stmt = $this->db->prepare("SELECT * FROM reservations WHERE id = :id AND status = 'pending'");
        $stmt->execute([':id' => $data['id']]);
        $res = $stmt->fetch();

        if (!$res) {
            http_response_code(404);
            return json_encode(['success' => false, 'error' => 'Active reservation not found.']);
        }

        // Members can only cancel their own
        if ($_SESSION['role'] === 'member' && (int)$res['user_id'] !== (int)$_SESSION['user_id']) {
            http_response_code(403);
            return json_encode(['success' => false, 'error' => 'Forbidden.']);
        }

        $this->db->prepare("UPDATE reservations SET status = 'cancelled' WHERE id = :id")->execute([':id' => $data['id']]);
        $this->logAudit('cancel_reservation', 'reservation', $data['id'], "Cancelled reservation #{$data['id']}");
        return json_encode(['success' => true, 'message' => 'Reservation cancelled.']);
    }

    // -----------------------------------------------------------------------
    // GET reservations
    // -----------------------------------------------------------------------
    public function getReservations(): string {
        Auth::requireLogin();

        // Expire old reservations
        $this->db->query("UPDATE reservations SET status = 'expired' WHERE status = 'pending' AND expires_at < NOW()");

        $userId = (int)($_GET['user_id'] ?? 0);
        $status = $_GET['status'] ?? '';

        if ($_SESSION['role'] === 'member') {
            $userId = (int)$_SESSION['user_id'];
        }

        $where  = [];
        $params = [];
        if ($userId) { $where[] = 'r.user_id = :uid';   $params[':uid']    = $userId; }
        if ($status) { $where[] = 'r.status = :status'; $params[':status'] = $status; }

        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';

        $stmt = $this->db->prepare(
            "SELECT r.*, b.title, b.author, b.cover_url, u.full_name AS member_name, u.membership_no
             FROM reservations r JOIN books b ON b.id = r.book_id JOIN users u ON u.id = r.user_id
             $whereSQL ORDER BY r.reserved_at DESC LIMIT 100"
        );
        foreach ($params as $k => $v) { $stmt->bindValue($k, $v); }
        $stmt->execute();

        return json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    }

    private function logAudit(string $action, string $type, $id, string $details): void {
        try {
            $this->db->prepare(
                "INSERT INTO audit_log (user_id, username, action, entity_type, entity_id, details, ip_address)
                 VALUES (:uid, :uname, :action, :etype, :eid, :details, :ip)"
            )->execute([
                ':uid'     => $_SESSION['user_id'] ?? null,
                ':uname'   => $_SESSION['username'] ?? 'system',
                ':action'  => $action, ':etype'   => $type,
                ':eid'     => $id,    ':details' => $details,
                ':ip'      => $_SERVER['REMOTE_ADDR'] ?? null,
            ]);
        } catch (Exception $e) {}
    }
}
