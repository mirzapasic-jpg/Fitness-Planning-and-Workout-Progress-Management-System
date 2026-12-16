<?php
// Run only against the imported local classroom database.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../services/UserService.php';

try {
    $password = getenv('FORMA_DEMO_PASSWORD');
    if ($password === false || strlen($password) < 8 || strlen($password) > 72 || str_contains($password, "\0")) {
        throw new InvalidArgumentException('Set FORMA_DEMO_PASSWORD to a local password of 8–72 bytes.');
    }
    $db = Database::connect();
    $db->beginTransaction();
    $statement = $db->prepare('UPDATE users SET password_hash = :hash
        WHERE email = :email AND role = :role AND password_hash = :locked');
    foreach (['User', 'Admin'] as $role) {
        $name = strtolower($role);
        $statement->execute([
            'hash' => password_hash($password, PASSWORD_DEFAULT),
            'email' => "$name@forma.demo",
            'role' => $role,
            'locked' => "!locked-demo-$name",
        ]);
        echo $statement->rowCount() === 1 ? "$role demo account enabled.\n" : "$role account unchanged.\n";
    }
    $db->commit();
} catch (Throwable $exception) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(STDERR, "Could not enable the local demo accounts. Check the password, database configuration and import.\n");
    exit(1);
}
