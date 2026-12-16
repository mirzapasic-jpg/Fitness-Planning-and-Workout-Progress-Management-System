<?php
require_once __DIR__ . '/BaseDao.php';

class UserDao extends BaseDao
{
    public function __construct(?PDO $connection = null)
    {
        parent::__construct('users', ['name', 'email', 'password_hash', 'role', 'age', 'height_cm', 'weight_kg', 'fitness_goal'], $connection);
    }

    public function findByEmail(string $email): ?array
    {
        $statement = $this->connection->prepare('SELECT * FROM users WHERE email = :email');
        $statement->execute(['email' => $email]);
        return $statement->fetch() ?: null;
    }
}
