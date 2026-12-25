<?php

class ErrorMiddleware
{
    public static function handle(Throwable $exception): void
    {
        $status = 500;
        $message = 'An unexpected server error occurred. Please try again later.';
        if ($exception instanceof InvalidArgumentException) {
            $status = 400;
            $message = $exception->getMessage();
        } elseif ($exception instanceof OutOfBoundsException) {
            $status = 404;
            $message = $exception->getMessage();
        } elseif ($exception instanceof PDOException && in_array((string) $exception->getCode(), ['23000', '22001', '22003', '22007'], true)) {
            $status = 400;
            $message = match ($exception->errorInfo[1] ?? null) {
                1062 => match (true) {
                    str_contains($exception->getMessage(), 'uq_plan_position') => 'Choose another position in this plan.',
                    str_contains($exception->getMessage(), 'uq_plan_exercise') => 'This exercise is already in the plan.',
                    str_contains($exception->getMessage(), 'uq_user_workout_date') => 'This user already has a session on that date.',
                    str_contains($exception->getMessage(), 'email') => 'This email address is already registered.',
                    default => 'A record with this name already exists.',
                },
                1451 => 'This record is still in use. Remove its references first.',
                default => 'Check the values and related records.',
            };
        } elseif ($exception instanceof RuntimeException && in_array($exception->getCode(), [401, 403, 503], true)) {
            $status = $exception->getCode();
            $message = $exception->getMessage();
        }
        if ($exception instanceof PDOException || $exception->getPrevious() instanceof PDOException) {
            RequestLogMiddleware::write('error', $status, 'Database error');
        } elseif ($status === 500) {
            RequestLogMiddleware::write('error', $status, 'Unhandled server exception');
        }
        Flight::response()->clearBody();
        Flight::json(['error' => $message], $status);
        Flight::response()->send();
    }
}
