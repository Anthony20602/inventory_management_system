<?php
/**
 * Auth Middleware
 * Session-based authentication and role enforcement.
 */

class Auth {

    public static function startSession(): void {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
    }

    /**
     * Require the user to be logged in. Exits with 401 if not.
     */
    public static function requireLogin(): array {
        self::startSession();
        if (empty($_SESSION['user_id'])) {
            http_response_code(401);
            echo json_encode(['success' => false, 'error' => 'Unauthorized. Please log in.']);
            exit;
        }
        return $_SESSION;
    }

    /**
     * Require one of the given roles. Exits with 403 if role does not match.
     */
    public static function requireRole(array $roles): array {
        $session = self::requireLogin();
        if (!in_array($session['role'], $roles, true)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'error' => 'Forbidden. Insufficient permissions.']);
            exit;
        }
        return $session;
    }

    /**
     * Return session data without forcing login.
     */
    public static function getSession(): array {
        self::startSession();
        return $_SESSION;
    }

    /**
     * Check if user is logged in (non-exiting).
     */
    public static function isLoggedIn(): bool {
        self::startSession();
        return !empty($_SESSION['user_id']);
    }

    /**
     * Check if current user has one of the given roles.
     */
    public static function hasRole(array $roles): bool {
        self::startSession();
        return !empty($_SESSION['role']) && in_array($_SESSION['role'], $roles, true);
    }
}
