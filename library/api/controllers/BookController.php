<?php
/**
 * BookController
 * CRUD for books + genre listing + statistics.
 */

class BookController {

    private PDO $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -----------------------------------------------------------------------
    // GET all books (with search & filters)
    // -----------------------------------------------------------------------
    public function getBooks(): string {
        $search  = trim($_GET['search']  ?? '');
        $genre   = trim($_GET['genre']   ?? '');
        $status  = trim($_GET['status']  ?? '');
        $author  = trim($_GET['author']  ?? '');
        $limit   = min((int)($_GET['limit']  ?? 100), 200);
        $offset  = max((int)($_GET['offset'] ?? 0), 0);

        $where  = [];
        $params = [];

        if ($search !== '') {
            $where[]          = "(b.title LIKE :search OR b.author LIKE :search OR b.isbn LIKE :search OR b.tags LIKE :search OR b.description LIKE :search)";
            $params[':search'] = "%$search%";
        }
        if ($genre !== '')  { $where[] = 'g.name = :genre';   $params[':genre']  = $genre; }
        if ($status !== '') { $where[] = 'b.status = :status'; $params[':status'] = $status; }
        if ($author !== '') { $where[] = 'b.author LIKE :author'; $params[':author'] = "%$author%"; }

        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';

        $sql = "SELECT b.*, g.name AS genre_name, g.color AS genre_color,
                       COALESCE(AVG(r.rating), 0) AS avg_rating,
                       COUNT(DISTINCT r.id) AS review_count
                FROM books b
                LEFT JOIN genres g ON b.genre_id = g.id
                LEFT JOIN reviews r ON r.book_id = b.id
                $whereSQL
                GROUP BY b.id
                ORDER BY b.title
                LIMIT :limit OFFSET :offset";

        $stmt = $this->db->prepare($sql);
        foreach ($params as $k => $v) { $stmt->bindValue($k, $v); }
        $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $books = $stmt->fetchAll();

        // Count total
        $countSQL = "SELECT COUNT(DISTINCT b.id) FROM books b LEFT JOIN genres g ON b.genre_id = g.id $whereSQL";
        $cStmt = $this->db->prepare($countSQL);
        foreach ($params as $k => $v) { $cStmt->bindValue($k, $v); }
        $cStmt->execute();
        $total = (int)$cStmt->fetchColumn();

        return json_encode(['success' => true, 'data' => $books, 'total' => $total]);
    }

    // -----------------------------------------------------------------------
    // GET single book
    // -----------------------------------------------------------------------
    public function getBook(int $id): string {
        $stmt = $this->db->prepare(
            "SELECT b.*, g.name AS genre_name, g.color AS genre_color,
                    COALESCE(AVG(r.rating), 0) AS avg_rating,
                    COUNT(DISTINCT r.id) AS review_count
             FROM books b
             LEFT JOIN genres g ON b.genre_id = g.id
             LEFT JOIN reviews r ON r.book_id = b.id
             WHERE b.id = :id
             GROUP BY b.id"
        );
        $stmt->execute([':id' => $id]);
        $book = $stmt->fetch();

        if (!$book) {
            http_response_code(404);
            return json_encode(['success' => false, 'error' => 'Book not found.']);
        }

        // Fetch reviews
        $rStmt = $this->db->prepare(
            "SELECT r.*, u.full_name, u.avatar_url FROM reviews r
             JOIN users u ON u.id = r.user_id WHERE r.book_id = :id ORDER BY r.created_at DESC"
        );
        $rStmt->execute([':id' => $id]);
        $book['reviews'] = $rStmt->fetchAll();

        return json_encode(['success' => true, 'data' => $book]);
    }

