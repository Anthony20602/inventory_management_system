<?php
/**
 * Auth Controller
 * Handles login, logout, session check, and user listing.
 */

class AuthController {

    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -------------------------------------------------------------------------
    // Login
    // -------------------------------------------------------------------------

    public function login($data) {
        Auth::startSession();

        if (empty($data['username']) || empty($data['password'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Username and password are required.']);
        }

        $stmt = $this->db->prepare(
            "SELECT id, username, password_hash, role, full_name
             FROM users WHERE username = :username LIMIT 1"
        );
        $stmt->execute([':username' => trim($data['username'])]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($data['password'], $user['password_hash'])) {
            http_response_code(401);
            return json_encode(['success' => false, 'error' => 'Invalid username or password.']);
        }

        // Regenerate session ID to prevent fixation
        session_regenerate_id(true);

        $_SESSION['user_id']   = $user['id'];
        $_SESSION['username']  = $user['username'];
        $_SESSION['role']      = $user['role'];
        $_SESSION['full_name'] = $user['full_name'];

        return json_encode([
            'success' => true,
            'user'    => [
                'username'  => $user['username'],
                'full_name' => $user['full_name'],
                'role'      => $user['role'],
            ],
        ]);
    }

    // -------------------------------------------------------------------------
    // Logout
    // -------------------------------------------------------------------------

    public function logout() {
        Auth::startSession();
        session_unset();
        session_destroy();
        return json_encode(['success' => true, 'message' => 'Logged out successfully.']);
    }

    // -------------------------------------------------------------------------
    // Me  (returns current user or 401 — used by frontend on page load)
    // -------------------------------------------------------------------------

    public function me() {
        Auth::startSession();

        if (!isset($_SESSION['user_id'])) {
            http_response_code(401);
            return json_encode(['success' => false, 'error' => 'Not authenticated.']);
        }

        return json_encode([
            'success' => true,
            'user'    => [
                'username'  => $_SESSION['username'],
                'full_name' => $_SESSION['full_name'],
                'role'      => $_SESSION['role'],
            ],
        ]);
    }

    // -------------------------------------------------------------------------
    // List users  (admin only — enforced inside)
    // -------------------------------------------------------------------------

    public function getUsers() {
        Auth::requireRole(['admin']);

        $stmt = $this->db->prepare(
            "SELECT id, username, full_name, role, created_at
             FROM users ORDER BY role, username"
        );
        $stmt->execute();

        return json_encode([
            'success' => true,
            'data'    => $stmt->fetchAll(),
        ]);
    }
}
