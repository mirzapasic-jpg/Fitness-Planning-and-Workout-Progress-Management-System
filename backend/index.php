<?php
ini_set('display_errors', '0');
header('Cache-Control: no-store');
date_default_timezone_set('Europe/Sarajevo');

require_once __DIR__ . '/middleware/RequestLogMiddleware.php';

if (PHP_SAPI === 'cli-server') {
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (in_array($path, ['/docs/', '/docs/index.html', '/docs/openapi.yaml'], true)) {
        RequestLogMiddleware::register();
        return false;
    }
}

try {
    require_once __DIR__ . '/vendor/autoload.php';
    require_once __DIR__ . '/middleware/ErrorMiddleware.php';
    require_once __DIR__ . '/middleware/AuthMiddleware.php';
    require_once __DIR__ . '/middleware/RoleMiddleware.php';
    require_once __DIR__ . '/services/RecordAccess.php';
    require_once __DIR__ . '/routes/Api.php';

    Flight::set('flight.log_errors', false);
    Flight::before('start', [RequestLogMiddleware::class, 'register']);
    Flight::map('error', [ErrorMiddleware::class, 'handle']);
    Flight::map('notFound', function () {
        Flight::json(['error' => 'Endpoint not found.'], 404);
    });
    Flight::route('GET /', function () {
        Flight::json(['message' => 'Forma Milestone 5 API', 'documentation' => 'docs/']);
    });
    foreach (['auth', 'users', 'exercises', 'workout-plans', 'plan-exercises', 'workout-sessions', 'exercise-logs', 'meals'] as $route) {
        require __DIR__ . '/routes/' . $route . '.php';
    }
    Flight::start();
} catch (Throwable $exception) {
    RequestLogMiddleware::register();
    if (class_exists('Flight') && class_exists('ErrorMiddleware')) {
        ErrorMiddleware::handle($exception);
    } else {
        http_response_code(500);
        RequestLogMiddleware::write('error', 500, 'Backend setup failed');
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Backend setup failed. Check the local installation.']);
    }
}
