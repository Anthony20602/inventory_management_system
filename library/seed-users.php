<?php
/**
 * seed-users.php
 * Run once to reset the three demo users in the aspire_library database.
 * Access via browser: http://localhost/aspire_project/library/seed-users.php
 */

$host     = 'localhost';
$db       = 'u419636451_aspirelibrary';
$user     = 'u419636451_ADMINANTH';
$password = '85opVcB!wX*';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $password, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    die("<h2 style='color:red'>Connection failed: " . htmlspecialchars($e->getMessage()) . "</h2>");
}

// bcrypt of "password"
$hash = password_hash('password', PASSWORD_BCRYPT);

$users = [
    [
        'username'      => 'admin',
        'full_name'     => 'System Administrator',
        'email'         => 'admin@library.local',
        'role'          => 'admin',
        'membership_no' => 'ADMIN001',
    ],
    [
        'username'      => 'librarian',
        'full_name'     => 'Jane Librarian',
        'email'         => 'librarian@library.local',
        'role'          => 'librarian',
        'membership_no' => 'LIB001',
    ],
    [
        'username'      => 'member',
        'full_name'     => 'John Member',
        'email'         => 'member@library.local',
        'role'          => 'member',
        'membership_no' => 'MEM001',
    ],
];

echo "<h2>🌱 Seeding demo users…</h2><ul>";

foreach ($users as $u) {
    // Check if exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE username = ?");
    $stmt->execute([$u['username']]);
    $existing = $stmt->fetchColumn();

    if ($existing) {
        $pdo->prepare("UPDATE users SET password_hash = ?, full_name = ?, email = ?, role = ?, membership_no = ?, is_active = 1 WHERE username = ?")
            ->execute([$hash, $u['full_name'], $u['email'], $u['role'], $u['membership_no'], $u['username']]);
        echo "<li>✅ Updated <strong>{$u['username']}</strong> ({$u['role']})</li>";
    } else {
        $pdo->prepare("INSERT INTO users (username, password_hash, full_name, email, role, membership_no, is_active) VALUES (?,?,?,?,?,?,1)")
            ->execute([$u['username'], $hash, $u['full_name'], $u['email'], $u['role'], $u['membership_no']]);
        echo "<li>➕ Created <strong>{$u['username']}</strong> ({$u['role']})</li>";
    }
}

echo "</ul>";
echo "<hr>";
echo "<h3>Demo credentials (all passwords: <code>password</code>)</h3>";
echo "<table border='1' cellpadding='8' style='border-collapse:collapse;font-family:monospace;'>";
echo "<tr><th>Username</th><th>Password</th><th>Role</th></tr>";
foreach ($users as $u) {
    echo "<tr><td>{$u['username']}</td><td>password</td><td>{$u['role']}</td></tr>";
}
echo "</table>";
echo "<br><a href='login.html' style='font-family:sans-serif;'>→ Go to Login</a>";
