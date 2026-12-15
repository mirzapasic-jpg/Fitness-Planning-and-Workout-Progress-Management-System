<?php

class RoleMiddleware
{
    public function __construct(private string $resource)
    {
    }

    public function before(): void
    {
        $user = RequestLogMiddleware::$user;
        if ($user['role'] === 'Admin') {
            return;
        }
        $method = Flight::request()->method;
        if ($this->resource === 'users' || ($this->resource === 'exercises' && !in_array($method, ['GET', 'HEAD'], true))) {
            throw new RuntimeException('Access denied. An Admin account is required.', 403);
        }
    }
}
