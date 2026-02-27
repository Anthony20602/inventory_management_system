<?php
/**
 * Auth Middleware
 * Session-based authentication and role enforcement.
 */

class Auth {

    public static function startSession() {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
    }

    /**
     * Require the user to be logged in. Exits with 401 if not.
     * @return array  Current session data.
     */
    public static function requireLogin() {
        self::startSession();
        if (!isset($_SESSION['user_id'])) {
            http_response_code(401);
            echo json_encode(['success' => false, 'error' => 'Unauthorized. Please log in.']);
            exit;
        }
        return $_SESSION;
    }

    /**
     * Require one of the given roles. Exits with 403 if role does not match.
     * @param  array  $roles  Allowed roles, e.g. ['admin', 'manager']
     * @return array  Current session data.
     */
    public static function requireRole(array $roles) {
        $session = self::requireLogin();
        if (!in_array($session['role'], $roles)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'error' => 'Forbidden. Insufficient permissions.']);
            exit;
        }
        return $session;
    }

    /**
     * Return session without forcing login (used for the /me endpoint).
     */
    public static function getSession() {
        self::startSession();
        return $_SESSION;
    }

    public static function isLoggedIn() {
        self::startSession();
        return isset($_SESSION['user_id']);
    }
}