    // -----------------------------------------------------------------------
    // CREATE book (admin + librarian)
    // -----------------------------------------------------------------------
    public function createBook(array $data): string {
        Auth::requireRole(['admin', 'librarian']);

        if (empty($data['title']) || empty($data['author'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Title and author are required.']);
        }

        $copies = max(1, (int)($data['total_copies'] ?? 1));

        try {
            $stmt = $this->db->prepare(
                "INSERT INTO books (isbn, title, author, genre_id, description, publisher, published_year,
                                    language, pages, cover_url, location, total_copies, available_copies,
                                    status, tags, created_by)
                 VALUES (:isbn, :title, :author, :genre_id, :desc, :publisher, :year,
                         :lang, :pages, :cover, :location, :total, :available, 'available', :tags, :created_by)"
            );
            $stmt->execute([
                ':isbn'       => $data['isbn']          ?? null,
                ':title'      => trim($data['title']),
                ':author'     => trim($data['author']),
                ':genre_id'   => $data['genre_id']      ?? null,
                ':desc'       => $data['description']   ?? null,
                ':publisher'  => $data['publisher']     ?? null,
                ':year'       => $data['published_year']?? null,
                ':lang'       => $data['language']      ?? 'English',
                ':pages'      => $data['pages']         ?? null,
                ':cover'      => $data['cover_url']     ?? null,
                ':location'   => $data['location']      ?? null,
                ':total'      => $copies,
                ':available'  => $copies,
                ':tags'       => $data['tags']          ?? null,
                ':created_by' => $_SESSION['user_id']   ?? null,
            ]);
            $id = $this->db->lastInsertId();
            $this->logAudit('create_book', 'book', $id, "Created book: {$data['title']}");
            return json_encode(['success' => true, 'message' => 'Book added.', 'id' => $id]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                http_response_code(409);
                return json_encode(['success' => false, 'error' => 'ISBN already exists.']);
            }
            throw $e;
        }
    }

    // -----------------------------------------------------------------------
    // UPDATE book (admin + librarian)
    // -----------------------------------------------------------------------
    public function updateBook(array $data): string {
        Auth::requireRole(['admin', 'librarian']);

        if (empty($data['id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Book ID required.']);
        }

        $fields = [];
        $params = [':id' => $data['id']];
        $map = [
            'isbn' => ':isbn', 'title' => ':title', 'author' => ':author',
            'genre_id' => ':genre_id', 'description' => ':desc',
            'publisher' => ':publisher', 'published_year' => ':year',
            'language' => ':lang', 'pages' => ':pages', 'cover_url' => ':cover',
            'location' => ':location', 'tags' => ':tags', 'total_copies' => ':total',
        ];

        foreach ($map as $col => $param) {
            if (array_key_exists($col, $data)) {
                $fields[] = "$col = $param";
                $params[$param] = $data[$col];
            }
        }

        if (isset($data['total_copies'])) {
            // Recalculate available copies
            $stmt = $this->db->prepare("SELECT total_copies, available_copies FROM books WHERE id = :id");
            $stmt->execute([':id' => $data['id']]);
            $old = $stmt->fetch();
            if ($old) {
                $diff = (int)$data['total_copies'] - (int)$old['total_copies'];
                $newAvail = max(0, (int)$old['available_copies'] + $diff);
                $fields[] = 'available_copies = :available';
                $params[':available'] = $newAvail;
            }
        }

        if (empty($fields)) {
            return json_encode(['success' => false, 'error' => 'No fields to update.']);
        }

        $this->db->prepare("UPDATE books SET " . implode(', ', $fields) . " WHERE id = :id")->execute($params);
        $this->logAudit('update_book', 'book', $data['id'], "Updated book #{$data['id']}");
        return json_encode(['success' => true, 'message' => 'Book updated.']);
    }

    // -----------------------------------------------------------------------
    // DELETE book (admin only)
    // -----------------------------------------------------------------------
    public function deleteBook(array $data): string {
        Auth::requireRole(['admin']);
        if (empty($data['id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Book ID required.']);
        }

        // Check for active checkouts
        $stmt = $this->db->prepare(
            "SELECT COUNT(*) FROM checkouts WHERE book_id = :id AND status = 'active'"
        );
        $stmt->execute([':id' => $data['id']]);
        if ((int)$stmt->fetchColumn() > 0) {
            http_response_code(409);
            return json_encode(['success' => false, 'error' => 'Cannot delete book with active checkouts.']);
        }

        $this->db->prepare("DELETE FROM books WHERE id = :id")->execute([':id' => $data['id']]);
        $this->logAudit('delete_book', 'book', $data['id'], "Deleted book #{$data['id']}");
        return json_encode(['success' => true, 'message' => 'Book deleted.']);
    }

    // -----------------------------------------------------------------------
    // GET genres
    // -----------------------------------------------------------------------
    public function getGenres(): string {
        $stmt = $this->db->query("SELECT * FROM genres ORDER BY name");
        return json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    }

    // -----------------------------------------------------------------------
    // GET statistics
    // -----------------------------------------------------------------------
    public function getStatistics(): string {
        $stats = [];

        $stats['total_books']       = (int)$this->db->query("SELECT COUNT(*) FROM books")->fetchColumn();
        $stats['available_books']   = (int)$this->db->query("SELECT SUM(available_copies) FROM books")->fetchColumn();
        $stats['total_members']     = (int)$this->db->query("SELECT COUNT(*) FROM users WHERE role = 'member'")->fetchColumn();
        $stats['active_checkouts']  = (int)$this->db->query("SELECT COUNT(*) FROM checkouts WHERE status = 'active'")->fetchColumn();
        $stats['overdue_checkouts'] = (int)$this->db->query("SELECT COUNT(*) FROM checkouts WHERE status IN ('active','overdue') AND due_date < CURDATE()")->fetchColumn();
        $stats['total_checkouts']   = (int)$this->db->query("SELECT COUNT(*) FROM checkouts")->fetchColumn();
        $stats['pending_reservations'] = (int)$this->db->query("SELECT COUNT(*) FROM reservations WHERE status = 'pending'")->fetchColumn();
        $stats['total_fines']       = (float)$this->db->query("SELECT COALESCE(SUM(fine_amount),0) FROM checkouts WHERE fine_paid = 0")->fetchColumn();

        // Popular genres
        $stmt = $this->db->query(
            "SELECT g.name, g.color, COUNT(c.id) AS checkout_count
             FROM checkouts c JOIN books b ON b.id = c.book_id JOIN genres g ON g.id = b.genre_id
             GROUP BY g.id ORDER BY checkout_count DESC LIMIT 5"
        );
        $stats['popular_genres'] = $stmt->fetchAll();

        // Monthly checkouts (last 6 months)
        $stmt = $this->db->query(
            "SELECT DATE_FORMAT(checkout_date, '%Y-%m') AS month, COUNT(*) AS count
             FROM checkouts WHERE checkout_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
             GROUP BY month ORDER BY month"
        );
        $stats['monthly_checkouts'] = $stmt->fetchAll();

        // Top borrowed books
        $stmt = $this->db->query(
            "SELECT b.title, b.author, COUNT(c.id) AS borrow_count
             FROM checkouts c JOIN books b ON b.id = c.book_id
             GROUP BY b.id ORDER BY borrow_count DESC LIMIT 5"
        );
        $stats['top_books'] = $stmt->fetchAll();

        return json_encode(['success' => true, 'data' => $stats]);
    }

    // -----------------------------------------------------------------------
    // Update book status helper (used by circulation)
    // -----------------------------------------------------------------------
    public function updateBookAvailability(int $bookId): void {
        $stmt = $this->db->prepare(
            "UPDATE books
             SET available_copies = total_copies - (
                 SELECT COUNT(*) FROM checkouts WHERE book_id = :id AND status = 'active'
             ),
             status = CASE
                WHEN (total_copies - (SELECT COUNT(*) FROM checkouts WHERE book_id = :id2 AND status = 'active')) <= 0 THEN 'checked_out'
                ELSE 'available'
             END
             WHERE id = :id3"
        );
        $stmt->execute([':id' => $bookId, ':id2' => $bookId, ':id3' => $bookId]);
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
