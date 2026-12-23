# Test and verification report

## Latest run — 2026-12-23, release 0.19.10-beta.1

A fix in the browser code (CU-20261223-02): the map no longer ignores Reset, a filter or a button chosen while it is still zooming. No server, schema or data change.

| Gate | Result |
|---|---|
| The new browser test on the old code | **Failed in Chromium and WebKit**: after Reset the outline stayed where the zoom to one home had put it |
| PHPUnit (dev image, PHP 8.5.14, PostgreSQL 18.7) | **OK — 739 tests, 18186 assertions** |
| PHPStan level 6 / `composer audit --locked` | Clean / no advisories |
| node:test / importer tests | 71 passed / 49 passed |
| Trivy 0.76.1 on local prod builds, HIGH/CRITICAL, fixed only | App image **0**; nginx image **0** |
| `bin/smoke-prod-image.sh` on local prod builds | **Passed** |
| `scripts/smoke_session.py` | **13/13 passed** |
| Playwright on freshly created stacks | **245 passed**, 2 skipped (the two WebKit location tests, skipped by the spec), 0 failed; Chromium and WebKit with the season tests ran on two separate sets of stacks at the same time |
| The two map zoom tests, 30 times each in WebKit | **60 passed**, 0 failed |

## Run — 2026-12-23, release 0.19.9-beta.1

Security release (CU-20261222-01): PHP 8.5.14, Symfony 8.2.2, Twig 3.32.1, BusyBox and SQLite fixes in both runtime images, Docker's newest postgres:18-alpine. No migration.

| Gate | Result |
|---|---|
| PHPUnit with coverage (dev image, PHP 8.5.14, PostgreSQL 18.7) | **OK — 739 tests, 18186 assertions**; lines 95.57 % |
| PHPStan level 6 / `composer audit --locked` / migrations up-down-up | Clean / no advisories / passed |
| node:test / importer tests / `npm audit` (e2e tools) | 69 passed / 49 passed / 0 vulnerabilities |
| Trivy 0.76.1 on local prod builds, HIGH/CRITICAL, fixed only | App image **0**; nginx image **0** |
| Trivy, PostgreSQL check | **3**: CVE-2026-124747 (BusyBox 1.38.0-r9) in Docker's newest postgres:18-alpine; postgres:19-alpine has the same three |
| `bin/smoke-prod-image.sh` on local prod builds | **Passed** |
| `scripts/smoke_session.py` | Passed |
| Playwright on freshly created stacks | **243 passed**, 2 skipped (the two WebKit location tests, skipped by the spec), 0 failed (27.5 min) |

The browser ran in its own network namespace, forwarding to the stacks: a first run with `--network host` on a shared Docker host failed 3 tests (two showed `net::ERR_NETWORK_CHANGED` or a script that did not load for it; one sign-in request answered 503) and so did not run the 8 season tests that depend on them.

## Run — 2026-12-14, release 0.19.8-beta.1

Security and maintenance release (CU-20261214-01 to -03): SQLite 3.54.1 in the app image, Docker's 2026-12-10 postgres:18-alpine pinned by digest (D-20261214-02), Symfony 8.2.1, PHPUnit 13.5.2, Playwright 1.65.2, and an end-to-end suite that no longer depends on the day it runs (D-20261214-01). No migration.

| Gate | Result |
|---|---|
| PHPUnit with coverage (dev image, PostgreSQL 18.7) | **OK — 738 tests**; lines 95.57 % |
| PHPStan level 6 / `composer audit --locked` / migrations up-down-up | Clean / no advisories / passed |
| node:test / importer tests / `npm audit` (e2e tools) | 69 passed / 49 passed / 0 vulnerabilities |
| Trivy 0.76.1 on local prod builds, HIGH/CRITICAL, fixed only | App image **0**; nginx image **0**; PostgreSQL (the new digest) **0** |
| `bin/smoke-prod-image.sh` on local prod builds | **Passed**, including the check that `src/Dev` is not in the image |
| Playwright on freshly created stacks (`down -v`, no retries), real clock | **243 passed**, 2 skipped, 0 failed (22.7 min, `bin/e2e.sh --retries=0`) |
| Playwright on freshly created stacks, the app container's clock on 2027-06-15 | **243 passed**, 2 skipped, 0 failed (17.9 min; PHP's `date()` read 2027-06-15) |
| CI on the pull request | see its checks |

### The run on a later clock

