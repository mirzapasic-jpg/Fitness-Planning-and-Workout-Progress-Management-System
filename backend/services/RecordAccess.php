<?php

class RecordAccess
{
    public function __construct(private string $resource, private array $user, private ?PDO $connection = null)
    {
    }

    public function filter(array $records): array
    {
        if ($this->user['role'] === 'Admin' || $this->resource === 'exercises') {
            return $records;
        }
        $parents = match ($this->resource) {
            'plan-exercises' => ['plan_id', (new WorkoutPlanService($this->connection))->getAll()],
            'exercise-logs' => ['session_id', (new WorkoutSessionService($this->connection))->getAll()],
            default => null,
        };
        if ($parents === null) {
            return array_values(array_filter($records, fn($row) => (int) $row['user_id'] === (int) $this->user['id']));
        }
        [$field, $rows] = $parents;
        $ids = [];
        foreach ($rows as $row) {
            if ((int) $row['user_id'] === (int) $this->user['id']) {
                $ids[$row['id']] = true;
            }
        }
        return array_values(array_filter($records, fn($row) => isset($ids[$row[$field]])));
    }

    public function check(array $row, bool $lock = false): void
    {
        if ($this->user['role'] === 'Admin' || $this->resource === 'exercises') {
            return;
        }
        if (array_key_exists('user_id', $row) && (int) $row['user_id'] !== (int) $this->user['id']) {
            $this->deny();
        }
        if (isset($row['plan_id'])) {
            $this->checkParent(new WorkoutPlanService($this->connection), $row['plan_id'], $lock);
        }
        if (isset($row['session_id'])) {
            $this->checkParent(new WorkoutSessionService($this->connection), $row['session_id'], $lock);
        }
    }

    private function checkParent(BaseService $service, $id, bool $lock): void
    {
        if (filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 4294967295]]) === false) {
            throw new InvalidArgumentException('The parent ID must be a positive integer.');
        }
        try {
            $parent = $service->getById((int) $id, $lock);
        } catch (OutOfBoundsException $exception) {
            throw new InvalidArgumentException('The related record does not exist.');
        }
        if ((int) $parent['user_id'] !== (int) $this->user['id']) {
            $this->deny();
        }
    }

    private function deny(): void
    {
        throw new RuntimeException('Access denied. You can only manage your own fitness records.', 403);
    }
}
