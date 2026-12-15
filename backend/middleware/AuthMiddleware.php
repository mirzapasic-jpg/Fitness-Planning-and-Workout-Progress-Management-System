<?php
require_once __DIR__ . '/../services/AuthService.php';

class AuthMiddleware
{
    public function before(): void
    {
        $header = Flight::request()->getHeader('Authorization') ?? '';
        if (!preg_match('/^Bearer ([A-Za-z0-9_.-]+)$/iD', $header, $matches)) {
            throw new RuntimeException('Log in to access this resource.', 401);
        }
        RequestLogMiddleware::$user = AuthService::authenticate($matches[1]);
    }
}