The app container ran on 2027-06-15, after every demo season, through libfaketime (PHP's clock; PostgreSQL, nginx, Mailpit, Node and the browser kept the real time). The specs pin the browser clock and, through `X-Nhm-Test-Now`, the server's "now" for the same moment, so the seasons answer the same on any day. The earlier runs of this branch on a busy host found two other causes of failure, neither of them the clock. (1) The keyboard registration test (types.spec) picks a random pin spot, and a spot within 4 m of an address that an earlier test listed and released is refused with `pin_collision` (3 of 8 repeats on one stack); the test now nudges its pin and sends again (CU-20261214-04). (2) One run failed art.spec's logo upload with nginx's 429 while the host's load average was above 15, and one failed claim.spec:123 (Sign out everywhere: the other device reached `/login?next=%2Fme`, not `/login?expired=1`), the failure first seen on 2026-11-25 below, which has nothing to do with the clock: it passed in both final runs and is still unexplained.

This settles the 2026-11-25 finding that the suite depended on the real date (lights.spec, sale.spec) and on the shifted clock (the day-scoped status dates).

## Run — 2026-12-06, release 0.19.7-beta.1

Maintenance release (CU-20261206-02): Symfony 8.2 for every `symfony/*` package, Mailpit 1.34.1, actions/setup-node 7.2.0, @playwright/test 1.65.1 and @axe-core/playwright 4.14.1. No migration.

| Gate | Result |
|---|---|
| PHPUnit with coverage (dev image, PostgreSQL 18.7) | **OK — 725 tests, 18129 assertions**; lines 95.81 %; no deprecations |
| PHPStan level 6 / `composer audit --locked` / migrations up-down-up | Clean / no advisories / passed |
| node:test / importer tests / `npm audit` (e2e tools) | 69 passed / 49 passed / 0 vulnerabilities |
| `bin/smoke-prod-image.sh` on local prod builds | **Passed** |
| CI on pull request #63 | php, js-and-python, e2e (Playwright 1.65.1) and CodeQL passed; images: app **0**, nginx **0**; PostgreSQL scan **14** (Docker's postgres:18-alpine, accepted in D-20261206-02) |

## Run — 2026-12-06, release 0.19.6-beta.1

Security release (CU-20261206-01): BusyBox 1.37.0-r32, OpenSSL 3.5.10 and libxml2 2.13.9-r5 in both runtime images; the PHP socket group is created before `apk upgrade` (D-20261206-01). No migration.

| Gate | Result |
|---|---|
| New checks (`testTheSocketGroupKeepsGid101BeforeAlpineUpgrades`, `testRuntimeImagesNameTheDecember2026AlpineFixes`, `testRuntimeImagesNameTheFixedLibxml2`) | Fail on 0.19.5-beta.1's Dockerfile; pass with the fix |
| PHPUnit with coverage (dev image, PostgreSQL 18.7) | **OK — 725 tests**; lines 95.81 % |
| PHPStan level 6 / `composer audit --locked` / migrations up-down-up | Clean / no advisories / passed |
| node:test / importer tests / `npm audit` (e2e tools) | 69 passed / 49 passed / 0 vulnerabilities |
| Image ids | app runs as www-data (82) in fcgi-nginx (101); klogd is 100:102; nginx runs as 101; /run/php is 82:101 in both |
| Trivy on local prod builds, HIGH/CRITICAL, fixed only | App image **0**; nginx image **0** |
| `bin/smoke-prod-image.sh nhmsec-app nhmsec-nginx t` | **Passed** |
| Trivy, PostgreSQL check | **14**: BusyBox, OpenSSL and libxml2 in Docker's postgres:18-alpine, also in its newest digest (not rebuilt since 2026-11-18) |
| CI on the pull request | see its checks |

## Run — 2026-11-25, release 0.19.5-beta.1

Security release (CU-20261125-01): PHP 8.5.13, Twig 3.31.1, libxml2 2.13.9-r3 in both runtime images, Symfony 8.1.12. No migration.

| Gate | Result |
|---|---|
| New checks (`testPhpHasTheNovember2026SecurityFixes`, `testRuntimeImagesNameTheFixedLibxml2`, `LockedSecurityFloorsTest`) | Fail on 0.19.4-beta.1 (PHP 8.5.12, no libxml2 floor, Twig 3.30.0); pass with the fix |
| PHPUnit with coverage (dev image, PostgreSQL 18.7) | **OK — 723 tests, 18115 assertions**; lines 95.81 % |
| PHPStan level 6 / `composer audit --locked` / migrations up-down-up | Clean / no advisories / passed |
| Trivy on local prod builds, HIGH/CRITICAL, fixed only | App image (PHP 8.5.13, libxml2-2.13.9-r3) **0**; nginx image **0** |
| `bin/smoke-prod-image.sh nhm-app nhm-nginx sec` | **Passed** |
| Trivy, PostgreSQL check | **1**: libxml2 2.13.9-r2 (CVE-2026-86144) in Docker's postgres:18-alpine, also in its newest digest |
| CI on the pull request | see its checks |

## Run — 2026-11-13, release 0.19.4-beta.1

Security release (CU-20261113-02): libpq 18.7 in the PHP image. No migration.

| Gate | Result |
|---|---|
| New check (`ContainerConfigTest::testThePhpImageNamesTheFixedLibpq`) | Fails on 0.19.3-beta.1's Dockerfile; **19 of 19** ContainerConfigTest with the fix |
| Trivy on local prod builds, HIGH/CRITICAL, fixed only | App image (Alpine 3.24.4, libpq-18.7-r0) **0**; nginx image **0** |
| `bin/smoke-prod-image.sh nhm-app nhm-nginx smoke` | **Passed** |
| CI on the pull request | see its checks |

## Run — 2026-11-13, release 0.19.3-beta.1

The native dialog sheets (CU-20261112-05) and Docker's rebuilt postgres:18-alpine digest (CU-20261113-01), on PHP 8.5.12 + PostgreSQL 18.7, Symfony 8.1.11. No migration.

| Gate | Result |
|---|---|
| PHPUnit (`sh bin/test.sh`, local dev stack on the new PostgreSQL digest) | **OK — 719 tests, 18105 assertions** |
| Node tests (`tests/js`) | **69 of 69** |
| Playwright, full suite on the branch (local dev stacks) | **243 passed**, 2 skipped (existing) |
| Playwright and PHPUnit in CI on PR #40 | see the PR's checks |
| Viewport screenshots of the register and My house sheets, 1280x800 and 390x844, light and dark | Match main within anti-aliasing |
| Trivy, PostgreSQL check (`--skip-files usr/local/bin/gosu`) | **0** fixed HIGH/CRITICAL (krb5-libs 1.22.3-r0, libxslt 1.1.43-r4) |

## Run — 2026-11-12, release 0.19.2-beta.1

The organizer console fix (CU-20261110-03), the Dependabot updates (CU-20261110-02: PHPUnit 13.4.6, PHPStan 2.3.5, Mailpit 1.33.0,
docker/login-action 4.8.0) and Docker's 2026-11-11 postgres:18-alpine digest (CU-20261112-01), on PHP 8.5.12 + PostgreSQL 18.6, Symfony 8.1.11. No migration.

| Gate | Result |
|---|---|
| PHPUnit 13.4.6 (`sh bin/test.sh --coverage-text`, against the new PostgreSQL digest) | **OK — 719 tests, 18105 assertions** |
| Coverage (pcov) | Lines **95.81 %** (4484/4680), Methods 85.47 % (671/785), branches n/a |
| PHPStan 2.3.5 level 6 | No errors |
| Node tests (`tests/js`) | **68 of 68** |
| Playwright, full suite in CI on PR #39 (before the digest change) | **Passed** (e2e job) |
| New console check (`events.spec`, organizer test, lights demo) | Fails on the old code (`#evType` back to `halloween`; the message before the reload); **3 of 3 passed** with the fix on a freshly seeded stack |
| Trivy on local builds, every severity, fixed only | App image (Alpine 3.24.4) **0**; nginx image **0** (`libxslt-1.1.43-r4`, `zlib-1.4-r0`) |
| Trivy, PostgreSQL check | **Fails, accepted** (D-20261112-01): Docker's newest digest has krb5-libs 1.22.2-r1 and libxslt 1.1.43-r3 (19 HIGH) |
| `bin/smoke-prod-image.sh` | **Passed**, `/healthz` reports 0.19.2-beta.1 |

## Run — 2026-11-10, release 0.19.1-beta.1

Security release (CU-20261110-01, D-20261110-01): zlib 1.4 in both images, new PHP 8.5.12 and PostgreSQL 18.6 base digests (Alpine 3.24.4),
and the pinned PostgreSQL image scanned in CI and daily. Symfony 8.1.11 and the lock are unchanged. No migration. Run locally on the release branch:

| Gate | Result |
|---|---|
| PHPUnit 13.4.5 (`sh bin/test.sh --coverage-text`, against the new PostgreSQL digest) | **OK — 719 tests, 18105 assertions** (new: testRuntimeImagesNameTheFixedZlib, testThePinnedPostgresImageIsScannedInCiAndDaily; both failed before the fix) |
| Coverage (pcov) | Lines **95.81 %** (4484/4680), Methods 85.47 % (671/785), branches n/a |
| PHPStan level 6 | No errors |
| `composer audit --locked` | **No advisories** (lock unchanged) |
| Node tests (`tests/js`) | **68 of 68** |
| Trivy on local builds, every severity, fixed only | App image (Alpine 3.24.4) **0**, composer vendor **0**; nginx image **0**; `zlib-1.4-r0` in both |
| Trivy, the new CI/daily PostgreSQL check | New digest **passes**; the old digest **fails** it (1 CRITICAL brotli CVE-2026-111497, 1 HIGH libcurl CVE-2026-92392) |
| `bin/smoke-prod-image.sh` | **Passed**, `/healthz` reports 0.19.1-beta.1 |
| Python tests, Playwright, `scripts/smoke_session.py` | **not run locally** (no application, script or page change); CI runs them on main |

## Run — 2026-11-05, release 0.19.0-beta.1

Drawn art, the C9 garland, a logo per event and logos in the database (D-20261105-01 to -07, ADR 0013; CU-20261105-02 to -05), on
PHP 8.5.12 + PostgreSQL 18.6, Symfony 8.1.11. Application code is the same from commit `c015187` on; later commits change tests, documents
and screenshots only. The last row is the full browser run on the final tests, with nothing failing.

| Gate | Result |
|---|---|
| Baseline at branch start | **not run**; the branch started from 0.18.0-beta.1, which has its own report |
| PHPUnit 13.4.5 (`sh bin/test.sh --coverage-text`) | **OK — 717 tests, 18095 assertions** on `c015187` (new: NoEmojiInSourcesTest, NoEmojiOnPagesTest, LogoStorageTest) |
| Coverage (pcov) | Lines **95.55 %** (4472/4680), Methods 84.33 % (662/785), Classes 46.09 % (59/128), branches n/a |
| PHPStan level 6 · `lint:twig` · `lint:yaml` · `lint:container` | No errors (`c015187`) · 84 files OK · 21 files OK · OK (lints on `4c17a9c`) |
| `composer audit --locked` | **No advisories** (`4c17a9c`; the lock came from main, not changed here) |
| Node tests (`tests/js`) | **68 of 68** (`4c17a9c`) |
| Python tests (`scripts/tests`) | **OK — 49 tests** (`4c17a9c`) |
| `scripts/smoke_session.py` | **13 of 13** (`c015187`) |
| `docker build --target prod`, `--target nginx` | Both built (`c015187`) |
| `bin/smoke-prod-image.sh` | **Passed** (`c015187`): health, map page, 54 versioned assets, multipart rules, FPM pools, console, automatic close |
| `bin/drill-event-upgrade.sh` | **Passed** against the published 0.9.0-beta.1 (`c015187`), now with a logo: a volume logo becomes the community's and the Halloween's in the database, the file and key stay, next year's hidden event keeps it and answers visitors 404, and 0.9 still shows it after both rollback paths and after the automatic close |
| Playwright (`./bin/e2e.sh`, tiles allowed) | Whole suite on `c015187`: **227 passed, 2 failed, 2 skipped, 8 did not run** in 25.2 min. The failures were one test on two browsers, a selector that no longer told two buttons apart without its emoji; the 8 are the season project, which depends on the others. After fixing the tests: `public.spec:324` on both browsers **passed**; the season project alone (`--no-deps`) **7 passed, 1 failed**, a check for the console's old initial; that test **passed** after updating it. Every test has passed, not all in one run || Playwright (`./bin/e2e.sh`, tiles allowed) | Whole suite on `c015187`: **227 passed, 2 failed, 2 skipped, 8 did not run** in 25.2 min. The failures were one test on two browsers, a selector that no longer told two buttons apart without its emoji; the 8 are the season project, which depends on the others. After fixing the tests: `public.spec:324` on both browsers **passed**; the season project alone (`--no-deps`) **7 passed, 1 failed**, a check for the console's old initial; that test **passed** after updating it. Every test has passed, not all in one run |
| Playwright, full run on the final tests (`E2E_BLOCK_TILES=1 ./bin/e2e.sh`, fresh stacks, commit `67c517c`) | **237 passed, 2 skipped, none failed** (16.0 min), and the e2e job in CI passed on the same commit. The run before it on `d7cb74c` had 1 failure, locally and in CI: art.spec and events.spec used one organizer address and went over the limit of 3 sign-in links per email in 15 minutes, so art.spec now has its own address; the limit itself is unchanged |
| Screenshots | 40 refreshed from those runs, with real map tiles; lights-1440 and demo-390 and lights-390 looked at |

An earlier browser run in this session (65 failed) is **not counted**: its stacks had started with another worktree's compose files, because a
relative `COMPOSE_FILE` resolves against the shell's directory, so the demo's Halloween closed by itself and took the tests that need its homes
with it. The runner was changed to absolute paths and the stacks recreated.

**Looked at by eye** (viewport screenshots, `c015187` or the commit before): lights at 1440 light, 768 dark and 375 light; sale at 1440 light and
430 dark; Halloween at 1440 light and 375 light, its About at 1440 dark; console Overview and the event form at 1440 light; My house at 375 dark before its
fix; lights at 390 in Safari's engine. **Not looked at by eye**: every type at every width in both themes. Those are covered only by automated checks:
no horizontal overflow in `types.spec` and the garland's checks in `art.spec`, at 375–1440 in light and dark; no glyph on the rendered pages in
NoEmojiOnPagesTest (whole documents) and `art.spec` (page text at one width).

## Run — 2026-11-05, release 0.18.0-beta.1

Events close by themselves, past events, the default rule and each event's access (D-20261104-01 to -06; CU-20261104-01 to
-07), on PHP 8.5.12 + PostgreSQL 18.6, Symfony 8.1.10, then Symfony 8.1.11 for the security update (CU-20261105-01). The
rows below say which commit or lock each gate ran on; the production image, drill and audit rows are on the updated lock,
and CI repeats PHPUnit, PHPStan and Playwright on it.

