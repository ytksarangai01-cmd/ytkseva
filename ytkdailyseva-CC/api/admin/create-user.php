<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    Response::error('Method not allowed', 405);
}

$caller = Auth::requireUser();
$body = json_body();

$username = trim((string) ($body['username'] ?? ''));
$password = (string) ($body['password'] ?? '');
$displayName = trim((string) ($body['display_name'] ?? $username));
$role = (string) ($body['role'] ?? '');
$parentUserId = $body['parent_user_id'] ?? null;

if ($username === '' || $password === '' || $role === '') {
    Response::error('Missing fields');
}
if (!in_array($role, ['user', 'sub_user'], true)) {
    Response::error('Invalid role');
}

$callerRoles = $caller['roles'];
$isAdmin = in_array('admin', $callerRoles, true);
$isUser = in_array('user', $callerRoles, true);

if (!$isAdmin && !$isUser) {
    Response::error('Forbidden', 403);
}
if (!$isAdmin && $role !== 'sub_user') {
    Response::error('Only admins can create users', 403);
}

$parent = $parentUserId ? (string) $parentUserId : null;
if (!$isAdmin) {
    $parent = $caller['id'];
}

$email = username_to_email($username);
$pdo = Database::pdo();

$chk = $pdo->prepare('SELECT id FROM profiles WHERE email = ? OR username = ? LIMIT 1');
$chk->execute([$email, $username]);
if ($chk->fetch()) {
    Response::error('Username already exists');
}

$id = Uuid::v4();
$hash = password_hash($password, PASSWORD_DEFAULT);
$pdo->prepare(
    'INSERT INTO profiles (id, email, password_hash, username, display_name, parent_user_id, login_enabled, plaintext_password)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
)->execute([
    $id,
    $email,
    $hash,
    $username,
    $displayName,
    $role === 'sub_user' ? $parent : null,
    $password,
]);

$pdo->prepare('INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)')
    ->execute([Uuid::v4(), $id, $role]);

Response::ok(['ok' => true, 'id' => $id, 'email' => $email]);
