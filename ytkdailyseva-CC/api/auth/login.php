<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    Response::error('Method not allowed', 405);
}

$body = json_body();
$username = trim((string) ($body['username'] ?? ''));
$password = (string) ($body['password'] ?? '');

if ($username === '' || $password === '') {
    Response::error('Username and password required');
}

$email = username_to_email($username);
$stmt = Database::pdo()->prepare(
    'SELECT id, email, password_hash, username, display_name, parent_user_id, login_enabled
     FROM profiles WHERE email = ? OR username = ? LIMIT 1'
);
$stmt->execute([$email, $username]);
$profile = $stmt->fetch();

if (!$profile || !(int) $profile['login_enabled']) {
    Response::error('Invalid credentials', 401);
}
if (!password_verify($password, $profile['password_hash'])) {
    Response::error('Invalid credentials', 401);
}

$token = Auth::createSession($profile['id']);
$roles = Permissions::rolesFor($profile['id']);
unset($profile['password_hash']);

Response::ok([
    'ok' => true,
    'token' => $token,
    'user' => ['id' => $profile['id'], 'email' => $profile['email']],
    'profile' => $profile,
    'roles' => $roles,
]);
