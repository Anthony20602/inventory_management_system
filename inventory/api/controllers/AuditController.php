<?php
/**
 * Audit Controller
 * Records and retrieves the audit log of CRUD operations.
 */

class AuditController {

    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -------------------------------------------------------------------------
    // Get audit log (admin only)
    // -------------------------------------------------------------------------

    public function getLog() {
        Auth::requireRole(['admin']);

        $stmt = $this->db->prepare(
            "SELECT id, username, action, item_id, item_name, details, created_at
             FROM audit_log
             ORDER BY created_at DESC
             LIMIT 200"
        );
        $stmt->execute();

        return json_encode([
            'success' => true,
            'data'    => $stmt->fetchAll(),
        ]);
    }

    // -------------------------------------------------------------------------
    // Static helper — called from InventoryController after CRUD operations
    // -------------------------------------------------------------------------

    /**
     * Insert one audit entry. Silently swallows exceptions so a log failure
     * never breaks the actual inventory operation.
     *
     * @param string $action    'create' | 'update' | 'delete'
     * @param string $itemId
     * @param string $itemName
     * @param string $details   Optional extra context (fields changed, qty, etc.)
     */
    public static function log($action, $itemId, $itemName, $details = '') {
        try {
            $db = Database::getInstance()->getConnection();
            Auth::startSession();

            $userId   = $_SESSION['user_id']  ?? null;
            $username = $_SESSION['username'] ?? 'system';

            $stmt = $db->prepare(
                "INSERT INTO audit_log (user_id, username, action, item_id, item_name, details)
                 VALUES (:user_id, :username, :action, :item_id, :item_name, :details)"
            );
            $stmt->execute([
                ':user_id'   => $userId,
                ':username'  => $username,
                ':action'    => $action,
                ':item_id'   => $itemId,
                ':item_name' => $itemName,
                ':details'   => $details,
            ]);
        } catch (Exception $e) {
            // Silently ignore — logging must never break main operations
        }
    }
}
