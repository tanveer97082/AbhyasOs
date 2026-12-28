<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;
use PDO;
use PDOStatement;
use RuntimeException;

/**
 * PDO + PDOStatement wrapper that reports slow queries (>500ms) to
 * RequestLogger with a query hash (never raw SQL), latency, route, and
 * requestId.
 *
 * Opt-in via env `OBSERVABILITY_PROFILE_SQL=1`. When enabled, Database::pdo()
 * can return a ProfiledPdo instance so every executed statement is profiled.
 */
final class ProfiledPdo
{
    private PDO $pdo;
    private ?string $route = null;

    private function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    public static function wrap(PDO $pdo): self
    {
        return new self($pdo);
    }

    public function setRoute(?string $route): void
    {
        $this->route = $route;
    }

    public function __call(string $method, array $args): mixed
    {
        return $this->{$method}(...$args);
    }

    public function prepare(string $sql, array $options = []): ProfiledStatement
    {
        $raw = $options;
        $stmt = $this->pdo->prepare($sql, $raw);
        return new ProfiledStatement($stmt, $sql, $this->route);
    }

    public function query(string $sql): ProfiledStatement
    {
        $stmt = $this->pdo->query($sql);
        return new ProfiledStatement($stmt, $sql, $this->route);
    }

    public function exec(string $sql): int|false
    {
        $start = microtime(true);
        $result = $this->pdo->exec($sql);
        $this->maybeReport($sql, $start);
        return $result;
    }

    public function lastInsertId(?string $name = null): string
    {
        return $this->pdo->lastInsertId($name);
    }

    public function beginTransaction(): bool
    {
        return $this->pdo->beginTransaction();
    }

    public function commit(): bool
    {
        return $this->pdo->commit();
    }

    public function rollBack(): bool
    {
        return $this->pdo->rollBack();
    }

    public function errorCode(): ?string
    {
        return $this->pdo->errorCode();
    }

    public function errorInfo(): array
    {
        return $this->pdo->errorInfo();
    }

    public function setAttribute(int $attribute, mixed $value): bool
    {
        return $this->pdo->setAttribute($attribute, $value);
    }

    public function getAttribute(int $attribute): mixed
    {
        return $this->pdo->getAttribute($attribute);
    }

    public function quote(string $string): string|false
    {
        return $this->pdo->quote($string);
    }

    public function inTransaction(): bool
    {
        return $this->pdo->inTransaction();
    }

    private function maybeReport(string $sql, float $start): void
    {
        $latencyMs = (microtime(true) - $start) * 1000.0;
        if ($latencyMs < RequestLogger::SLOW_QUERY_MS) {
            return;
        }
        RequestLogger::slowQuery(
            hash('sha256', $sql),
            $latencyMs,
            $this->route,
        );
    }
}

/**
 * Wraps a single PDOStatement so that execute()/execute([...]) reports slow
 * queries to RequestLogger with a query hash (never raw SQL).
 */
final class ProfiledStatement
{
    private PDOStatement $stmt;
    private string $sql;
    private ?string $route;

    public function __construct(PDOStatement $stmt, string $sql, ?string $route)
    {
        $this->stmt = $stmt;
        $this->sql = $sql;
        $this->route = $route;
    }

    public function __call(string $method, array $args): mixed
    {
        return $this->{$method}(...$args);
    }

    public function execute(array $params = []): bool
    {
        $start = microtime(true);
        $result = $this->stmt->execute($params);
        $this->maybeReport($start);
        return $result;
    }

    public function fetch(?int $mode = null, ?int $cursorOrientation = null, ?int $cursorOffset = null): mixed
    {
        return $this->stmt->fetch($mode, $cursorOrientation ?? PDO::FETCH_ORI_NEXT, $cursorOffset ?? 0);
    }

    public function fetchAll(?int $mode = null, ...$args): array
    {
        return $this->stmt->fetchAll($mode, ...$args);
    }

    public function fetchColumn(?int $column = 0): mixed
    {
        return $this->stmt->fetchColumn($column);
    }

    public function fetchObject(?string $class = "stdClass", array $ctorArgs = []): mixed
    {
        return $this->stmt->fetchObject($class, $ctorArgs);
    }

    public function rowCount(): int
    {
        return $this->stmt->rowCount();
    }

    public function bindParam(string $param, mixed &$variable, int $type = PDO::PARAM_STR, int $maxLength = 0, mixed $driverOptions = null): bool
    {
        return $this->stmt->bindParam($param, $variable, $type, $maxLength, $driverOptions);
    }

    public function bindValue(string $param, mixed $value, int $type = PDO::PARAM_STR): bool
    {
        return $this->stmt->bindValue($param, $value, $type);
    }

    public function bindColumn(string $column, mixed &$variable, int $type = PDO::PARAM_STR, int $maxLength = 0, mixed $driverOptions = null): bool
    {
        return $this->stmt->bindColumn($column, $variable, $type, $maxLength, $driverOptions);
    }

    public function closeCursor(): bool
    {
        return $this->stmt->closeCursor();
    }

    public function errorCode(): ?string
    {
        return $this->stmt->errorCode();
    }

    public function errorInfo(): array
    {
        return $this->stmt->errorInfo();
    }

    public function setAttribute(int $attribute, mixed $value): bool
    {
        return $this->stmt->setAttribute($attribute, $value);
    }

    public function getAttribute(int $attribute): mixed
    {
        return $this->stmt->getAttribute($attribute);
    }

    public function columnCount(): int
    {
        return $this->stmt->columnCount();
    }

    public function debugDumpParams(): void
    {
        // Intentionally no-op: never dump raw SQL/params to logs in prod.
    }

    private function maybeReport(float $start): void
    {
        $latencyMs = (microtime(true) - $start) * 1000.0;
        if ($latencyMs < RequestLogger::SLOW_QUERY_MS) {
            return;
        }
        RequestLogger::slowQuery(
            hash('sha256', $this->sql),
            $latencyMs,
            $this->route,
        );
    }
}
