<?php
/**
 * Seed Default Users
 * ==================
 * Run this ONCE by visiting:
 *   http://localhost/aspire_project/seed-users.php
 *
 * It creates three demo accounts:
 *   admin    / admin123    → full access (CRUD + audit log)
 *   manager  / manager123  → CRUD + AI + CSV export
 *   viewer   / viewer123   → read-only + AI + CSV export
 *
 * DELETE THIS FILE after running it in production.
 */

header('Content-Type: application/json');

require_once __DIR__ . '/api/config/database.php';

$db = Database::getInstance()->getConnection();

$users = [
    ['username' => 'admin',   'password' => 'admin123',   'role' => 'admin',   'full_name' => 'System Administrator'],
    ['username' => 'manager', 'password' => 'manager123', 'role' => 'manager', 'full_name' => 'Inventory Manager'],
    ['username' => 'viewer',  'password' => 'viewer123',  'role' => 'viewer',  'full_name' => 'Stock Viewer'],
];

$created = [];
$skipped = [];

foreach ($users as $user) {
    $hash = password_hash($user['password'], PASSWORD_BCRYPT);

    $stmt = $db->prepare(
        "INSERT IGNORE INTO users (username, password_hash, role, full_name)
         VALUES (:username, :hash, :role, :full_name)"
    );
    $stmt->execute([
        ':username'  => $user['username'],
        ':hash'      => $hash,
        ':role'      => $user['role'],
        ':full_name' => $user['full_name'],
    ]);

    if ($stmt->rowCount() > 0) {
        $created[] = $user['username'];
    } else {
        $skipped[] = $user['username'];
    }
}

echo json_encode([
    'success' => true,
    'created' => $created,
    'skipped' => $skipped,
    'note'    => 'You can delete seed-users.php now.',
], JSON_PRETTY_PRINT);
