<?php
/**
 * AuthController
 * Handles login, logout, session check, user management, and SSO stub.
 */

class AuthController {

    private PDO $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -----------------------------------------------------------------------
    // Login
    // -----------------------------------------------------------------------
    public function login(array $data): string {
        Auth::startSession();

        if (empty($data['username']) || empty($data['password'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Username and password are required.']);
        }

        $stmt = $this->db->prepare(
            "SELECT id, username, password_hash, role, full_name, email, membership_no, avatar_url, is_active
             FROM users WHERE username = :username OR email = :email LIMIT 1"
        );
        $input = trim($data['username']);
        $stmt->execute([':username' => $input, ':email' => $input]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($data['password'], $user['password_hash'])) {
            http_response_code(401);
            return json_encode(['success' => false, 'error' => 'Invalid username or password.']);
        }

        if (!$user['is_active']) {
            http_response_code(403);
            return json_encode(['success' => false, 'error' => 'Account is deactivated. Contact admin.']);
        }

        session_regenerate_id(true);
        $_SESSION['user_id']       = $user['id'];
        $_SESSION['username']      = $user['username'];
        $_SESSION['role']          = $user['role'];
        $_SESSION['full_name']     = $user['full_name'];
        $_SESSION['email']         = $user['email'];
        $_SESSION['membership_no'] = $user['membership_no'];
        $_SESSION['avatar_url']    = $user['avatar_url'];

        $this->logAudit('login', 'user', $user['id'], "User {$user['username']} logged in");

        return json_encode([
            'success' => true,
            'user'    => $this->safeUser($user),
        ]);
    }

    // -----------------------------------------------------------------------
    // Logout
    // -----------------------------------------------------------------------
    public function logout(): string {
        Auth::startSession();
        if (!empty($_SESSION['user_id'])) {
            $this->logAudit('logout', 'user', $_SESSION['user_id'], "User {$_SESSION['username']} logged out");
        }
        session_unset();
        session_destroy();
        return json_encode(['success' => true, 'message' => 'Logged out successfully.']);
    }

    // -----------------------------------------------------------------------
    // Me
    // -----------------------------------------------------------------------
    public function me(): string {
        Auth::startSession();
        if (empty($_SESSION['user_id'])) {
            http_response_code(401);
            return json_encode(['success' => false, 'error' => 'Not authenticated.']);
        }
        return json_encode([
            'success' => true,
            'user'    => [
                'id'           => $_SESSION['user_id'],
                'username'     => $_SESSION['username'],
                'full_name'    => $_SESSION['full_name'],
                'role'         => $_SESSION['role'],
                'email'        => $_SESSION['email'] ?? '',
                'membership_no'=> $_SESSION['membership_no'] ?? '',
                'avatar_url'   => $_SESSION['avatar_url'] ?? null,
            ],
        ]);
    }

    // -----------------------------------------------------------------------
    // List members (admin + librarian)
    // -----------------------------------------------------------------------
    public function getMembers(): string {
        Auth::requireRole(['admin', 'librarian']);
        $stmt = $this->db->query(
            "SELECT id, username, full_name, email, role, membership_no, phone, is_active, joined_at
             FROM users ORDER BY role, full_name"
        );
        return json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    }

    // -----------------------------------------------------------------------
    // Create user (admin only)
    // -----------------------------------------------------------------------
    public function createUser(array $data): string {
        Auth::requireRole(['admin']);

        $required = ['username', 'password', 'full_name', 'role'];
        foreach ($required as $f) {
            if (empty($data[$f])) {
                http_response_code(400);
                return json_encode(['success' => false, 'error' => "Field '$f' is required."]);
            }
        }

        $allowed = ['admin', 'librarian', 'member'];
        if (!in_array($data['role'], $allowed, true)) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Invalid role.']);
        }

        $hash = password_hash($data['password'], PASSWORD_BCRYPT);
        $memNo = 'LIB-' . strtoupper(substr($data['role'], 0, 3)) . '-' . date('ymd') . rand(10, 99);

        try {
            $stmt = $this->db->prepare(
                "INSERT INTO users (username, password_hash, email, full_name, role, phone, membership_no)
                 VALUES (:username, :hash, :email, :full_name, :role, :phone, :memno)"
            );
            $stmt->execute([
                ':username'  => trim($data['username']),
                ':hash'      => $hash,
                ':email'     => $data['email'] ?? null,
                ':full_name' => trim($data['full_name']),
                ':role'      => $data['role'],
                ':phone'     => $data['phone'] ?? null,
                ':memno'     => $memNo,
            ]);
            $id = $this->db->lastInsertId();
            $this->logAudit('create_user', 'user', $id, "Created user {$data['username']} with role {$data['role']}");
            return json_encode(['success' => true, 'message' => 'User created.', 'id' => $id, 'membership_no' => $memNo]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                http_response_code(409);
                return json_encode(['success' => false, 'error' => 'Username or email already exists.']);
            }
            throw $e;
        }
    }

    // -----------------------------------------------------------------------
    // Update user (admin)
    // -----------------------------------------------------------------------
    public function updateUser(array $data): string {
        Auth::requireRole(['admin']);

        if (empty($data['id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'User ID required.']);
        }

        $fields = [];
        $params = [':id' => $data['id']];

        if (!empty($data['full_name'])) { $fields[] = 'full_name = :full_name'; $params[':full_name'] = $data['full_name']; }
        if (!empty($data['email']))     { $fields[] = 'email = :email';         $params[':email']     = $data['email']; }
        if (!empty($data['role']))      { $fields[] = 'role = :role';           $params[':role']      = $data['role']; }
        if (!empty($data['phone']))     { $fields[] = 'phone = :phone';         $params[':phone']     = $data['phone']; }
        if (isset($data['is_active']))  { $fields[] = 'is_active = :active';    $params[':active']    = $data['is_active'] ? 1 : 0; }
        if (!empty($data['password']))  { $fields[] = 'password_hash = :hash';  $params[':hash']      = password_hash($data['password'], PASSWORD_BCRYPT); }

        if (empty($fields)) {
            return json_encode(['success' => false, 'error' => 'No fields to update.']);
        }

        $sql = "UPDATE users SET " . implode(', ', $fields) . " WHERE id = :id";
        $this->db->prepare($sql)->execute($params);
        $this->logAudit('update_user', 'user', $data['id'], "Updated user #{$data['id']}");

        return json_encode(['success' => true, 'message' => 'User updated.']);
    }

    // -----------------------------------------------------------------------
    // Delete user (admin)
    // -----------------------------------------------------------------------
    public function deleteUser(array $data): string {
        Auth::requireRole(['admin']);
        if (empty($data['id'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'User ID required.']);
        }
        if ((int)$data['id'] === (int)$_SESSION['user_id']) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Cannot delete your own account.']);
        }
        $this->db->prepare("DELETE FROM users WHERE id = :id")->execute([':id' => $data['id']]);
        $this->logAudit('delete_user', 'user', $data['id'], "Deleted user #{$data['id']}");
        return json_encode(['success' => true, 'message' => 'User deleted.']);
    }

    // -----------------------------------------------------------------------
    // SSO callback stub (Google OAuth)
    // -----------------------------------------------------------------------
    public function ssoCallback(array $data): string {
        // In production, exchange `code` for access_token and fetch profile from Google.
        // For demo: accept a pre-validated id_token payload.
        if (empty($data['sso_id']) || empty($data['email'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Missing SSO payload.']);
        }

        $stmt = $this->db->prepare(
            "SELECT * FROM users WHERE sso_provider = 'google' AND sso_id = :sid LIMIT 1"
        );
        $stmt->execute([':sid' => $data['sso_id']]);
        $user = $stmt->fetch();

        if (!$user) {
            // Auto-provision new member account
            $username = 'g_' . preg_replace('/[^a-z0-9]/', '', strtolower($data['name'] ?? $data['email']));
            $memNo    = 'LIB-SSO-' . date('ymd') . rand(10, 99);
            $stmt2    = $this->db->prepare(
                "INSERT INTO users (username, email, full_name, role, sso_provider, sso_id, avatar_url, membership_no, password_hash)
                 VALUES (:u, :e, :fn, 'member', 'google', :sid, :av, :mn, '')"
            );
            $stmt2->execute([
                ':u'   => $username,
                ':e'   => $data['email'],
                ':fn'  => $data['name'] ?? 'Google User',
                ':sid' => $data['sso_id'],
                ':av'  => $data['avatar'] ?? null,
                ':mn'  => $memNo,
            ]);
            $userId = $this->db->lastInsertId();
            $stmt3  = $this->db->prepare("SELECT * FROM users WHERE id = :id");
            $stmt3->execute([':id' => $userId]);
            $user = $stmt3->fetch();
        }

        if (!$user['is_active']) {
            http_response_code(403);
            return json_encode(['success' => false, 'error' => 'Account deactivated.']);
        }

        Auth::startSession();
        session_regenerate_id(true);
        $_SESSION['user_id']       = $user['id'];
        $_SESSION['username']      = $user['username'];
        $_SESSION['role']          = $user['role'];
        $_SESSION['full_name']     = $user['full_name'];
        $_SESSION['email']         = $user['email'];
        $_SESSION['membership_no'] = $user['membership_no'];
        $_SESSION['avatar_url']    = $user['avatar_url'];

        return json_encode(['success' => true, 'user' => $this->safeUser($user)]);
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------
    private function safeUser(array $user): array {
        return [
            'id'           => $user['id'],
            'username'     => $user['username'],
            'full_name'    => $user['full_name'],
            'role'         => $user['role'],
            'email'        => $user['email'] ?? '',
            'membership_no'=> $user['membership_no'] ?? '',
            'avatar_url'   => $user['avatar_url'] ?? null,
        ];
    }

    private function logAudit(string $action, string $entityType, $entityId, string $details): void {
        try {
            $stmt = $this->db->prepare(
                "INSERT INTO audit_log (user_id, username, action, entity_type, entity_id, details, ip_address)
                 VALUES (:uid, :uname, :action, :etype, :eid, :details, :ip)"
            );
            $stmt->execute([
                ':uid'     => $_SESSION['user_id'] ?? null,
                ':uname'   => $_SESSION['username'] ?? 'system',
                ':action'  => $action,
                ':etype'   => $entityType,
                ':eid'     => $entityId,
                ':details' => $details,
                ':ip'      => $_SERVER['REMOTE_ADDR'] ?? null,
            ]);
        } catch (Exception $e) { /* non-critical */ }
    }
}
