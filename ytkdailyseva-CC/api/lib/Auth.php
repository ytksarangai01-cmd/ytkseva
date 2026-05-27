<?php

declare(strict_types=1);

final class Auth
{
    public static function config(): array
    {
        return require dirname(__DIR__) . '/config.php';
    }

    public static function bearerToken(): ?string
    {
        $header = self::authorizationHeader();
        if ($header !== '' && preg_match('/Bearer\s+(\S+)/i', $header, $m)) {
            return $m[1];
        }
        if (!empty($_SERVER['HTTP_X_YTK_TOKEN'])) {
            return trim((string) $_SERVER['HTTP_X_YTK_TOKEN']);
        }
        if (!empty($_COOKIE['ytk_session'])) {
            return (string) $_COOKIE['ytk_session'];
        }
        return null;
    }

  /** Apache often strips Authorization on LAN — resolve from several sources. */
    private static function authorizationHeader(): string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if ($header !== '') {
            return $header;
        }
        if (function_exists('getallheaders')) {
            $headers = getallheaders();
            foreach ($headers as $name => $value) {
                if (strcasecmp((string) $name, 'Authorization') === 0) {
                    return (string) $value;
                }
                if (strcasecmp((string) $name, 'X-YTK-Token') === 0) {
                    return 'Bearer ' . trim((string) $value);
                }
            }
        }
        return '';
    }

    public static function cookiePath(): string
    {
        $script = $_SERVER['SCRIPT_NAME'] ?? '';
        if (preg_match('#^(/[^/]+)/api/#', $script, $m)) {
            return $m[1] . '/';
        }
        return '/';
    }

    public static function requireUser(): array
    {
        $token = self::bearerToken();
        if (!$token) {
            Response::error('Not authenticated', 401);
        }

        $stmt = Database::pdo()->prepare(
            'SELECT s.user_id, s.expires_at, p.id, p.email, p.username, p.display_name,
                    p.parent_user_id, p.login_enabled, p.employee_id, p.department, p.pc_number
             FROM sessions s
             JOIN profiles p ON p.id = s.user_id
             WHERE s.token = ? LIMIT 1'
        );
        $stmt->execute([$token]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Invalid session', 401);
        }
        if (strtotime((string) $row['expires_at']) < time()) {
            self::destroyToken($token);
            Response::error('Session expired', 401);
        }
        if (!(int) $row['login_enabled']) {
            Response::error('Login disabled', 403);
        }

        self::touchSession($token);

        unset($row['expires_at'], $row['user_id']);
        $row['roles'] = Permissions::rolesFor($row['id']);
        $row['token'] = $token;
        return $row;
    }

    public static function createSession(string $userId): string
    {
        $token = bin2hex(random_bytes(32));
        $ttl = (int) (self::config()['session_ttl'] ?? 604800);
        $expires = date('Y-m-d H:i:s', time() + $ttl);
        $id = Uuid::v4();

        $stmt = Database::pdo()->prepare(
            'INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([$id, $userId, $token, $expires]);

        self::pruneUserSessions($userId, 20);

        $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
        $path = self::cookiePath();
        setcookie('ytk_session', $token, [
            'expires' => time() + $ttl,
            'path' => $path,
            'httponly' => true,
            'samesite' => 'Lax',
            'secure' => $secure,
        ]);

        return $token;
    }

    /** Extend session on each authenticated request (sliding window). */
    private static function touchSession(string $token): void
    {
        $ttl = (int) (self::config()['session_ttl'] ?? 604800);
        $expires = date('Y-m-d H:i:s', time() + $ttl);
        $stmt = Database::pdo()->prepare('UPDATE sessions SET expires_at = ? WHERE token = ?');
        $stmt->execute([$expires, $token]);
    }

    /** Keep recent sessions per user (supports many LAN PCs). */
    private static function pruneUserSessions(string $userId, int $keep = 20): void
    {
        $stmt = Database::pdo()->prepare(
            'SELECT id FROM sessions WHERE user_id = ? ORDER BY created_at DESC'
        );
        $stmt->execute([$userId]);
        $ids = array_column($stmt->fetchAll(), 'id');
        if (count($ids) <= $keep) {
            return;
        }
        $drop = array_slice($ids, $keep);
        $placeholders = implode(',', array_fill(0, count($drop), '?'));
        Database::pdo()->prepare("DELETE FROM sessions WHERE id IN ({$placeholders})")
            ->execute($drop);
    }

    public static function destroyToken(string $token): void
    {
        $stmt = Database::pdo()->prepare('DELETE FROM sessions WHERE token = ?');
        $stmt->execute([$token]);
        setcookie('ytk_session', '', [
            'expires' => time() - 3600,
            'path' => self::cookiePath(),
        ]);
    }

    public static function profilePublic(array $profile): array
    {
        unset($profile['password_hash'], $profile['token']);
        return $profile;
    }
}
