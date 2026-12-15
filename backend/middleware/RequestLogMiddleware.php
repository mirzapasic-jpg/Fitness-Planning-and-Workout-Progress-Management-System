<?php

class RequestLogMiddleware
{
    public static ?array $user = null;

    private static bool $registered = false;

    public static function register(): void
    {
        if (self::$registered) {
            return;
        }
        self::$registered = true;
        register_shutdown_function(function () {
            $status = http_response_code() ?: 200;
            self::write('info', $status);
            if (in_array($status, [401, 403], true)) {
                self::write('error', $status);
            }
        });
    }

    public static function write(string $level, int $status, string $event = ''): void
    {
        $dir = __DIR__ . '/../logs';
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        // Only known route names and numeric IDs enter the log. Query strings are omitted.
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        preg_match('~(?:^|/)(api/(?:auth/(?:login|register|me)|users|exercises|workout-plans|plan-exercises|workout-sessions|exercise-logs|meals/recovery)(?:/[0-9]{1,10})?|docs(?:/index\.html|/openapi\.yaml)?)/?$~D',
            is_string($path) ? $path : '', $route);
        $route = isset($route[1]) ? '/' . $route[1] : ($status === 404 ? '/[unknown]' : '/');
        $method = $_SERVER['REQUEST_METHOD'] ?? 'CLI';
        $method = in_array($method, ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'CLI'], true) ? $method : 'OTHER';
        $user = self::$user;
        $identity = $user ? ' user=' . (int) $user['id'] . ' role=' . strtolower($user['role']) : '';
        $line = sprintf("[%s] %s %s %s %d%s%s\n", date('Y-m-d H:i:s'), strtoupper($level),
            $method, $route, $status, $identity, $event === '' ? '' : ' ' . $event);
        if (@file_put_contents("$dir/$level.log", $line, FILE_APPEND | LOCK_EX) === false) {
            error_log('Forma could not write its request log.');
        }
    }
}
