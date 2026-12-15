<?php

function apiId($value): int
{
    if (!is_string($value) || !preg_match('/^[1-9][0-9]*$/D', $value) || strlen($value) > 10 || (float) $value > 4294967295) {
        throw new InvalidArgumentException('id must be a positive integer no greater than 4294967295.');
    }
    return (int) $value;
}

function apiBody(): array
{
    $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($contentType !== 'application/json') {
        throw new InvalidArgumentException('Send a JSON object with Content-Type: application/json.');
    }
    try {
        $body = json_decode(file_get_contents('php://input'), false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        throw new InvalidArgumentException('The request contains invalid JSON.');
    }
    if (!$body instanceof stdClass) {
        throw new InvalidArgumentException('The JSON body must be an object.');
    }
    return (array) $body;
}

function registerCrudRoutes(string $path, string $serviceClass): void
{
    $middleware = [new AuthMiddleware(), new RoleMiddleware($path)];
    $base = '/api/' . $path;
    Flight::route('GET ' . $base, function () use ($path, $serviceClass) {
        Flight::json(readRecords($path, $serviceClass));
    })->addMiddleware($middleware);
    Flight::route('GET ' . $base . '/@id', function ($id) use ($path, $serviceClass) {
        Flight::json(readRecords($path, $serviceClass, apiId($id)));
    })->addMiddleware($middleware);
    Flight::route('POST ' . $base, function () use ($path, $serviceClass) {
        Flight::json(changeRecord($path, $serviceClass, null, apiBody()), 201);
    })->addMiddleware($middleware);
    Flight::route('PUT ' . $base . '/@id', function ($id) use ($path, $serviceClass) {
        Flight::json(changeRecord($path, $serviceClass, apiId($id), apiBody()));
    })->addMiddleware($middleware);
    Flight::route('DELETE ' . $base . '/@id', function ($id) use ($path, $serviceClass) {
        changeRecord($path, $serviceClass, apiId($id), null);
        Flight::json(['message' => 'Record deleted.']);
    })->addMiddleware($middleware);
}

function readRecords(string $path, string $serviceClass, ?int $id = null): array
{
    $connection = Database::connect();
    $connection->beginTransaction();
    try {
        $service = new $serviceClass($connection);
        $access = new RecordAccess($path, RequestLogMiddleware::$user, $connection);
        $result = $id === null ? $access->filter($service->getAll()) : $service->getById($id);
        if ($id !== null) {
            $access->check($result);
        }
        $connection->commit();
        return $result;
    } catch (Throwable $exception) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $exception;
    }
}

function changeRecord(string $path, string $serviceClass, ?int $id, ?array $body): ?array
{
    $connection = Database::connect();
    $connection->beginTransaction();
    try {
        $user = RequestLogMiddleware::$user;
        $service = new $serviceClass($connection);
        $access = new RecordAccess($path, $user, $connection);
        $existing = $id === null ? [] : $service->getById($id, true);
        $access->check($existing, true);
        if ($path === 'users' && $id === (int) $user['id'] &&
            ($body === null || (array_key_exists('role', $body) && $body['role'] !== 'Admin'))) {
            throw new RuntimeException('Access denied. Keep your current Admin account active.', 403);
        }
        $result = null;
        if ($body === null) {
            $service->delete($id);
        } else {
            if ($body === []) {
                throw new InvalidArgumentException('Provide a nonempty JSON object.');
            }
            if ($id === null && $user['role'] === 'User' && in_array($path, ['workout-plans', 'workout-sessions'], true)) {
                $body += ['user_id' => (int) $user['id']];
            }
            $access->check(array_replace($existing, $body), true);
            if ($path === 'users') {
                $result = $id === null ? $service->createAccount($body) : $service->updateAccount($id, $body);
            } else {
                $result = $id === null ? $service->create($body) : $service->update($id, $body);
            }
        }
        $connection->commit();
        return $result;
    } catch (Throwable $exception) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $exception;
    }
}
