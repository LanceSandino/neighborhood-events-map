<?php

declare(strict_types=1);

namespace App\Tests\Unit\Deploy;

use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\TestCase;

/**
 * @module tests/Unit/Deploy/LockedSecurityFloorsTest
 * @description Locked PHP packages never fall back below a release that fixed a published advisory. composer audit
 *   (CI and the daily check) finds advisories that are known today; this pins the fixes already taken, so a lock
 *   file regenerated from an older branch or cache cannot bring a fixed flaw back.
 * @dependencies composer.lock
 */
#[CoversNothing]
final class LockedSecurityFloorsTest extends TestCase
{
    /**
     * Package => first release with the fixes, and what they fixed.
     * twig/twig 3.31.1 (23–24 November 2026): CVE-2026-133763 to CVE-2026-133768 and CVE-2026-133770 (sandbox
     * policy and allow-list bypasses), CVE-2026-133771 (missing autoescaping for a variable named like a macro
     * import) and CVE-2026-133772.
     * twig/twig 3.32.1 (21 December 2026): CVE-2026-156285 to CVE-2026-156288 (autoescape strategy lost in embed
     * blocks and macros, sandbox bypasses).
     * Symfony 8.2.2 (16 December 2026), per package: the advisories composer audit listed for the 8.2.1 lock,
     * among them remember-me and session handling (security-*), request parsing (http-foundation, http-kernel),
     * route matching against access_control (routing) and outgoing mail (mailer, mime).
     */
    private const FLOORS = [
        'twig/twig' => '3.32.1',
        'symfony/browser-kit' => '8.2.2',
        'symfony/cache' => '8.2.2',
        'symfony/dom-crawler' => '8.2.2',
        'symfony/error-handler' => '8.2.2',
        'symfony/http-client' => '8.2.2',
        'symfony/http-foundation' => '8.2.2',
        'symfony/http-kernel' => '8.2.2',
        'symfony/mailer' => '8.2.2',
        'symfony/mime' => '8.2.2',
        'symfony/monolog-bridge' => '8.2.2',
        'symfony/routing' => '8.2.2',
        'symfony/security-bundle' => '8.2.2',
        'symfony/security-core' => '8.2.2',
        'symfony/security-http' => '8.2.2',
    ];

    public function testLockedPackagesCarryTheirSecurityFixes(): void
    {
        $lock = json_decode((string) file_get_contents(\dirname(__DIR__, 3).'/composer.lock'), true, flags: \JSON_THROW_ON_ERROR);
        $installed = [];
        foreach ([...$lock['packages'], ...$lock['packages-dev']] as $package) {
            $installed[$package['name']] = ltrim($package['version'], 'v');
        }
        foreach (self::FLOORS as $name => $floor) {
            self::assertArrayHasKey($name, $installed, "$name is locked");
            self::assertTrue(version_compare($installed[$name], $floor, '>='), "$name {$installed[$name]} is older than $floor");
        }
    }
}
