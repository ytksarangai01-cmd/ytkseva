<?php

declare(strict_types=1);

/**
 * Idempotent: creates default Admin if no admin role exists.
 * POST (no auth required on fresh install).
 */
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    Response::error('Method not allowed', 405);
}

$ADMIN_EMAIL = 'admin@ytk.local';
$ADMIN_USERNAME = 'Admin';
$ADMIN_PASSWORD = 'Admin@ytk26';

$pdo = Database::pdo();
$stmt = $pdo->query("SELECT user_id FROM user_roles WHERE role = 'admin' LIMIT 1");
if ($stmt->fetch()) {
    Response::ok(['ok' => true, 'message' => 'Admin already exists']);
}

$stmt = $pdo->prepare('SELECT id FROM profiles WHERE email = ? LIMIT 1');
$stmt->execute([$ADMIN_EMAIL]);
$userId = $stmt->fetchColumn();

if (!$userId) {
    $userId = Uuid::v4();
    $hash = password_hash($ADMIN_PASSWORD, PASSWORD_DEFAULT);
    $ins = $pdo->prepare(
        'INSERT INTO profiles (id, email, password_hash, username, display_name, login_enabled, plaintext_password)
         VALUES (?, ?, ?, ?, ?, 1, ?)'
    );
    $ins->execute([$userId, $ADMIN_EMAIL, $hash, $ADMIN_USERNAME, 'Admin', $ADMIN_PASSWORD]);
} else {
    $pdo->prepare('UPDATE profiles SET login_enabled = 1 WHERE id = ?')->execute([$userId]);
}

$roleCheck = $pdo->prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'admin' LIMIT 1");
$roleCheck->execute([$userId]);
if (!$roleCheck->fetch()) {
    $pdo->prepare('INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)')
        ->execute([Uuid::v4(), $userId, 'admin']);
}

Response::ok([
    'ok' => true,
    'message' => 'Admin seeded',
    'username' => $ADMIN_USERNAME,
]);