| Gate | Result |
|---|---|
| Baseline at 0.17.0-beta.1 (branch start) | PHPUnit **OK — 652 tests, 17260 assertions** |
| PHPUnit 13.4.5 | **OK — 698 tests, 17630 assertions**, `--no-coverage` (new: EventAutoCloseTest 13, DefaultEventRuleTest 12, PastEventsTest 7, EventAccessTest 9, EventLifecycleRaceTest +3, ContainerConfigTest +1, RollbackDrillTest +1). EventsConsoleTest, HiddenNextEventTest, MultiEventTest and PerEventBrandingTest follow the new contract, with each guarantee asserted on the event's own page. GoldenApiParityTest unchanged |
| Coverage (pcov) | **not measured** at this release |
| PHPUnit on a server clock 430 days ahead (libfaketime, PHP only) | **OK — 698 tests, 17630 assertions**, the same result |
| PHPStan level 6 · `lint:twig` · `lint:yaml` · `lint:container` | No errors · 81 files OK · 21 files OK · OK |
| `composer audit --locked` | **No advisories** on Symfony 8.1.11. On 8.1.10 it failed with 14 advisories in 9 packages (Symfony components, reported 2026-11-04) |
| Migrations up / down / up | **not run**: this release has no migration |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **68/68** · **49/49** |
| Playwright E2E on the four dev stacks, fresh, tiles blocked, real date | **232 passed, 2 skipped** (16.0 min), commit 7a03bba. Two earlier runs had 231 passed and 1 failed, both in the new access steps of events.spec: the test moved on before the console had reloaded (fixed in the test). A first attempt ran on a demo stack left closed by hand and does not count |
| Playwright on a server clock 430 days ahead | **217 passed, 7 failed, 2 skipped, 8 did not run** (13.8 min): see below |
| Session smoke test | **not run** |
| `bin/smoke-prod-image.sh` | **Passed** on the images built with Symfony 8.1.11, including the forced automatic close in the production image |
| `bin/drill-event-upgrade.sh` | **Passed** on the same images: 0.9.0-beta.1 → 0.18, image rollback to 0.9, full restore, then the upgrade production takes with automatic closing on (the past-dated Halloween closes at start, next year's is hidden), image rollback again and forward again, where nothing closes twice and the maintenance loop finds nothing to do |
| Trivy | not run locally (CI scans the images) |

By hand: `app:events:close-ended` on the development demo stack said it was off with the flag, closed the Halloween with
`--force` ("Closed “Halloween” (its last day was 2026-10-30); next year's event #6 is hidden."), and a second run said "No event
has ended: nothing changed." Viewport screenshots at 390 and 1440 px, light and dark, of the map, a thank-you page and Past
events on the fictional demos were looked at, with no horizontal overflow, and so was the console (1440 px light, 390 px light
and dark; 1440 px dark was not captured, and its later row order and action-width changes were not shot again).

### The run on a later clock

PHP ran 430 days ahead (2028-01-09) through libfaketime; PostgreSQL, nginx, Mailpit, Node and the browser kept the real time,
so this is not a faithful later real date. `EVENTS_AUTO_CLOSE=0` held: the demo's Halloween stayed open. The 8 tests that did not
run are the season project (events.spec, season.spec), which depends on the others passing, so **Past events, the default rule
and the console were not exercised on a later clock**. Item 7 of the release brief, a later real date not changing the
results, is **not met for Playwright**. The causes below come from the failures and from reading the code; no fix was run
against them.

| Test | Looks like | What is established |
|---|---|---|
| lights.spec:51, lights.spec:106, sale.spec:54, sale.spec:113 | test dependence on the real date, not a product bug; expected to happen on real dates | One more home matches than expected. The fixtures' day-scoped statuses have fixed dates (lights 2026-12-12; sale 2027-04-10 and -11) and the API drops a status whose date has passed (D-20261031-17, as designed). Inferred, not confirmed by a run. The tests should start failing after those real dates |
| lights.spec:225, sale.spec:235 | artifact of the shifted clock | The test takes "today" from the browser side's real clock and compares it with the shifted server's `status_date`. On a real later date the two should agree. Inferred from the code |
| claim.spec:123 (Sign out everywhere) | **unexplained**; artifact or product not established | The other device reached `/login?next=%2Fme` instead of `/login?expired=1`, so it was signed out, but without the "Session expired" page. Seen once on this clock; it passes on the real date. Reading the session code did not explain it |

A development-only clock pinning the server's date was started for the first group and reverted unverified: no full run was
made with it, and the two tests in the second group would need the server's date too.

## Run — 2026-11-01, release 0.17.0-beta.1

Hidden events (D-20261101-01 to -03; CU-20261101-01 to -03), on PHP 8.5.12 + PostgreSQL 18.6, Symfony 8.1.10. The
bar: the owner's report (closing Halloween showed 2027 to visitors at once) fixed — next year's event is hidden from
every public page and API while residents get ready in My house, and the organizer announces, opens or hides it —
with an additive migration that the upgrade production takes (0.9.0-beta.1 straight to this release), the image
rollback to 0.9 and the full restore.

| Gate | Result |
|---|---|
| Baseline at 0.16.0-beta.1 | PHPUnit **OK — 634 tests** (the 0.16 report) |
| PHPUnit 13.4.5 (with pcov) | **OK — 652 tests, 17260 assertions** (new: HiddenNextEventTest 5, HiddenEventMigrationTest 1, EventStatesTest 7, EventLifecycleRaceTest +4, RollbackDrillTest +1; EventsConsoleTest, MultiEventTest, EventLifecycleRaceTest and the close-preview assertion follow the new contract — next year's is hidden, announced before the switcher shows it — keeping every earlier guarantee) |
| Coverage (pcov) | Lines **95.79 %** ✓ ≥ 85 · Methods 85.63 % · Branches n/a |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` (config, examples) · `lint:container` · `php -l` | No errors · no advisories · 80 files OK · 21 files OK · OK · OK |
| Migrations up / down to zero / up (test database) | OK (8 migrations, Version20261101000001 new) |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **68/68** · **48/48** |
| Playwright E2E on the four dev stacks, tiles blocked (fresh stacks) | **232 passed, 2 skipped** (16.0 min; the same 2 skipped as before). New or changed: season.spec closes Halloween → no 2027 tab, the API answers 404 and its link shows the default event → the resident lists for 2027 with last year's details in My house (its "Getting ready" tab and notice) → the organizer announces it → the tab and "See Halloween 2027" appear, then it opens; events.spec: closing the sale creates a hidden one ("Hidden · residents can get ready"), announced when the test gives back. An earlier full run on the same code also had 232 passed. Two runs on stacks reused for the third and fourth time in an evening failed the keyboard-only tests (1 and then 3 of them) with `pin_collision`: the self-entered homes of earlier runs (unclaimed, never cleaned up) sat on the spots the test picks at random; fresh stacks pass |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (0.17.0-beta.1) |
| `bin/drill-event-upgrade.sh nhm-app nhm-nginx smoke` | **all steps passed**: published 0.9.0-beta.1 with 14 fictional homes → backup → upgrade (5 migrations at start up to Version20261101000001; the same 14 homes, keys and values; one open default occurrence; the Halloween keeps "Spooky streets. Sweet treats.") → edit + new self-entered home (15) → (4a) lights open with their own look, the Halloween's headline "Drill streets." → (4b) the Halloween closes; next year's (2027-10-31, tentative) is **hidden**: not in /api/events, 404 on /api/event?e=, not named by the thank-you page; a resident lists for it; the legacy row keeps the closed Halloween's listing → images back to 0.9.0-beta.1 ("You have 5 previously executed migrations", "Already at the latest version"; the same 15 homes; "Drill streets. Sweet treats.") → edit on 0.9 → forward again (the 0.9 edit kept; next year's listing untouched; still hidden: /api/events closed, open; a second organizer announces it: closed, open, upcoming; the thank-you card links it) → 0.9 + `bin/restore.sh` (exactly 14 homes, no event tables, 3 migrations) → upgraded again (same 14 homes, the custom headline moved again) |
| Trivy | not run locally (CI scans the images) |

Found on the way: the drill's first run grepped Doctrine's log for each migration's name, but Doctrine logs only the
target and the count (fixed: the target and "5 migrations executed"); its announce step hit the sign-in link limit
(three per address per quarter hour) of the organizer who had opened, branded and closed, so a second organizer
announces. The keyboard-only e2e tests drop their self-entry pin on a few random spots and earlier runs' addresses
stay, so a stack reused many times collides (known, not changed here). A visitor who is not signed in could have told a hidden id (401) from an unknown one (404) on /api/me, so My
house resolves the event after the firewall. My house on a hidden event took the default event's colours from the public
/theme.css; it has its own residents-only /me/theme.css now. Screenshots were not refreshed (git restore after each run).

## Run — 2026-10-31, release 0.16.0-beta.1

Community branding and each event's own branding (ADR 0012; CU-20261031-54 to -62), on PHP 8.5.12 + PostgreSQL 18.6,
Symfony 8.1.10. The bar: the owner's report (Halloween words on the Christmas lights and the yard sale of a community
with its own Halloween branding) fixed for pages, emails and the organizer console (a second owner requirement during the
work: the console is the community's, D-20261031-52), Halloween looking exactly as before after the upgrade production
takes — 0.9.0-beta.1 straight to this release — and after an image rollback to 0.9, and What's new without operator
notes.

| Gate | Result |
|---|---|
| Baseline at 0.15.0-beta.1 (branch start, dev stack) | PHPUnit **OK — 616 tests, 16678 assertions** |
| PHPUnit 13.4.5 (with pcov) | **OK — 634 tests, 17044 assertions** (new: EventBrandingTest 4, PerEventBrandingTest 6, EventBrandingMigrationTest 2, OrganizerConsoleNeutralTest 2, WhatsNewTest 2, a summary paragraph in ChangelogReaderTest, the drill's branding checks in RollbackDrillTest; AdminConsoleTest and HeaderBrandingTest each assert the new contract — the community console no longer colours an event, the sign-in subject names no event — keeping every earlier assertion's guarantee) |
| Coverage (pcov) | Lines **95.46 %** ✓ ≥ 85 · Methods 84.07 % · Branches n/a. New modules: EventBranding 100 % lines, EventBrandingView 100 %, EventBlockMirror 95.65 %, ChangelogReader 100 % |
| Halloween parity | `tests/fixtures/golden/0.15.0-beta.1/branding-halloween.json`, captured from the unchanged 0.15.0-beta.1 code for a fictional community with its own Halloween branding and three open events: after the migration (from 0.15 data and from a 0.9 database) the Halloween hero, sidebar brand, side panel, About page, /theme.css and /api/community are identical (EventBrandingMigrationTest). GoldenApiParityTest: the 0.9, 0.11 and 0.15 answers unchanged. Page by page against the published 0.15.0-beta.1 images (fictional demo, own Halloween branding, normalized for asset fingerprints, versions, CSRF tokens and the What's new dialog): `/`, `/about`, `/privacy`, `/terms`, `/accessibility`, `/login` differ only in the sidebar icon's class (`ghost` → `side-icon`); `/api/community`, `/api/event`, `/api/homes` identical. (A first comparison found the new theme block had joined `</head>` onto the stylesheet line; fixed, compared again) |
| Organizer console | OrganizerConsoleNeutralTest: on every console page the community's mark (logo, else initial), icon and title, no /theme.css, no Halloween word or emoji; an event's data names its event and type; the draft preview uses its own colours (organizer-only stylesheet). In a browser (events.spec, lights demo whose default is the lights and whose Halloween has its own branding), light and dark: Overview, Community, Boundary, Addresses, Review requests, Audit and Events show no word, emoji or colour of the default event or of Halloween outside an event's own section, and the console's own colour. Console viewport screenshots at 390 and 1440 px, light and dark, on the owner-like community were looked at (not committed) |
| Acceptance (owner's case) | PerEventBrandingTest: the lights' and the sale's `/`, `/about`, `/login`, `/me` (signed in), `/privacy`, `/terms`, `/accessibility`, `/changelog` show none of ghost, trick-or-treat, treats, candy, scare, pumpkin, 🎃, 👻 outside the switcher's tab labels; the sign-in, claim and review emails neither; Halloween keeps its branding. Viewport screenshots at 390 and 1440 px, light and dark, of a fictional owner-like community with all three events open, and of the console's Branding and Community pages, were looked at (not committed) |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` · `lint:container` | No errors · no advisories · 80 files OK · 21 files OK · OK |
| Migrations up / down to zero / up (test database) | OK (7 migrations, Version20261031000004 new) |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **68/68** · **48/48** (1 new: the drill's headline change keeps every other setting) |
| Playwright E2E on the four dev stacks, tiles blocked | **232 passed, 2 skipped** (17.0 min) on the finished feature. New: events.spec "each event has its own branding…" (both Halloween tabs keep the demo's own branding at 390 and 1440 px; the lights and the sale show their own look and no Halloween word) and "the organizer console names the community…"; season.spec checks the lights and the sale it opens take nothing of the demo's Halloween branding and restores the demo's Halloween through the new Branding section. Two later fixes (the line break before `</head>`, the boundary editor's outline colour) were followed by admin.spec **3/3** and events.spec **7/7** again (with tiles, for the screenshots). An earlier full run had **223 passed** and 1 failure (admin.spec read the Community page's event type, which the first console change had removed; it is kept read-only now) with the 7 season tests not run; the season project then passed after the e2e word check left out residents' listings (below) |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images (final tree) | **7/7 passed** (0.16.0-beta.1) |
| `bin/drill-event-upgrade.sh nhm-app nhm-nginx smoke` (final images) | **all steps passed** (116 s): published 0.9.0-beta.1 with 14 fictional homes and the demo's own headline "Spooky streets. Sweet treats." → backup → upgrade (4 migrations at start; same 14 homes, keys and values; 1 occurrence, open and the default; the Halloween owns the custom branding and shows it) → edit + new self-entered home → (4a) Christmas lights opened next to it show "Holiday nights. Bright lights."; the Halloween's headline changed to "Drill streets." also reaches the keys the 0.9 image reads → (4b) the Halloween closes, next year's is created upcoming on 2027-10-31 (tentative), a resident lists for it, the legacy row keeps the closed Halloween's listing → images back to 0.9.0-beta.1 ("You have 4 previously executed migrations", "Already at the latest version"; the same 15 homes; the page shows "Drill streets. Sweet treats.") → edit on 0.9 → forward again (the 0.9 edit in the closed Halloween; next year's listing untouched; /api/events closed, open, upcoming; each event keeps its look) → 0.9 + `bin/restore.sh` of the pre-upgrade dump (exactly the 14 homes, no event tables, 3 migrations) → upgraded again (same 14 homes; the custom headline moved again) |
| Trivy | not run locally (CI scans the images) |

Found on the way: the e2e word check first flagged the lights demo's own listing words ("candy cane lane" in a fictional
note, the lights' "Treats" tag) — resident content, now left out of the check like the switcher; the console's
community page had lost the read-only event type that the admin e2e test (D-20261031-01) reads, and keeps it now; the
default tab icon was Halloween's pumpkin on every event (now the type's own), the draft preview took the default event's
colours (now its own, from an organizer-only stylesheet) and the boundary editor drew in Halloween's orange (now the
console's colour).

Screenshots (`docs/design/screenshots/`, with OpenStreetMap tiles, fictional lights demo whose Halloween now has its
own branding, browser clock pinned to a night of the season; the console on fresh stacks): new `events-sale-{1440,390}.png`
(the sale next to a Halloween with its own branding); refreshed `events-closed-{1440,390}.png` (the Halloween's own
headline and colours), `admin-events-1440.png`, `ventura-admin-overview.png` and `ventura-admin-map.png` (the console's
own colours, the community's mark, each event's type mark). The others were left as committed (their pages do not
change).

## Run — 2026-10-31, release 0.15.0-beta.1

Several published events per community (ADR 0011; CU-20261031-45 to -53), on PHP 8.5.12 + PostgreSQL 18.6, Symfony
8.1.10. The bar: the owner's decisions of 2026-10-31 (several events, default event, close → next year, residents per
event) with Halloween, Christmas lights and the garage sale unchanged inside an event, the acceptance audit kept true
for the new model, and the upgrade production takes — 0.9.0-beta.1 straight to this release, every migration in
order — run on the built images.

| Gate | Result |
|---|---|
| Baseline at 0.14.0-beta.1 (branch start, dev stack) | PHPUnit **OK — 587 tests, 14553 assertions** |
| PHPUnit 13.4.5 (with pcov) | **OK — 616 tests, 16678 assertions** (new: NextEventTest 16, MultiEventTest 7, MultiEventMigrationTest 2, the bridge rule, the 0.15 golden answers; EventLifecycleRaceTest's 5 replace EventActivationRaceTest's 3; tests of the one-active switch rewritten for the new flows, CU-20261031-51) |
| Coverage (pcov) | Lines **95.33 %** ✓ ≥ 85 · Methods 83.68 % · Branches n/a |
| Halloween parity | GoldenApiParityTest: the 0.9 and 0.11 answers kept key by key; the 0.15 fixtures add exactly `state`, `dates_tentative`, `is_default` at the end of the event; homes unchanged. PublicPrivacyTest unchanged and green. A one-event install shows no switcher (season.spec checks it on the demo). No page-by-page HTML diff was made this time |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` · `lint:container` | No errors · no advisories · 80 files OK · 21 files OK · OK |
| Migrations up / down to zero / up (test database) | OK (6 migrations, Version20261031000003 new) |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **68/68** (1 new: every request names its event) · **47/47** |
| Playwright E2E on the four dev stacks, tiles blocked (fresh stacks) | **230 passed, 2 skipped** (17.1 min; the same 2 skipped as before). New: events.spec.mjs (5 tests on the lights demo: the switcher by mouse and keyboard, "/" = the default, closed message, upcoming cards, theme per tab, saved stops per tab, axe light and dark, no overflow 375–1440 px, My house with "Use last year's details", organizer open/close/default); season.spec.mjs rewritten (close → next year → open, lights and sale next to it). A first run on stacks started before the migration existed failed the 3 Ventura tests with a database error (the dev database had not run the new migration); the run above is on fresh stacks |
| Re-run of the season project (events + season, after bin/e2e.sh's demo seed) with OpenStreetMap tiles | **6 passed** (1.4 min): both specs run again on the state the first run left; refreshes the screenshots below. lights.spec with tiles: **22 passed** (1.6 min) |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (0.15.0-beta.1) |
| `bin/drill-event-upgrade.sh nhm-app nhm-nginx smoke` | **all steps passed** (121 s): published 0.9.0-beta.1 with 14 fictional homes → backup → upgrade (3 migrations at start; same 14 homes, keys and values; 1 occurrence, open and the default, 14 event listings) → edit + new self-entered home → (4b) an organizer closes the Halloween of 2026-10-30, next year's is created upcoming on 2027-10-31 (tentative), a resident lists for it, the legacy row keeps the closed Halloween's listing, no homes on the map → images back to 0.9.0-beta.1 ("You have 3 previously executed migrations", "Already at the latest version"; the same 15 homes) → edit on 0.9 → forward again (the 0.9 edit is in the closed Halloween; next year's listing untouched; /api/events closed, upcoming) → 0.9 + `bin/restore.sh` of the pre-upgrade dump (exactly the 14 homes, no event tables, 3 migrations) → upgraded again (same 14 homes) |
| Trivy | not run locally (CI scans the images) |

Found and fixed on the way, each with a test: the claim confirmation page rendered another event's tags (500) when the
request named a non-default event; the upcoming card's date lost its capital (Twig `capitalize`); same-named events
("Halloween") were ambiguous in My house; a draft's preview showed the public switcher.

Screenshots (`docs/design/screenshots/`, with OpenStreetMap tiles, fictional lights demo, browser clock pinned to a night
of the season): new `events-switcher-{1440,390}.png`, `events-switcher-dark-{1440,390}.png`, `events-closed-{1440,390}.png`;
refreshed `lights-{1440,390}.png`, `lights-dark-{1440,390}.png`, `lights-register-390.png`, `lights-me-390.png` (the lights
demo now shows the switcher) and `admin-events-1440.png` (the new console). The others were left as committed.

## Run — 2026-10-31, release 0.14.0-beta.1

The finishing release of the event-types roadmap (CU-20261031-31 to -44), on PHP 8.5.12 + PostgreSQL 18.6, Symfony
8.1.10. No schema change. The bar: the release-blocking acceptance audit ([event-types-acceptance.md](event-types-acceptance.md))
with a test behind every item, Halloween unchanged apart from named bug fixes, and the upgrade production takes —
0.9.0-beta.1 straight to this release, every migration in sequence — run on the built images.

| Gate | Result |
|---|---|
| Baseline at 0.13.0-beta.1 (branch start, dev stacks) | PHPUnit **OK — 558 tests, 14176 assertions** |
| PHPUnit 13.4.5 | **OK — 587 tests, 14553 assertions** (29 new: 15 contact-check table cases, the event-neutral copy check, the compact brand and gate notice, the legal pages per type, the sale's offered filters, the reference configs, 5 acceptance tests; the contact, filter, badge, brand, gate-notice and neutral-copy tests ran red before their fix) |
| Coverage (pcov) | Lines **95.28 %** ✓ ≥ 85 · Methods 83.38 % · Branches n/a |
| Halloween parity | 28 server-rendered pages of the four stacks diffed before and after (asset fingerprints aside): Halloween's pages are identical except the named fixes (the Ventura example's long name gets the compact brand; one full stop after the gate notice); lights pages change only in the badge, the brand class and the legal words; the sale's also in its Filters order. GoldenApiParityTest and PublicPrivacyTest unchanged and green |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` · `lint:container` | No errors · no advisories · 79 files OK · 21 files OK (config, examples and the two reference configs) · OK |
| Migrations up / down to zero / up (test database) | OK (5 migrations; no new one) |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **67/67** (1 new: a hostile shared link) · **47/47** |
| Playwright E2E on the four dev stacks, tiles blocked (fresh stacks) | **225 passed, 2 skipped** (12.9 min; the same 2 skipped as before): 100 new cross-type tests in types.spec.mjs — the brand, notices and footer per type; no overflow at 7 widths in light and dark; larger text with more contrast at 7 widths; reduced motion; axe on the lights' and the sale's other public pages and every type's selected home, both themes; a keyboard-only walk through each type — and Halloween phone screenshots at 390 px on both engines |
| Playwright E2E with OpenStreetMap tiles (the one tile run, fresh stacks; refreshes the screenshots) | **225 passed, 2 skipped** (12.4 min). Its Organizer → Events screenshot showed the draft's "Put on the map" button white on white (CU-20261031-43): after the fix, `season` alone (`--no-deps`, tiles blocked, a fresh demo stack; that page has no map) passed with the new check and retook `admin-events-1440.png` |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (0.14.0-beta.1: /healthz, the map page, 6 versioned assets, multipart rules, the upload endpoint, all FPM pools, the console); home-map.js and the reference configs are in the images. Rebuilt and run again on the final tree after the admin.css fix: 7/7 |
| `bin/drill-event-upgrade.sh nhm-app nhm-nginx smoke` (images of the tree before the admin.css-only fix) | **all 8 steps passed** (113 s): published 0.9.0-beta.1 with 14 fictional homes → backup → upgrade to 0.14.0-beta.1 (both migrations at start; same 14 homes, keys and values; 1 occurrence, 14 event listings) → edit + new self-entered home → images back to 0.9.0-beta.1 ("You have 2 previously executed migrations", "Already at the latest version"; the same 15 homes) → edit on 0.9 → forward again (the 0.9 edit is in the event tables) → 0.9 + `bin/restore.sh` of the pre-upgrade dump (exactly the 14 homes, no event tables, 3 migrations) → upgraded again (same 14 homes) |
| Trivy | not run locally (CI scans the images) |

Bugs the audit and the visual pass found, each with a failing test first: a seven-digit phone rule refusing "items
100-1000"; sale filters for categories the event leaves out; the sale's day toggles after the kind-of-sale toggles; the
top-bar range "APR 10 – APR 11"; three-line sidebar brands for long names (also Halloween's Ventura example); the
footer name widening phones on the lights; peach notices on the lights and the sale; a double full stop after the gate
notice; holiday words in the legal pages, the address examples and an error message; Leaflet pins that ignored Enter;
no keyboard way to place the self-entry pin; My house losing the focus after a save; the 📝 marker shown on cards
(a CSS cascade bug); cards wider than a 390–430 px phone with larger text (Halloween); the console's "Put on the map" button white on white. The acceptance tests added for
items without a test passed at once: no data bug was found.

Screenshots (`docs/design/screenshots/`, with OpenStreetMap tiles from the one tile run, fictional demo data; browser
clock pinned for the lights and the sale, and for the new Halloween 390 px shots): `lights-{1440,390}.png`,
`lights-dark-{1440,390}.png`, `lights-register-390.png`, `lights-me-390.png`, the same six `sale-*.png`, Halloween's
existing names (`demo-{375,430,768,1180,1440}.png`, `demo-dark-{375,1440}.png`, written at the iPhone's 3× scale by the
webkit project, as before) plus the new `demo-390.png` and `demo-dark-390.png`, the Ventura map pages
(`ventura-{375,430,1180,1440}.png`, which show the compact brand), and `admin-events-1440.png`. The organizer
overview and boundary captures were left as committed.

## Run — 2026-10-31, release 0.13.0-beta.1

The garage sale, the third event type (ROADMAP Stage 4; CU-20261031-25 to -30), on PHP 8.5.12 + PostgreSQL 18.6,
Symfony 8.1.10. The bar was Halloween and Christmas lights parity first (every earlier test, API answer and page
unchanged), then the sale end to end with the browser clock pinned to moments of the sale, and a note with contact
details never stored.

| Gate | Result |
|---|---|
| Baseline at 0.12.0-beta.1 (branch start, dev stacks) | PHPUnit **OK — 422 tests, 13654 assertions** |
| PHPUnit 13.4.5 | **OK — 558 tests, 14176 assertions** (136 new: 102 contact-detail cases, 24 GarageSaleType tests, 8 sale integration tests, the YAML settings and Twig day helpers; tests that pinned "Halloween and Christmas lights are enabled" now pin all three keys, and their "not offered" cases use a narrower registry or a newer release's type with a widened check) |
| Coverage (pcov) | Lines **95.24 %** ✓ ≥ 85 · Methods 83.17 % · Branches n/a · GarageSaleType 100 %, EventTypeRegistry 100 %, ListingDraft 99 %, ContactDetails 98 %, ScheduleWindows 98 %, AppExtension 96 %, EventLifecycle 91 %, OccurrenceInput 91 %, CommunityBootstrapper 87 %, OccurrenceSettingsSync 87 % |
| Halloween and Christmas parity | GoldenApiParityTest, PublicPrivacyTest and HolidayLightsTest unchanged and green; 9 pages of the Ventura, Halloween demo and lights stacks (`/`, `/about`, `/privacy`) byte-identical with and without the moved fragments (asset fingerprints aside); computed styles of the lights pages identical before and after moving their shared CSS to common.css (3,450 elements × 23 properties, 390 and 1440 px, light and dark, map, About and the listing sheet); the tiles-blocked lights screenshots of this run equal the committed ones (4 byte-identical, lights-1440 differs in 12 pixels by one colour level, lights-me only in its random house number); the Halloween screenshots differ only where the committed ones have real map tiles and in the footer's version text |
| Display status | 48 shared cases (14 garage_sale, written with the event core and now run through the sale type and module: DST in Chicago and New York, month end, paused and sold out today vs another day, closed, no window, no windows at all) green in PHPUnit and node:test |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` · `lint:container` | No errors · no advisories · 79 files OK · 19 files OK (config and examples) · OK |
| Migrations up / down to zero / up (test database) | OK (no new migration in this release) |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **66/66** (10 new for the sale) · **47/47** |
| Playwright E2E on the four dev stacks (chromium, webkit-iphone, then `season`) | **125 passed, 2 skipped** on the final tree (the same 2 skipped as before): 22 new sale tests (theme, sale row and pill, every filter with its count and search over categories and notes, open now vs opens at, sold out today vs tomorrow, paused for one day, closed, never "Open now" outside a home's hours, cards/pins/panel agree, saved stops per event, the route without a provider and its rules, axe light and dark on 4 pages, 7 widths without overflow and with 44 px targets, reduced motion, the map blocked, the listing form refusing a note with a phone number — no email, nothing stored — then listed, a payment handle refused in My house, paused, sold out and closed); the season test lists one demo home for Halloween, Christmas lights and the rummage sale in turn (three independent listings, only the current one public) and returns the demo to Halloween |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (0.13.0-beta.1: /healthz, the map page, 6 versioned assets, multipart rules, the upload endpoint, all FPM pools, the console); the sale's templates, stylesheets, module and demo are in the images |
| Trivy | not run locally (CI scans the images) |

## Run — 2026-10-31, release 0.12.0-beta.1

Christmas lights, the second event type (ROADMAP Stage 3; CU-20261031-18 to -24), on PHP 8.5.12 + PostgreSQL 18.6,
Symfony 8.1.10. The bar was Halloween parity first (every earlier test, API answer and page unchanged), then the lights
season end to end with the browser clock pinned to nights of the season.

| Gate | Result |
|---|---|
| Baseline at 0.11.0-beta.1 (branch start, dev stacks) | PHPUnit **OK — 385 tests, 13334 assertions** |
| PHPUnit 13.4.5 | **OK — 422 tests, 13654 assertions** (the lights type, API projection, demo seed, preview and switch tests run red before the code; tests that pinned "only Halloween is enabled" now pin the new set and test garage_sale as not offered) |
| Coverage (pcov) | Lines **94.96 %** ✓ ≥ 85 · Methods 82.38 % · Branches n/a · HolidayLightsType 99 %, TypeDefaults 100 %, CommunityPresenter 100 %, ListingRepository 99 %, OccurrenceInput 85 % (from 78 %), EventBlockSchema 100 % (from 69 %) |
| Halloween parity | GoldenApiParityTest and PublicPrivacyTest unchanged and green; the Halloween demo's `/`, `/about`, `/login` and the Ventura map are byte-identical to 0.11.0-beta.1 except `<html data-event-type="halloween">` and the "What's new" release notes; the tiles-blocked Halloween screenshots of 0.11.0-beta.1 and this branch, taken the same way: 11 of 17 pixel-identical, the phone captures differ only in the footer's version text, two differ by at most one colour level in a shadow, the organizer captures grow with the data each run adds (their height changed between two runs of this branch too) |
| Display status | 48 shared cases (6 new for lights: season preview, season over, the end minute, tomorrow's window, off tonight on New Year's Eve, done before the first night) green in PHPUnit and node:test |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` · `lint:container` | No errors · no advisories · 56 files OK · 18 files OK · OK |
| Migrations up / down to zero / up (test database) | OK (no new migration in this release) |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **56/56** · **47/47** |
| Playwright E2E on the three dev stacks (chromium, webkit-iphone, then `season`) | **103 passed, 2 skipped** on the final tree: 22 new lights tests (theme and season pill, every filter and the night picker, Dec 31 → Jan 1, off tonight, done for the season, never "Lights on" outside a window, cards/pins/panel agree, saved stops per event, the tour without a provider, axe light and dark on 4 pages, 7 widths without overflow and with 44 px targets, reduced motion, the map blocked, the listing form and My house actions); the season test also puts Christmas lights after Halloween on the demo stack (the Halloween homes archived and invisible) and returns it to Halloween |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (0.12.0-beta.1: /healthz, the map page, 6 versioned assets, multipart rules, the upload endpoint, all FPM pools, the console) |
| Trivy | not run locally (CI scans the images) |

## Run — 2026-10-31, release 0.11.0-beta.1

Event-scoped listings (ROADMAP Stages 2 and 5; CU-20261031-08 to -17), on PHP 8.5.12 + PostgreSQL 18.6, Symfony 8.1.10.
The bar was data integrity and the rollback path first: the backfill lossless on a seeded 0.10 database, the legacy
table equal to the active Halloween event in both directions, and both rollback paths run for real.

| Gate | Result |
|---|---|
| Baseline at 0.10.0-beta.1 (branch start, dev stacks) | PHPUnit **OK — 308 tests, 10970 assertions** |
| PHPUnit 13.4.5 | **OK — 385 tests, 13332 assertions** (77 new; the migration, bridge, display-status, privacy-widening and console tests were run red before the code) |
| Coverage (pcov) | Lines **94.16 %** ✓ ≥ 85 · Methods 81.07 % · Branches n/a · ScheduleWindows, DisplayStatus, ResidentHomes 100 % lines, ListingRepository 99 %, EventLifecycle 91 %, OccurrenceInput 78 %, EventBlockSchema 69 % (the several-days branches wait for the types that use them) |
| Migration fidelity (`EventOccurrencesMigrationTest`) | seeded 0.10 database (9 listings over 4 dates: hidden, pending review, unpublished, out of boundary, a hold, two past seasons, a future date): 4 occurrences (2 archived, 1 active, 1 draft), every row and window copied field for field, `/api/homes` equal to 0.10's frozen query; down drops only the new tables and leaves the legacy rows identical; up again gives the same result |
| Bridge (`LegacyBridgeTest`) | legacy table = active event after claim, edit, status, visibility, pending review, hide/unhide, release and erasure; 0.9-style inserts/updates/moves/deletes reach the event tables; guarded app writes are not copied back |
| Display status | 42 shared cases (DST in New York and Chicago, New Year's Eve, month ends, day-scoped statuses, before/inside/after) green in PHPUnit and node:test; 2,000 seeded homes/moments: Halloween's rules = `statusOf` |
| Activation race (`EventActivationRaceTest`, forked processes) | 4 drafts at once → 1 activated, 3 refused (`changed`); the same draft 3× → 1 activation, 1 audit event; a second active row refused by the unique index |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` · `lint:container` | No errors · no advisories · 38 files OK · 15 files OK · OK |
| Migrations up / down to zero / up (test database) | OK |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **44/44** · **47/47** |
| Playwright E2E on both dev stacks (chromium, webkit-iphone, then `season`) | **81 passed, 2 skipped** on the final tree (the new season test: Events console, draft preview, switch, last season gone, a shared link for the ended event, My house "List for" from an empty form; the year-store move on both engines) |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (0.11.0-beta.1; the home page is now the demo's map page, 6 versioned assets) |
| `bin/drill-event-upgrade.sh nhm-app nhm-nginx smoke` | **all 8 steps passed** (1 min 52 s): published 0.9.0-beta.1 with 14 fictional homes → backup → upgrade (startup migrations; same 14 homes, keys and values; 1 occurrence, 14 event listings) → edit + new self-entered home on 0.11 → images back to 0.9.0-beta.1 ("You have 2 previously executed migrations…", "Already at the latest version"; same 15 homes incl. the edit and the new home) → edit on 0.9 → forward again (the 0.9 edit is in event_listings) → 0.9 + `bin/restore.sh` of the pre-upgrade dump (exactly the 14 pre-upgrade homes, no event tables, 3 migrations recorded) → upgraded again (same 14 homes) |
| Trivy | not run locally (CI scans the images) |

## Run — 2026-10-31, release 0.10.0-beta.1

Event types, Halloween first (ROADMAP Stage 1; CU-20261031-01 to -06), on PHP 8.5.12 + PostgreSQL 18.6, Symfony 8.1.10.
The acceptance bar was Halloween parity with 0.9.0-beta.1, measured against a baseline taken first on fresh dev stacks.

| Gate | Result |
|---|---|
| Baseline at 0.9.0-beta.1 (fresh stacks, before any change) | PHPUnit 280 passing (the new README test was the 281st, red) · lines 93.96 % · PHPStan and `composer audit` clean · node:test 30/30 · Python 45/45 · Playwright **78 passed, 2 skipped** · session smoke 13/13 |
| PHPUnit 13.4.5 | **OK — 308 tests, 10970 assertions** (27 new; 20 of them — registry, Halloween type, parity, migration, schema and golden tests — were run red before the code) |
| Coverage (pcov) | Lines **94.79 %** ✓ ≥ 85 · Methods 81.64 % · Branches n/a · new `src/Event` classes and ListingDraft/ListingRepository/ResidentHomes 100 % lines |
| Golden API parity (`GoldenApiParityTest`, and live on both rebuilt stacks) | `/api/event`, `/api/community`, `/api/homes`, `/api/homes/{id}` of the demo and Ventura stacks: every 0.9 key with the same value in the same order; the only new key is `event.type` |
| Normalization parity | 600 seeded listing inputs: same drafts and same field errors as the frozen 0.9 ListingDraft · 400 seeded homes: same filters, statuses, symbols, tags, pins, cards and panels as the frozen 0.9 browser libraries |
| Server-rendered pages (7 per stack) | identical to 0.9 apart from whitespace between flex items and `event.type` in the page data |
| E2E screenshots, tiles blocked, fresh stacks | **16 of 17 pixel-identical** to the 0.9 baseline; `ventura-admin-overview` differs only in the geometry version's creation time (the stack was created later) |
| PHPStan level 6 · `composer audit --locked` · `lint:twig` · `lint:yaml` · `lint:container` | No errors · no advisories · 35 files OK · 15 files OK · OK |
| Migrations up / down to zero / up (test database) | OK; the migration test also goes down and up with listings in place and backfills every row |
| 0.9.0-beta.1 image against the migrated database | start-up migration step warns about one newer executed migration, "Already at the latest version", exit 0; `app:db:ping` ok |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **37/37** · **45/45** |
| Playwright E2E on both dev stacks (chromium + webkit-iphone) | **78 passed, 2 skipped** on the new code before the version bump (fresh stacks) and again on the final tree |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (0.10.0-beta.1) |
| Trivy | not run locally (CI scans the images) |

## Run — 2026-10-30, release 0.9.0-beta.1

Symfony 8.1 (CU-20261030-03), on PHP 8.5.12 + PostgreSQL 18.6:

| Gate | Result |
|---|---|
| PHPUnit 13.4.5 on Symfony 8.1.10 | **OK — 280 tests** (the new `FrameworkPolicyTest` fails on the 7.4 composer.json) |
| Coverage (pcov) | Lines **94.35 %** ✓ ≥ 85 · Methods 81.39 % · Branches n/a |
| PHPStan level 6 · `composer audit --locked` · migrations up/down/up | No errors · no advisories · OK |
| `lint:container` · `lint:yaml config` · `lint:twig` · dev/prod cache warmup · container deprecations | OK · OK · 28 files OK · OK · none |
| node:test on Node 24 · Python 3.14 + shapely 2.2.0 | **30/30** · **45/45** |
| Playwright E2E on both dev stacks (chromium + webkit-iphone) | **78 passed, 2 skipped**; no deprecation or error in the app logs |
| Session smoke test | **13/13** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (Kernel 8.1.10) |
| Trivy 0.76.1 on the built images (fixed HIGH/CRITICAL) | **0** |

## Run — 2026-10-30, release 0.8.0-beta.4

Security release (CU-20261030-01): curl 8.23.0, Symfony 7.4.22, PHPUnit 13.4.5, current digests.

| Gate | Result |
|---|---|
| Trivy 0.76.1 on the built prod and nginx images (fixed HIGH/CRITICAL) | 1 HIGH (curl/libcurl 8.22.0-r0, CVE-2026-92392) in the published images · **0 after** |
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** |
| PHPUnit 13.4.5 on PHP 8.5.12 + PostgreSQL 18.6 | **OK — 278 tests, 5411 assertions** (the new scan assertion fails on the 0.8.0-beta.3 workflows) |
| Coverage (pcov) | Lines **94.39 %** ✓ ≥ 85 · Methods 81.58 % · Branches n/a |
| PHPStan level 6 · `composer audit --locked` · migrations up/down/up | No errors · no advisories · OK |
| node:test on Node 24 | **30/30** |
| Playwright compact-list test pinned to the event day (chromium + webkit-iphone) | **2/2 passed** (fails before CU-20261030-02: rows 79.2 / 80.2 px, limit < 70) |

## Run — 2026-10-24, release 0.8.0-beta.3

Fix for the 0.8.0-beta.2 production outage (CU-20261024-05/-06):

| Gate | Result |
|---|---|
| `bin/smoke-prod-image.sh` on the built prod and nginx images | **7/7 passed** (on the published 0.8.0-beta.2 images it fails: nginx unhealthy, /healthz 500) |
| PHPUnit 13.4 on PHP 8.5.12 + PostgreSQL 18.6 | **OK — 278 tests, 5411 assertions** (the two new `ContainerConfigTest` tests fail on the 0.8.0-beta.2 config) |
| PHPStan level 6 · `composer audit --locked` | No errors · no advisories |
| Playwright E2E (chromium + webkit-iphone) | **78 passed, 2 skipped** |
| Session smoke test | **13/13** |

## Run — 2026-10-24, release 0.8.0-beta.2 (withdrawn: answered 500 in production, see CU-20261024-05)

Security release (CU-20261024-01 to -04) on both development stacks, rebuilt on the new base digests:

| Gate | Result |
|---|---|
| PHPUnit 13.4 on PHP 8.5.12 + PostgreSQL 18.6 | **OK — 276 tests, 5398 assertions** (`ContainerConfigTest` 14/14; 6 of its tests fail on the 0.8.0-beta.1 config) |
| Coverage (pcov) | Lines **94.03 %** ✓ ≥ 85 · Methods 79.95 % · Branches n/a |
| PHPStan level 6 · `composer audit --locked` · migrations up/down/up | No errors · no advisories · OK |
| node:test on Node 24.22.1 | **30/30** (the id-escaping test fails before the fix) |
| Python 3.14 + shapely 2.2.0 | **45/45** |
| Playwright E2E (chromium + webkit-iphone, Mailpit 1.32.0) | **78 passed, 2 skipped** (a clean run on the final tree; the logo upload goes through the upload pool) |
| Session smoke test | **13/13** |
| Trivy 0.76.1 on the built prod and nginx images (fixed HIGH/CRITICAL) | 1 HIGH each before (brotli-libs 1.2.0-r1, CVE-2026-111497) · **0 after** |
| Live checks on the dev stack | multipart body to `/`, `/api/auth/request-link`, `/api/me/homes`, `/api/admin/community` → **415**; logo upload and removal through the upload pool → 200; `php-fpm -tt` shows file_uploads off on www and mail, allow_url_fopen off and the disabled functions on all three pools |

## Run — 2026-10-21, release 0.8.0-beta.1

Latest stable stack (CU-20261021-52 to -54) on the development stacks, both moved to PostgreSQL 18 with `bin/upgrade-postgres.sh`
(17.11 → 18.6, 15 tables each, identical row counts):

| Gate | Result |
|---|---|
| PHPUnit 12.5 on PHP 8.5.12 + PostgreSQL 18.6 | **OK — 273 tests, 5162 assertions** |
| Coverage (pcov) | Lines **94.08 %** ✓ ≥ 85 · Branches n/a |
| PHPStan level 6 · `composer audit --locked` · `composer validate` | No errors · no advisories · valid |
| node:test on Node 24 | **29/29** |
| Python 3.14 + shapely 2.2.0 (importers, operator scripts incl. the upgrade script's refusals) | **45/45** |
| Playwright E2E (chromium + webkit-iphone, Mailpit 1.31.6) | **78 passed, 2 skipped** (a clean run with no edits during it) |

## Run — 2026-10-21, release 0.7.0-beta.6

PHP 8.3.36 security release (CU-20261021-51), dev stacks rebuilt on the new base image: PHPUnit **272 tests, 5153 assertions** OK;
PHPStan no errors; `composer audit --locked` no advisories; session smoke **13/13**.

## Run — 2026-10-21, release 0.7.0-beta.5

0.7.0-beta.4 plus the privacy notice's cookie section and `CLOUDFLARE_PROXY` (CU-20261021-50): PHPUnit **271 tests, 5150 assertions**
OK; PHPStan no errors. With `CLOUDFLARE_PROXY=1` and `CLOUDFLARE_WEB_ANALYTICS=1` on the demo stack: no horizontal overflow on the
privacy page at 430 px, axe checks 20/20.

## Run — 2026-10-21, release 0.7.0-beta.4

0.7.0-beta.3 plus optional Cloudflare Web Analytics (CU-20261021-49): PHPUnit **269 tests, 5130 assertions** OK; PHPStan no errors.
With `CLOUDFLARE_WEB_ANALYTICS=1` on the demo stack: the policy's `script-src` adds only `https://static.cloudflareinsights.com`, the
privacy page and footer disclose it (no horizontal overflow at 375 and 1440 px, light and dark), and the axe checks pass (20/20).

## Run — 2026-10-21, release 0.7.0-beta.3

0.7.0-beta.2 plus the nginx asset fix (CU-20261021-48). The development overlay now mounts the checkout's nginx config, so these
runs exercise it: Playwright **78 passed, 2 skipped** (chromium + webkit-iphone); `ContainerConfigTest` 8/8 (the new numbered-capture
test fails on the 0.7.0-beta.2 config). The other gates are unchanged from 0.7.0-beta.2 below.

## Run — 2026-10-21, release 0.7.0-beta.2

**Note:** these browser runs used nginx images built before the release's nginx change, so they missed the asset regression fixed
in 0.7.0-beta.3.

Gates on `fix/hardening-notes` (0.7.0-beta.1 + the closed hardening notes), dev stacks of that tree:

| Gate | Result |
|---|---|
| PHPUnit (unit + integration, PostgreSQL 17) | **OK — 266 tests, 5116 assertions** |
| Coverage (pcov) | Lines **94.08 %** (2607/2771) ✓ ≥ 85 · Methods 79.95 % (only fully covered methods count) · Branches **n/a** (pcov has no branch metric) |
| PHPStan level 6 · `composer audit --locked` | No errors · no advisories |
| Migrations | `Version20261021000001` down and up again on the test database |
| node:test | **29/29 pass** |
| Python (GIS importers, operator scripts) | **42/42 pass** |
| Playwright E2E (chromium + webkit-iphone) | **78 passed, 2 skipped** (location tests need HTTPS in WebKit); the layout tests at six widths re-run after the legend fix: 34/34 |
| Session smoke test (simulated HTTPS proxy) | **13/13 checks**, cookie `__Host-nhm_session` |
| nginx `$client_net` in real nginx 1.31 | 771 IPv6 addresses (every zero-group shape) → their /64, IPv4 and IPv4-mapped → the IPv4 address |
| Backup and restore drill | Real backups in `postgres:17-alpine`; backup → delete one account, revoke one organizer → `bin/restore.sh` → both stay deleted/revoked |

## Run — 2026-10-21, release 0.7.0-beta.1

Final gates on the release branch (0.6.0-beta.2 + map fixes + public-readiness work), dev stacks of that tree:
PHPUnit 254 tests / 1904 assertions OK; PHPStan level 6 no errors; node:test 29/29; Playwright 76 passed, 2 skipped
(WebKit location tests need HTTPS) on Chromium and WebKit iPhone 15 Pro. The sections below are the public-readiness
pass's detailed run on its branch just before the rebase.

### Earlier run — 2026-10-21, `chore/public-ready` (0.6.0-beta.2 + the zone-label fix + Unreleased)

On the development Mac (Docker Desktop), with two dev stacks: the Ventura Reserve example and the fictional demo. The commands are the ones in AGENTS.md §5; only the ports differ. Details and the public-readiness checks are in [public-readiness-audit.md](public-readiness-audit.md).

| Gate | Result |
|---|---|
| PHPUnit (unit + integration, PostgreSQL 17) | **OK — 252 tests, 1887 assertions** |
| Coverage (pcov) | Lines **94.28 %** (2472/2622) ✓ ≥ 85 · Methods 81.14 % (only fully covered methods count) · Branches **n/a** (pcov has no branch metric) |
| PHPStan level 6 | **No errors** |
| `composer audit --locked` · `npm audit --package-lock-only` (tests/e2e) | No advisories · 0 vulnerabilities |
| node:test | **27/27 pass** |
| Python (GIS importers, operator scripts) | **36/36 pass** |
| Playwright E2E (chromium + webkit-iphone) | **76 passed, 2 skipped** (location tests need HTTPS in WebKit) |
| Session smoke test | **12/12 checks** |

## Earlier run — 0.4.0-beta.2

Recorded 2026-10-19 for 0.4.0-beta.2 (after the security hardening) on the development Mac (Docker Desktop). Commands are the ones in AGENTS.md §5; results are the actual outputs. The E2E stacks were the Ventura Reserve real-plat example (port 8087) and the fictional Maple Hollow demo (port 8088).

| Gate | Command | Result |
|---|---|---|
| PHPUnit (unit + integration on PostgreSQL 17) | `docker compose exec app sh bin/test.sh` | **OK — 177 tests, 1319 assertions** |
| Coverage (pcov) | `php -d pcov.enabled=1 vendor/bin/phpunit --coverage-text` | Lines **93.13 %** (2222/2386) ✓ ≥ 85 · Methods 77.24 % (PHPUnit counts only *fully* covered methods; below the 85 % target) · Branches **n/a** (pcov has no branch metric) |
| Static analysis | `vendor/bin/phpstan analyse` (level 6) | **No errors** |
| Dependency audit | `composer audit --locked` | No advisories |
| Browser library unit tests | `node --test tests/js/*.test.mjs` | **10/10 pass** |
| GIS importer unit tests | `python -m unittest discover -s scripts/tests` | **26/26 pass** (no network) |
| Importer equivalence | generic importers with the first deployment's private config vs. the original scripts' output | All 11 GeoJSON files and the address CSV byte-identical (SHA-256) |
| Real-plat import | `fetch_arcgis_boundaries.py` / `fetch_arcgis_addresses.py --config examples/ventura-reserve/gis-sources.json` | 3 valid plats, no overlaps, 1 contiguous part; 152 address points (private) imported with `app:addresses:import` (57/42/53 per phase) |
| Playwright E2E (Ventura Reserve + demo stacks, new nginx limits) | `./bin/e2e.sh` | **32/32 pass** (incl. 18 axe WCAG 2.1 AA checks in light and dark, dark-appearance and check-chip layout tests) |
| Session smoke test | `python3 scripts/smoke_session.py` | **12/12 checks** (Secure/HttpOnly/SameSite cookie, restart durability, logout revocation, link reuse) |
| Migrations | up → down to zero → up (test DB) | down leaves only the migrations table; up restores everything including `moderation_hold` and `idx_pow_client_created` |
| Production-mode stack | `compose.yaml` only, port 8089 | All services healthy (app, nginx, postgres, backup, maintenance); read-only roots, `cap_drop: ALL`, no-new-privileges, memory/CPU/PID limits; PHP as `www-data`, nginx as uid 101; image without `.env.*` secrets/tests/docs; foreign `Host` → 400; burst → 429; 1.5 MB body → 413; FPM `request_terminate_timeout = 35s`; purge logged hourly; backup `0600` in `0700`, no session rows; test-like `APP_SECRET` / dev DB password → exit 64; forwarded headers honoured from the host gateway, ignored from a container on the same network |
| Backup/restore drill | `bin/backup-now.sh`, delete volume, `bin/restore.sh` | Identical counts (0.4.0-beta.1; restore path unchanged, dumps now exclude session rows) |
| Token-in-logs check | grep app + nginx logs after confirm requests | 0 occurrences (0.4.0-beta.1); emails now masked in every log line (unit-tested) |
| Module structure | module-structure fitness check (external tool; `vendor`, `var`, `node_modules`, fonts excluded) | **87.5 / 100 PASS**; code_root 71.4 (deviation D-20261018-13), testability 13.4 (deviation D-20261018-14), headers 95.2, module size 100, cycles 0 |

Security audit and hardening: [docs/security/hardening-report.md](../security/hardening-report.md).

## What the suites cover (by acceptance item)

- Auth/claims (#3, #6, #7, #9): GET never consumes, POST consumes once, 15-minute expiry, replay 410, CSRF on confirm, neutral responses, session rotation, immediate publication, already-claimed conflict without owner identity.
- Race (#8): 8 forked processes with separate DB connections → exactly one owner and one listing; E2E second claimant gets "already claimed".
- PoW/throttles (#4, #5): missing/malformed/expired/replayed/wrong-purpose/stolen/locked challenges; per-email, per-IP (persistent across kernels), per-address, PoW-issuance throttles with Retry-After; adaptive difficulty.
- Sessions (#21, lifecycle doc): 29:59 works and resets, 30:00 → 401 session_expired, passive probe and background requests do not extend, community-configured 20 minutes respected, logout revokes server session (stolen cookie fails), expired admin action makes no writes, fresh session after expiry.
- Owner/admin (#10–#12): own home only, CSRF/Origin enforced, resident blocked from organizer API/pages, transfer/hide/resolve audited with old/new user ids, organizer role not self-assignable, CSV export.
- Geography (#13, #16, #17, #18): Polygon/MultiPolygon/holes/edges/overlaps, malformed/unclosed/out-of-range/self-intersecting/hole-outside/`[lat,lon]` swap rejected, two disconnected areas, exact export→import→export, versions, approval gate, boundary shrink confirmation, non-claimable and unknown zones, real Orange County plats (Ventura Reserve: three phases, no overlaps, pending approval, eligibility after approval), generic no-zone community.
- Abuse and least privilege (hardening report): failed requests spend no mail budget, organizer exemption, alias folding, IPv6 /64 keys, honeypots, response-time floor (and no floor without proof-of-work), link retirement, review-request validation before budgets and global cap, registry closed while listings are closed, per-resident home limit under a lock (dashboard and email link), moderation that survives release/re-claim, confirmation page showing the listing, roles declared on controllers, organizers from configuration, owner-scoped `ResidentHomes` refusing another resident's home, 12-hour absolute session lifetime, email masking in logs, logo type checks.
- Public privacy (#2): only opted-in, current-season, unmoderated, in-boundary listings; field allow-list; CSP/headers.
- Frontend (#14, #15): filters drive list and pins together and persist after reload, favorites, keyboard selection, route sheet with separate trips, readable list when Leaflet fails, no horizontal overflow and ≥ 40 px targets at 375/430/768/1440, reduced motion.

## Not verified here (needs real-world inputs)

Real SMTP deliverability, the production hostname/tunnel, iOS Safari on a physical phone, VoiceOver, and organizer approval of geography. Mutation testing (Infection) was not run in this pass.
