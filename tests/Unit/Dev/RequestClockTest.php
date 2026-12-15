<?php

declare(strict_types=1);

namespace App\Tests\Unit\Dev;

use App\Dev\RequestClock;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Clock\MockClock;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;

/** The end-to-end suite's per-request clock (dev only): what it honours, and the guards that keep it out of production. */
#[CoversClass(RequestClock::class)]
final class RequestClockTest extends TestCase
{
    private const REAL = '2026-12-14 15:00:00 UTC';

    private function clock(?string $header, bool $enabled = true, string $env = 'dev'): RequestClock
    {
        $stack = new RequestStack();
        $request = new Request();
        if (null !== $header) {
            $request->headers->set(RequestClock::HEADER, $header);
        }
        $stack->push($request);

        return new RequestClock(new MockClock(self::REAL), $stack, $enabled, $env);
    }

    public function testTheHeaderPinsTheServersNow(): void
    {
        $now = $this->clock('2027-04-10T10:00:00-05:00')->now();
        self::assertSame('2027-04-10T15:00:00+00:00', $now->format('c'));
        self::assertSame('UTC', $now->getTimezone()->getName(), 'the real clock\'s zone is kept');
        self::assertSame('2026-12-12T01:30:00.250+00:00', $this->clock('2026-12-12T01:30:00.250Z')->now()->format('Y-m-d\TH:i:s.vP'));
    }

    public function testWithoutAHeaderTheRealClockAnswers(): void
    {
        self::assertSame('2026-12-14 15:00:00', $this->clock(null)->now()->format('Y-m-d H:i:s'));
        self::assertSame('2026-12-14 15:00:00', (new RequestClock(new MockClock(self::REAL), new RequestStack(), true, 'dev'))->now()->format('Y-m-d H:i:s'), 'no request at all (a console command)');
    }

    /** @return iterable<string,array{string}> */
    public static function malformed(): iterable
    {
        yield 'date only' => ['2027-04-10'];
        yield 'no offset' => ['2027-04-10T10:00:00'];
        yield 'words' => ['tomorrow'];
        yield 'text after the instant' => ['2027-04-10T10:00:00Z; DROP'];
        yield 'impossible date' => ['2027-13-45T99:00:00Z'];
        yield 'empty' => [''];
    }

    #[DataProvider('malformed')]
    public function testAMalformedHeaderIsIgnored(string $value): void
    {
        self::assertSame('2026-12-14 15:00:00', $this->clock($value)->now()->format('Y-m-d H:i:s'));
    }

    public function testTheSwitchAndTheEnvironmentGuardTheHeader(): void
    {
        $header = '2027-04-10T10:00:00-05:00';
        self::assertSame('2026-12-14 15:00:00', $this->clock($header, enabled: false)->now()->format('Y-m-d H:i:s'), 'APP_TEST_CLOCK off');
        foreach (['prod', 'test', 'staging'] as $env) {
            self::assertSame('2026-12-14 15:00:00', $this->clock($header, true, $env)->now()->format('Y-m-d H:i:s'), "never in $env");
        }
    }

    public function testTimeZoneAndSleepFollowTheRealClock(): void
    {
        $inner = new MockClock(self::REAL);
        $clock = new RequestClock($inner, new RequestStack(), true, 'dev');
        $zoned = $clock->withTimeZone('America/Chicago');
        self::assertSame('America/Chicago', $zoned->now()->getTimezone()->getName());
        $clock->sleep(30);
        self::assertSame('2026-12-14 15:00:30', $inner->now()->format('Y-m-d H:i:s'));
    }

    public function testNothingOfItShipsInTheProductionImages(): void
    {
        $root = \dirname(__DIR__, 3);
        $services = (string) file_get_contents($root.'/config/services.yaml');
        self::assertStringContainsString("- '../src/Dev/'", $services, 'src/Dev is not auto-registered');
        self::assertSame(1, substr_count($services, 'App\Dev\RequestClock'), 'registered once');
        self::assertGreaterThan(strpos($services, 'when@dev:'), strpos($services, 'App\Dev\RequestClock'), 'and only under when@dev');
        self::assertContains('src/Dev', array_map('trim', explode("\n", (string) file_get_contents($root.'/.dockerignore'))), 'left out of the images');
        self::assertStringNotContainsString('APP_TEST_CLOCK', (string) file_get_contents($root.'/compose.yaml'), 'the production compose file has no switch');
    }
}
