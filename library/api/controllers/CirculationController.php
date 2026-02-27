<?php
/**
 * CirculationController
 * Check-out, check-in (return), renew, overdue management.
 */

class CirculationController {

    private PDO $db;
    private const LOAN_DAYS      = 14;
    private const MAX_BOOKS      = 5;
    private const MAX_RENEWALS   = 2;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -----------------------------------------------------------------------
    // Checkout a book
    // -----------------------------------------------------------------------
    public function checkout(array $data): string {
        Auth::requireRole(['admin', 'librarian']);

        if (empty($data['book_id']) || empty($data['user_id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'book_id and user_id are required.']);
        }

        $bookId = (int)$data['book_id'];
        $userId = (int)$data['user_id'];

        // Verify book is available
        $bStmt = $this->db->prepare("SELECT * FROM books WHERE id = :id FOR UPDATE");
        $bStmt->execute([':id' => $bookId]);
        $book = $bStmt->fetch();

        if (!$book) { return $this->err('Book not found.', 404); }
        if ((int)$book['available_copies'] < 1) {
            return $this->err('No copies available for checkout.');
        }

        // Verify user exists and is active
        $uStmt = $this->db->prepare("SELECT * FROM users WHERE id = :id AND is_active = 1");
        $uStmt->execute([':id' => $userId]);
        $user = $uStmt->fetch();
        if (!$user) { return $this->err('Member not found or inactive.', 404); }

        // Check member limit
        $cntStmt = $this->db->prepare(
            "SELECT COUNT(*) FROM checkouts WHERE user_id = :uid AND status = 'active'"
        );
        $cntStmt->execute([':uid' => $userId]);
        if ((int)$cntStmt->fetchColumn() >= self::MAX_BOOKS) {
            return $this->err("Member has reached the checkout limit of " . self::MAX_BOOKS . " books.");
        }

        // Check outstanding unpaid fines > 5.00
        $fineStmt = $this->db->prepare(
            "SELECT COALESCE(SUM(fine_amount),0) FROM checkouts WHERE user_id = :uid AND fine_paid = 0"
        );
        $fineStmt->execute([':uid' => $userId]);
        if ((float)$fineStmt->fetchColumn() > 5.0) {
            return $this->err("Member has unpaid fines exceeding \$5.00. Please settle before borrowing.");
        }

        $dueDate = date('Y-m-d', strtotime('+' . self::LOAN_DAYS . ' days'));

        $this->db->beginTransaction();
        try {
            $stmt = $this->db->prepare(
                "INSERT INTO checkouts (book_id, user_id, issued_by, checkout_date, due_date, status, notes)
                 VALUES (:bid, :uid, :issued, CURDATE(), :due, 'active', :notes)"
            );
            $stmt->execute([
                ':bid'    => $bookId,
                ':uid'    => $userId,
                ':issued' => $_SESSION['user_id'] ?? null,
                ':due'    => $dueDate,
                ':notes'  => $data['notes'] ?? null,
            ]);
            $checkoutId = $this->db->lastInsertId();

            // Decrement available copies
            $this->db->prepare(
                "UPDATE books SET available_copies = available_copies - 1,
                 status = IF(available_copies - 1 <= 0, 'checked_out', 'available')
                 WHERE id = :id"
            )->execute([':id' => $bookId]);

            // Fulfil reservation if any
            $this->db->prepare(
                "UPDATE reservations SET status = 'fulfilled'
                 WHERE book_id = :bid AND user_id = :uid AND status = 'pending' ORDER BY reserved_at LIMIT 1"
            )->execute([':bid' => $bookId, ':uid' => $userId]);

            $this->db->commit();

            $this->logAudit('checkout', 'checkout', $checkoutId,
                "Checked out \"{$book['title']}\" to member #{$userId}, due {$dueDate}");

            return json_encode([
                'success'     => true,
                'message'     => "Book checked out successfully. Due: $dueDate",
                'checkout_id' => $checkoutId,
                'due_date'    => $dueDate,
            ]);
        } catch (Exception $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    // -----------------------------------------------------------------------
    // Return (check-in) a book
    // -----------------------------------------------------------------------
    public function checkin(array $data): string {
        Auth::requireRole(['admin', 'librarian']);

        if (empty($data['checkout_id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'checkout_id is required.']);
        }

        $stmt = $this->db->prepare(
            "SELECT c.*, b.title AS book_title FROM checkouts c
             JOIN books b ON b.id = c.book_id
             WHERE c.id = :id AND c.status IN ('active','overdue')"
        );
        $stmt->execute([':id' => $data['checkout_id']]);
        $checkout = $stmt->fetch();

        if (!$checkout) { return $this->err('Active checkout not found.', 404); }

        // Calculate fine
        $fine = 0.0;
        if (strtotime($checkout['due_date']) < strtotime('today')) {
            $daysOverdue = (int)((strtotime('today') - strtotime($checkout['due_date'])) / 86400);
            $fine        = round($daysOverdue * FINE_PER_DAY, 2);
        }

        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                "UPDATE checkouts SET return_date = CURDATE(), status = 'returned',
                 fine_amount = :fine WHERE id = :id"
            )->execute([':fine' => $fine, ':id' => $checkout['id']]);

            // Increment available copies
            $this->db->prepare(
                "UPDATE books SET available_copies = available_copies + 1, status = 'available'
                 WHERE id = :id"
            )->execute([':id' => $checkout['book_id']]);

            $this->db->commit();

            $this->logAudit('checkin', 'checkout', $checkout['id'],
                "Returned \"{$checkout['book_title']}\", fine: \${$fine}");

            return json_encode([
                'success'    => true,
                'message'    => $fine > 0 ? "Book returned. Fine incurred: \$$fine" : 'Book returned successfully.',
                'fine'       => $fine,
                'return_date'=> date('Y-m-d'),
            ]);
        } catch (Exception $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    // -----------------------------------------------------------------------
    // Renew a checkout
    // -----------------------------------------------------------------------
    public function renew(array $data): string {
        Auth::requireLogin();

        if (empty($data['checkout_id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'checkout_id is required.']);
        }

        $stmt = $this->db->prepare(
            "SELECT c.* FROM checkouts c WHERE c.id = :id AND c.status = 'active'"
        );
        $stmt->execute([':id' => $data['checkout_id']]);
        $checkout = $stmt->fetch();

        if (!$checkout) { return $this->err('Active checkout not found.'); }

        // Members can only renew their own checkouts
        if ($_SESSION['role'] === 'member' && (int)$checkout['user_id'] !== (int)$_SESSION['user_id']) {
            return $this->err('Forbidden.', 403);
        }

        $newDue = date('Y-m-d', strtotime($checkout['due_date'] . ' +' . self::LOAN_DAYS . ' days'));

        $this->db->prepare(
            "UPDATE checkouts SET due_date = :due WHERE id = :id"
        )->execute([':due' => $newDue, ':id' => $checkout['id']]);

        $this->logAudit('renew', 'checkout', $checkout['id'], "Renewed checkout #{$checkout['id']}, new due: $newDue");
        return json_encode(['success' => true, 'message' => "Renewed. New due date: $newDue", 'due_date' => $newDue]);
    }

    // -----------------------------------------------------------------------
    // GET checkouts (with filters)
    // -----------------------------------------------------------------------
    public function getCheckouts(): string {
        Auth::requireLogin();

        $userId = (int)($_GET['user_id'] ?? 0);
        $status = $_GET['status'] ?? '';
        $limit  = min((int)($_GET['limit'] ?? 50), 200);
        $offset = max((int)($_GET['offset'] ?? 0), 0);

        // Members can only see their own
        if ($_SESSION['role'] === 'member') {
            $userId = (int)$_SESSION['user_id'];
        }

        $where  = [];
        $params = [];

        if ($userId)    { $where[] = 'c.user_id = :uid';    $params[':uid']    = $userId; }
        if ($status)    { $where[] = 'c.status = :status';  $params[':status'] = $status; }

        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';

        $sql = "SELECT c.*, b.title AS book_title, b.author, b.cover_url, b.isbn,
                       u.full_name AS member_name, u.membership_no
                FROM checkouts c
                JOIN books b ON b.id = c.book_id
                JOIN users u ON u.id = c.user_id
                $whereSQL
                ORDER BY c.checkout_date DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $this->db->prepare($sql);
        foreach ($params as $k => $v) { $stmt->bindValue($k, $v); }
        $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        // Mark overdue automatically
        $this->db->query(
            "UPDATE checkouts SET status = 'overdue'
             WHERE status = 'active' AND due_date < CURDATE()"
        );

        return json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    }

    // -----------------------------------------------------------------------
    // Pay fine
    // -----------------------------------------------------------------------
    public function payFine(array $data): string {
        Auth::requireRole(['admin', 'librarian']);
        if (empty($data['checkout_id'])) {
            return $this->err('checkout_id required.');
        }
        $this->db->prepare(
            "UPDATE checkouts SET fine_paid = 1 WHERE id = :id"
        )->execute([':id' => $data['checkout_id']]);
        $this->logAudit('fine_paid', 'checkout', $data['checkout_id'], "Fine marked as paid");
        return json_encode(['success' => true, 'message' => 'Fine marked as paid.']);
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------
    private function err(string $msg, int $code = 400): string {
        http_response_code($code);
        return json_encode(['success' => false, 'error' => $msg]);
    }

    private function logAudit(string $action, string $type, $id, string $details): void {
        try {
            $this->db->prepare(
                "INSERT INTO audit_log (user_id, username, action, entity_type, entity_id, details, ip_address)
                 VALUES (:uid, :uname, :action, :etype, :eid, :details, :ip)"
            )->execute([
                ':uid'     => $_SESSION['user_id'] ?? null,
                ':uname'   => $_SESSION['username'] ?? 'system',
                ':action'  => $action,
                ':etype'   => $type,
                ':eid'     => $id,
                ':details' => $details,
                ':ip'      => $_SERVER['REMOTE_ADDR'] ?? null,
            ]);
        } catch (Exception $e) {}
    }
}
