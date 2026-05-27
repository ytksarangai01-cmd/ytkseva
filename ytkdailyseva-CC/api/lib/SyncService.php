<?php

declare(strict_types=1);

/** Lightweight LAN sync — one revision counter bumped on any data change. */
final class SyncService
{
    private static bool $ready = false;

    public static function ensureReady(): void
    {
        if (self::$ready) {
            return;
        }
        $pdo = Database::pdo();
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS sync_revision (
                id TINYINT NOT NULL PRIMARY KEY DEFAULT 1,
                revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB'
        );
        $pdo->exec(
            'INSERT IGNORE INTO sync_revision (id, revision) VALUES (1, 0)'
        );
        self::$ready = true;
    }

    public static function bump(): void
    {
        self::ensureReady();
        Database::pdo()->exec(
            'UPDATE sync_revision SET revision = revision + 1, updated_at = NOW() WHERE id = 1'
        );
    }

    public static function current(): array
    {
        self::ensureReady();
        $row = Database::pdo()->query(
            'SELECT revision, updated_at FROM sync_revision WHERE id = 1 LIMIT 1'
        )->fetch();
        return [
            'revision' => (int) ($row['revision'] ?? 0),
            'updated_at' => $row['updated_at'] ?? null,
        ];
    }
}
