<?php

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

require_once __DIR__ . '/UserService.php';

class AuthService
{
    public static function register(array $data): array
    {
        if (array_diff(array_keys($data), ['name', 'email', 'password', 'fitness_goal'])) {
            throw new InvalidArgumentException('Registration accepts name, email, password and fitness goal.');
        }
        $data['role'] = 'User';
        $data += ['fitness_goal' => 'Build fitness'];
        $user = (new UserService())->createAccount($data);
        RequestLogMiddleware::$user = $user;
        RequestLogMiddleware::write('info', 201, 'Registration successful');
        return $user;
    }

    public static function login(array $data): array
    {
        $users = new UserService();
        $email = $data['email'] ?? null;
        $password = $data['password'] ?? null;
        $user = is_string($email) && filter_var(trim($email), FILTER_VALIDATE_EMAIL) && is_string($password) && strlen($password) <= 72
            && !str_contains($password, "\0") ? $users->verifyLogin($email, $password) : null;
        if (!$user) {
            RequestLogMiddleware::write('error', 401, 'Login failed');
            throw new RuntimeException('Incorrect email or password.', 401);
        }
        $now = time();
        $token = JWT::encode(['sub' => (int) $user['id'], 'role' => $user['role'],
            'iat' => $now, 'exp' => $now + 3600], self::secret(), 'HS256');
        RequestLogMiddleware::$user = $user;
        RequestLogMiddleware::write('info', 200, 'Login successful');
        return ['token' => $token, 'user' => $user];
    }

    public static function authenticate(string $token): array
    {
        $key = new Key(self::secret(), 'HS256');
        try {
            $claims = JWT::decode($token, $key);
            if (!is_int($claims->sub ?? null) || $claims->sub < 1 || !is_int($claims->exp ?? null)
                || !in_array($claims->role ?? null, ['User', 'Admin'], true)) {
                throw new UnexpectedValueException();
            }
            $user = (new UserService())->getById($claims->sub);
            if ($user['role'] !== $claims->role) {
                throw new UnexpectedValueException();
            }
            return $user;
        } catch (UnexpectedValueException | DomainException | OutOfBoundsException $exception) {
            throw new RuntimeException('Your session is invalid or expired. Log in again.', 401);
        }
    }

    private static function secret(): string
    {
        $path = __DIR__ . '/../config/config.php';
        $config = is_file($path) ? require $path : [];
        $secret = $config['jwt_secret'] ?? '';
        if (!is_string($secret) || strlen($secret) < 32 || $secret === 'REPLACE_WITH_A_RANDOM_JWT_SECRET') {
            throw new RuntimeException('JWT secret is missing or invalid.');
        }
        return $secret;
    }
}
