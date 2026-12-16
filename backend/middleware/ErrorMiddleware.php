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
            $message = 'The data conflicts with an existing or related record. Check for duplicates or exercise references.';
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
