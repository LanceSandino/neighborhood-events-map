// Shared E2E helpers: Mailpit access, link rewriting for the container network, console guards.
import { expect } from '@playwright/test';

export const DEMO = process.env.E2E_DEMO_URL || 'http://host.docker.internal:8088';
export const VENTURA = process.env.E2E_VENTURA_URL || 'http://host.docker.internal:8087';
// The fictional Christmas lights demo (examples/demo-lights, .env.lights) and its Mailpit.
export const LIGHTS = process.env.E2E_LIGHTS_URL || 'http://host.docker.internal:8089';
export const LIGHTS_MAILPIT = process.env.E2E_LIGHTS_MAILPIT_URL || 'http://host.docker.internal:8027';
// The fictional garage sale demo (examples/demo-sale, .env.sale) and its Mailpit.
export const SALE = process.env.E2E_SALE_URL || 'http://host.docker.internal:8090';
export const SALE_MAILPIT = process.env.E2E_SALE_MAILPIT_URL || 'http://host.docker.internal:8028';
export const MAILPIT = process.env.E2E_MAILPIT_URL || 'http://host.docker.internal:8026';
export const SHOTS = process.env.E2E_SHOTS || '/work/docs/design/screenshots';

export async function latestLink(request, to, { since = 0, base = DEMO } = {}) {
  for (let i = 0; i < 40; i++) {
    const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent('to:' + to)}`);
    const data = await res.json();
    const msg = (data.messages || []).find((m) => Date.parse(m.Created) >= since);
    if (msg) {
      const full = await (await request.get(`${MAILPIT}/api/v1/message/${msg.ID}`)).json();
      const m = full.Text.match(/https?:\/\/[^/\s]+(\/auth\/confirm\?t=[A-Za-z0-9_-]{43})/);
      if (m) return { url: base + m[1], subject: full.Subject, text: full.Text, to: full.To };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('No email for ' + to);
}

export async function mailTo(request, to) {
  const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent('to:' + to)}`);
  return (await res.json()).messages || [];
}

/** The instant when the community's event day shows `hhmm` on its own clock (for page.clock). */
export function atEventTime(event, hhmm) {
  const noon = new Date(`${event.date}T12:00:00Z`);
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: event.timezone, timeZoneName: 'longOffset' })
    .formatToParts(noon).find((p) => p.type === 'timeZoneName').value.replace('GMT', '');
  return new Date(`${event.date}T${hhmm}:00${zone || '+00:00'}`);
}

/** The instant when a local date shows `hhmm` in a time zone (for page.clock), e.g. a night of a lights season. */
export function atLocal(date, hhmm, timezone) {
  return atEventTime({ date, timezone }, hhmm);
}

// The server's "now" follows the browser's pinned moment: every request the page makes to one of the stacks carries it in
// X-Nhm-Test-Now, which the dev-only src/Dev/RequestClock.php honours (APP_TEST_CLOCK=1 in the stack's env file). The
// fictional seasons therefore answer the same on any day the suite runs. bin/e2e.sh refuses to run a stack without the switch.
const STACKS = [DEMO, VENTURA, LIGHTS, SALE].map((u) => new URL(u).origin);
const pinned = new WeakMap(); // page -> { when, realAt }: the pinned instant and the real time it was pinned (the clock keeps running)

/** Installs the browser clock at `when` and makes the server answer as of the same instant. */
export async function installClock(page, when) {
  await page.clock.install({ time: when });
  await pinServer(page, when);
}

/** Moves the browser clock to `when` (it keeps running from there) and the server's "now" with it. */
export async function setNow(page, when) {
  await page.clock.setSystemTime(when);
  await pinServer(page, when);
}

/** The header that makes the server's "now" the page's pinned moment, for `request.get(url, { headers: serverNow(page) })`. */
export function serverNow(page) {
  const p = pinned.get(page);
  return p ? { 'x-nhm-test-now': new Date(p.when + (Date.now() - p.realAt)).toISOString() } : {};
}

async function pinServer(page, when) {
  const first = !pinned.has(page);
  pinned.set(page, { when: new Date(when).getTime(), realAt: Date.now() });
  if (!first) return;
  await page.route((url) => STACKS.includes(url.origin), (route) =>
    route.continue({ headers: { ...route.request().headers(), ...serverNow(page) } }));
}

export function watchConsole(page) {
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(String(e)));
  // Expected API outcomes (409 conflict, 410 used link, 422 validation, 429 throttled) are not page errors.
  // WebKit reports its own <select> drop-down styling as a style-src violation under a strict CSP (the page
  // has no inline styles; the menus render normally), so that one WebKit message is not a page error.
  const webkit = page.context().browser()?.browserType().name() === 'webkit';
  const ignore = (p) => /tile\.openstreetmap\.org/.test(p) || /status of (409|410|422|429)/.test(p)
    || (webkit && /Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline'/.test(p));
  return { assertClean: () => expect(problems.filter((p) => !ignore(p)), problems.join('\n')).toEqual([]) };
}

export const uniqueEmail = (tag) => `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

/** In CI, keep tile requests off the volunteer OSM servers (blank tiles; the UI still renders). */
export async function politeTiles(page) {
  if (process.env.E2E_BLOCK_TILES) {
    await page.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
  }
}
