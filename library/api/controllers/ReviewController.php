<?php
/**
 * ReviewController
 * Book reviews and ratings.
 */

class ReviewController {

    private PDO $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function addReview(array $data): string {
        Auth::requireLogin();

        if (empty($data['book_id']) || empty($data['rating'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'book_id and rating are required.']);
        }

        $rating = (int)$data['rating'];
        if ($rating < 1 || $rating > 5) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Rating must be between 1 and 5.']);
        }

        $userId = (int)$_SESSION['user_id'];
        $bookId = (int)$data['book_id'];

        // Only allow review if user has borrowed the book (optional permission check)
        // Allow all logged-in users for demo purposes.

        try {
            $stmt = $this->db->prepare(
                "INSERT INTO reviews (book_id, user_id, rating, comment)
                 VALUES (:bid, :uid, :rating, :comment)
                 ON DUPLICATE KEY UPDATE rating = :rating2, comment = :comment2, updated_at = NOW()"
            );
            $stmt->execute([
                ':bid'      => $bookId,
                ':uid'      => $userId,
                ':rating'   => $rating,
                ':comment'  => $data['comment'] ?? null,
                ':rating2'  => $rating,
                ':comment2' => $data['comment'] ?? null,
            ]);
            return json_encode(['success' => true, 'message' => 'Review submitted.']);
        } catch (PDOException $e) {
            throw $e;
        }
    }

    public function getReviews(): string {
        $bookId = (int)($_GET['book_id'] ?? 0);
        if (!$bookId) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'book_id required.']);
        }

        $stmt = $this->db->prepare(
            "SELECT r.*, u.full_name, u.avatar_url FROM reviews r
             JOIN users u ON u.id = r.user_id WHERE r.book_id = :id ORDER BY r.created_at DESC"
        );
        $stmt->execute([':id' => $bookId]);
        return json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    }

    public function deleteReview(array $data): string {
        Auth::requireRole(['admin', 'librarian']);
        if (empty($data['id'])) {
            return json_encode(['success' => false, 'error' => 'Review ID required.']);
        }
        $this->db->prepare("DELETE FROM reviews WHERE id = :id")->execute([':id' => $data['id']]);
        return json_encode(['success' => true, 'message' => 'Review deleted.']);
    }
}
