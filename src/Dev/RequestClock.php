<?php

declare(strict_types=1);

namespace App\Dev;

use Psr\Clock\ClockInterface as PsrClock;
use Symfony\Component\Clock\ClockInterface;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * @module Dev/RequestClock
 * @description Development-only decorator of the app clock for the end-to-end suite: while APP_TEST_CLOCK=1 in the
 *     dev environment, a request that carries the X-Nhm-Test-Now header (an ISO-8601 instant with an offset) is
 *     answered as if that instant were "now", so the server's season statuses match the moment the test pins in
 *     the browser, whatever day the suite runs. Anything else (no header, a malformed value, the switch off, any
 *     other environment) uses the real clock. The class is registered only under when@dev in config/services.yaml and
 *     is left out of the production images (.dockerignore), so a production build has no such switch.
 * @dependencies Symfony Clock, HttpFoundation request stack
 */
final class RequestClock implements ClockInterface
{
    public const HEADER = 'X-Nhm-Test-Now';

    public function __construct(
        private readonly PsrClock $inner,
        private readonly RequestStack $requests,
        private readonly bool $enabled,
        private readonly string $environment,
    ) {
    }

    public function now(): \DateTimeImmutable
    {
        $real = $this->inner->now();
        if (!$this->enabled || 'dev' !== $this->environment) {
            return $real;
        }
        $value = $this->requests->getMainRequest()?->headers->get(self::HEADER);
        if (!\is_string($value) || 1 !== preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/', $value)) {
            return $real;
        }
        try {
            return (new \DateTimeImmutable($value))->setTimezone($real->getTimezone());
        } catch (\Exception) {
            return $real;
        }
    }

    public function sleep(float|int $seconds): void
    {
        if ($this->inner instanceof ClockInterface) {
            $this->inner->sleep($seconds);
        }
    }

    public function withTimeZone(\DateTimeZone|string $timezone): static
    {
        $clone = clone $this;
        if ($this->inner instanceof ClockInterface) {
            $clone = new self($this->inner->withTimeZone($timezone), $this->requests, $this->enabled, $this->environment);
        }

        return $clone;
    }
}
