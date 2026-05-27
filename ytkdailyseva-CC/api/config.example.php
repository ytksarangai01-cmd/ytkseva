<?php
/**
 * Copy to config.php and adjust for your XAMPP server PC.
 */
return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'ytkdailyseva',
        'user' => 'root',
        'pass' => '',
        'charset' => 'utf8mb4',
    ],
  /** Session lifetime in seconds (7 days) */
    'session_ttl' => 60 * 60 * 24 * 7,
  /** Allowed browser origins for LAN clients (optional CORS) */
    'cors_origins' => ['*'],
];
