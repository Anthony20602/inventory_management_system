<?php
/**
 * AuditController
 * Returns the audit log (admin only).
 */

class AuditController {

    private PDO $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function getLog(): string {
        Auth::requireRole(['admin']);

        $limit  = min((int)($_GET['limit'] ?? 100), 500);
        $offset = max((int)($_GET['offset'] ?? 0), 0);
        $action = $_GET['action'] ?? '';

        $where  = [];
        $params = [];
        if ($action) { $where[] = 'a.action = :action'; $params[':action'] = $action; }

        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';

        $stmt = $this->db->prepare(
            "SELECT a.*, u.full_name FROM audit_log a
             LEFT JOIN users u ON u.id = a.user_id
             $whereSQL
             ORDER BY a.created_at DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) { $stmt->bindValue($k, $v); }
        $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    }
}
