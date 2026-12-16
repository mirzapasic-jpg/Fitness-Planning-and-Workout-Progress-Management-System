<?php

Flight::route('POST /api/auth/register', function () {
    Flight::json(AuthService::register(apiBody()), 201);
});
Flight::route('POST /api/auth/login', function () {
    Flight::json(AuthService::login(apiBody()));
});
Flight::route('GET /api/auth/me', function () {
    Flight::json(RequestLogMiddleware::$user);
})->addMiddleware(new AuthMiddleware());
Flight::route('PUT /api/auth/me', function () {
    $body = apiBody();
    if (array_diff(array_keys($body), ['name', 'email', 'age', 'height_cm', 'weight_kg', 'fitness_goal', 'password'])) {
        throw new RuntimeException('Access denied. Only profile fields can be changed here.', 403);
    }
    $user = (new UserService())->updateAccount((int) RequestLogMiddleware::$user['id'], $body);
    Flight::json($user);
})->addMiddleware(new AuthMiddleware());
