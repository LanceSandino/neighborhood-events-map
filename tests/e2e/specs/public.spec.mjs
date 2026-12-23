// Public family experience on the fictional demo stack (14 seeded fictional homes, no zones).
import { test, expect } from '@playwright/test';
import { DEMO, VENTURA, SHOTS, watchConsole, atEventTime } from './helpers.mjs';
import { politeTiles } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await politeTiles(page); });

const total = async (request) => (await (await request.get(DEMO + '/api/homes')).json()).homes.length;
const openNow = async (request) => (await (await request.get(DEMO + '/api/homes')).json()).homes.filter((h) => h.status === 'active').length;

test('filters affect list and pins together and persist after reload; favorites persist', async ({ page, request }) => {
  const guard = watchConsole(page);
  const n = await total(request);
  expect(n).toBeGreaterThanOrEqual(14);
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('#listCount')).toHaveText(`${await openNow(request)} showing`);
  await expect(page.locator('.leaflet-marker-icon')).toHaveCount(n);
  await page.getByRole('button', { name: 'Sensory-friendly', exact: true }).click();
  const shown = Number((await page.locator('#listCount').textContent()).split(' ')[0]);
  expect(shown).toBeLessThan(n);
  expect(shown).toBeGreaterThan(0);
  await expect(page.locator('.home-card')).toHaveCount(shown);
  expect(await page.locator('.leaflet-marker-icon .pin:not(.dim)').count()).toBeGreaterThanOrEqual(shown);
  await page.locator('.home-card .save').first().click();
  await expect(page.locator('#savedCount')).toHaveText('1');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sensory-friendly', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#listCount')).toHaveText(`${shown} showing`);
  await expect(page.locator('#savedCount')).toHaveText('1');
  const stored = await page.evaluate(() => Object.keys(localStorage));
  // Kept per community and event (D-20261031-14); 0.10 kept it per season year.
  const eventId = (await (await request.get(DEMO + '/api/event')).json()).event.id;
  expect(stored).toContain(`nhm:maple-hollow-demo:${eventId}`);
  expect(stored).not.toContain('nhm:maple-hollow-demo:2026');
  await page.locator('#btnReset').click({ force: true }).catch(() => {});
  guard.assertClean();
});

test('saved homes kept per season year (0.10) move into the event once', async ({ page, request }) => {
  const event = (await (await request.get(DEMO + '/api/event')).json()).event;
  const homes = (await (await request.get(DEMO + '/api/homes')).json()).homes;
  const year = event.date.slice(0, 4);
  await page.goto(DEMO + '/');
  await page.evaluate(([y, id]) => { localStorage.clear(); localStorage.setItem(`nhm:maple-hollow-demo:${y}`, JSON.stringify({ saved: [id] })); }, [year, homes[0].id]);
  await page.reload();
  await expect(page.locator('#savedCount')).toHaveText('1');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys).toContain(`nhm:maple-hollow-demo:${event.id}`);
  expect(keys).not.toContain(`nhm:maple-hollow-demo:${year}`);
  await page.reload();
  await expect(page.locator('#savedCount')).toHaveText('1');
});

test('selecting a card opens the map preview; keyboard works; My route lists saved stops on the same page', async ({ page }) => {
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const card = page.locator('.home-card').nth(2);
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#mapSelected')).toHaveClass(/open/);
  await expect(page.locator('#mapSelected b')).toHaveText(await card.locator('.card-line b').textContent());
  await expect(page.locator('#route')).toHaveClass(/empty/);
  for (const i of [0, 3, 5]) await page.locator('.home-card .save').nth(i).click();
  await expect(page.locator('#route')).toBeVisible();
  await expect(page.locator('#routeItems .route-item')).toHaveCount(3);
  await expect(page.locator('#routeNotice')).toContainText('not walking directions');
  await expect(page.locator('.leaflet-marker-icon .pin-number')).toHaveCount(3);
  await expect(page.locator('#savedCount')).toHaveText('3');
});

test('nginx refuses percent-escaped paths before the app; escaped query strings still work', async ({ request }) => {
  expect((await request.get(DEMO + '/api/community')).status()).toBe(200);
  for (const p of ['/%61pi/community', '/%6De', '/_internal_%6Cogout', '/api/homes/%31']) {
    expect((await request.get(DEMO + p, { maxRedirects: 0 })).status(), p).toBe(400);
  }
  expect((await request.get(DEMO + '/api/addresses/lookup?q=Maple%20Hollow')).status()).not.toBe(400);
});

test('map failure still leaves a readable list', async ({ page, request }) => {
  const n = await total(request);
  await page.route('**/vendor/leaflet/leaflet.js', (r) => r.abort());
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('#mapFallback')).toBeVisible();
  await expect(page.locator('.home-card')).toHaveCount(await openNow(request));
  expect(n).toBeGreaterThan(await openNow(request));
});

for (const [w, h] of [[375, 812], [430, 932], [956, 440], [768, 1024], [1180, 820], [1440, 1000]]) {
  test(`no horizontal overflow and 44px targets at ${w}px (+ screenshots)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const [name, base] of [['demo', DEMO], ['ventura', VENTURA]]) {
      await page.goto(base + '/');
      await page.waitForTimeout(1500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${name} ${w}px`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('.controls button, .controls select, .mobile-bottom a, .bottom-actions a, .bottom-actions button, .map-tools button')]
        .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40).map((e) => e.id || e.textContent.trim()));
      expect(small, `${name} ${w}px small targets`).toEqual([]);
      // The OpenStreetMap credit must stay readable: the legend never covers it.
      const covered = await page.evaluate(() => {
        const l = document.querySelector('.map-legend')?.getBoundingClientRect();
        const a = document.querySelector('.leaflet-control-attribution')?.getBoundingClientRect();
        return Boolean(l && a && l.left < a.right && a.left < l.right && l.top < a.bottom && a.top < l.bottom);
      });
      expect(covered, `${name} ${w}px: the map legend covers the OpenStreetMap credit`).toBe(false);
      await page.screenshot({ path: `${SHOTS}/${name}-${w}.png`, fullPage: w <= 430 });
    }
  });
}

test('reduced motion and mobile register sheet screenshot', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(DEMO + '/#list-my-house');
  await expect(page.locator('#registerModal')).toBeVisible();
  const scroll = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
  expect(scroll).toBe('auto');
  await page.screenshot({ path: `${SHOTS}/demo-register-390.png` });
});

test('dark appearance follows the system setting on public pages (+ screenshots)', async ({ browser }) => {
  for (const [w, h] of [[375, 812], [1440, 1000]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark' });
    const page = await ctx.newPage();
    await politeTiles(page);
    await page.goto(DEMO + '/');
    await page.waitForTimeout(800);
    const look = await page.evaluate(() => {
      const lum = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const bg = getComputedStyle(document.body).backgroundColor;
      return { scheme: getComputedStyle(document.documentElement).colorScheme, body: lum(bg), card: lum(getComputedStyle(document.querySelector('.home-card')).backgroundColor),
        text: lum(getComputedStyle(document.querySelector('.home-card b')).color), tool: lum(getComputedStyle(document.querySelector('.map-tools button')).backgroundColor),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(look.scheme).toBe('dark');
    expect(look.body).toBeLessThan(40);
    expect(look.card).toBeLessThan(60);
    expect(look.tool).toBeLessThan(60);
    expect(look.text).toBeGreaterThan(200);
    expect(look.overflow).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${SHOTS}/demo-dark-${w}.png`, fullPage: w <= 430 });
    await ctx.close();
  }
});

test('phone screenshots at 390 px, light and dark, during the event (viewport, for the README)', async ({ browser, request }) => {
  const { event } = await (await request.get(DEMO + '/api/event')).json();
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await politeTiles(page);
    await page.clock.install({ time: atEventTime(event, '18:00') });
    await page.goto(DEMO + '/');
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${SHOTS}/demo-${scheme === 'dark' ? 'dark-' : ''}390.png` });
    await ctx.close();
  }
});

test('form check chips are compact and aligned (register step 2)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(DEMO + '/#list-my-house');
  await page.getByRole('button', { name: /Can’t find your address/ }).click();
  await page.locator('#seHouse').fill('4321');
  await page.locator('#seStreet').selectOption({ index: 1 });
  await page.waitForTimeout(400);
  const box = await page.locator('#pinMap .leaflet-overlay-pane path').first().boundingBox();
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.6);
  await page.getByRole('button', { name: 'Next: your stop' }).click();
  const chips = await page.locator('#registerForm .check-chip').evaluateAll((els) => els.filter((e) => e.offsetParent).map((e) => {
    const r = e.getBoundingClientRect(); const i = e.querySelector('input').getBoundingClientRect();
    return { h: Math.round(r.height), iw: Math.round(i.width), ih: Math.round(i.height), centred: Math.abs((i.top + i.height / 2) - (r.top + r.height / 2)) < 2 };
  }));
  expect(chips.length).toBeGreaterThan(4);
  for (const c of chips) {
    expect(c.h).toBeLessThanOrEqual(44);
    expect([c.iw, c.ih]).toEqual([16, 16]);
    expect(c.centred).toBe(true);
  }
  expect(new Set(chips.map((c) => c.h)).size).toBe(1);
});

test('homes not handing out stay off the list and routes; filters show their count; share and show-on-map work', async ({ page, request }) => {
  const all = (await (await request.get(DEMO + '/api/homes')).json()).homes;
  const closed = all.filter((h) => h.status !== 'active');
  expect(closed.length).toBeGreaterThan(0);
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const listed = await page.locator('.home-card .card-line b').allTextContents();
  for (const h of closed) expect(listed).not.toContain(h.address);
  await page.locator('#btnShowClosed').click();
  await expect(page.locator('.home-card')).toHaveCount(all.length);
  await page.locator('#btnShowClosed').click();
  // A route built from every visible home leaves the closed ones out and says so.
  await page.getByRole('button', { name: /^Plan with all \d+ matching homes$/ }).click();
  await expect(page.locator('#routeItems .route-item')).toHaveCount(all.length - closed.length);
  await expect(page.locator('.route-status')).toContainText(`${closed.length} not handing out now`);
  await expect(page.locator('#btnCopyRoute')).toHaveCount(0);
  await page.locator('#btnShareRoute').click();
  await expect(page.locator('.toast')).toContainText(/Link copied|Copy this link/);
  await page.locator('#btnRouteMap').click();
  await expect(page.locator('.leaflet-marker-icon .pin-number').first()).toBeInViewport();
  // Active filters are counted on the Filters button.
  await expect(page.locator('#filterCount')).toBeHidden();
  await page.getByRole('button', { name: 'Sensory-friendly', exact: true }).click();
  await page.locator('#btnFilters').click();
  await page.locator('[data-filter="noScares"]').click();
  await expect(page.locator('#filterCount')).toHaveText('2');
  await page.locator('#btnReset').click();
  await expect(page.locator('#filterCount')).toBeHidden();
});

test('a shared link opens the same stops and filters', async ({ page, browser }) => {
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  for (const i of [0, 2]) await page.locator('.home-card .save').nth(i).click();
  await page.getByRole('button', { name: 'Sensory-friendly', exact: true }).click();
  const stops = await page.locator('#routeItems .route-item b').allTextContents();
  const link = await page.locator('#btnShareRoute').getAttribute('data-url');
  expect(link).toContain('stops=');
  expect(link).toContain('f=');
  expect(link).toMatch(/[?&]e=\d+/); // the event the stops belong to
  // Someone else (fresh browser, nothing saved) opens the link.
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  await politeTiles(other);
  await other.goto(link.replace(/^https?:\/\/[^/]+/, DEMO));
  await expect(other.locator('#route')).toBeInViewport();
  await expect(other.locator('#routeSub')).toContainText('shared with you');
  expect(await other.locator('#routeItems .route-item b').allTextContents()).toEqual(stops);
  await expect(other.getByRole('button', { name: 'Sensory-friendly', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // They keep it as one of their own routes; the link is no longer needed.
  await other.locator('#btnSaveRoute').click();
  await other.locator('#routeName').fill('From a friend');
  await other.locator('#routeNameForm').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(other.locator('#routePick option:checked')).toHaveText('From a friend');
  expect(other.url()).not.toContain('stops=');
  expect(await other.locator('#routeItems .route-item b').allTextContents()).toEqual(stops);
  await ctx.close();
});

test('route: reorder stops, keep the order, share it; start from my location', async ({ browser }) => {
  test.skip(browser.browserType().name() === 'webkit', 'location needs HTTPS; only Chromium can treat the plain-HTTP test host as secure');
  const ctx = await browser.newContext({ permissions: ['geolocation'] });
  const page = await ctx.newPage();
  await politeTiles(page);
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const openHomes = (await (await page.request.get(DEMO + '/api/homes')).json()).homes.filter((h) => h.status === 'active');
  for (const h of openHomes.slice(0, 3)) await page.locator(`.home-card .save[data-save="${h.id}"]`).click();
  const names = () => page.locator('#routeItems .route-item b').allTextContents();
  const before = await names();
  expect(before).toHaveLength(3);
  await page.getByRole('button', { name: `Move ${before[0]} later` }).click();
  expect(await names()).toEqual([before[1], before[0], before[2]]);
  await expect(page.getByRole('button', { name: `Move ${before[0]} later` })).toBeFocused();
  await expect(page.locator('#btnShareRoute')).toHaveAttribute('data-url', /[?&]o=1/);
  await page.reload();
  expect(await names(), 'own order survives a reload').toEqual([before[1], before[0], before[2]]);
  await page.getByRole('button', { name: 'Use the suggested order' }).click();
  expect(await names()).toEqual(before);
  // Start from the visitor's location (next to the third stop): that stop comes first; nothing is put in the link.
  const target = openHomes.find((h) => h.address === before[2]);
  await ctx.setGeolocation({ latitude: target.lat, longitude: target.lon });
  await page.locator('#routeStart').selectOption('here');
  await expect(page.locator('#routeItems .route-item b').first()).toHaveText(before[2]);
  await expect(page.locator('#btnShareRoute')).not.toHaveAttribute('data-url', /start=|lat|lon/);
  await ctx.close();
});

test('"What\'s new" opens release notes with a source link; My house → List my house replaces the sheet', async ({ page }) => {
  await page.goto(DEMO + '/');
  await page.locator('.site-footer [data-whats-new]').click();
  const dialog = page.getByRole('dialog', { name: 'What’s new' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('summary').first()).toContainText('this version');
  await expect(dialog.getByRole('link', { name: 'Source code on GitHub' })).toHaveAttribute('href', /^https:\/\//);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.mobile-bottom [data-action="house"]').click();
  await page.locator('#houseModal [data-action="register"]').click();
  await expect(page.locator('#houseModal')).toBeHidden();
  await expect(page.locator('#registerModal')).toBeVisible();
  await page.locator('#registerModal .close-modal').click();
  await expect(page.locator('#registerModal')).toBeHidden();
});

test('sheets are native modal dialogs: inert page, Escape and backdrop close them, focus returns, a dialog opened from another is on top', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEMO + '/');
  const opener = page.locator('[data-action="house"]:visible').first();
  const house = page.locator('#houseModal');
  const open = async () => { await opener.focus(); await page.keyboard.press('Enter'); await expect(page.locator('#houseModal:modal')).toBeVisible(); };
  await open();
  await expect(house.locator('a.secondary'), 'the first control that is not Close gets the focus').toBeFocused();
  // The page behind is inert: the backdrop covers it, its controls cannot take the focus, and <body> is not locked.
  expect(await page.evaluate(() => document.elementFromPoint(10, 10)?.id)).toBe('houseModal');
  await page.locator('.top-add').evaluate((b) => b.focus());
  await expect(page.locator('.top-add')).not.toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  // A dialog opened from another one is drawn above it, and Escape closes only the top one.
  await page.evaluate(() => { location.hash = '#info'; });
  await expect(page.locator('#infoModal:modal')).toBeVisible();
  const info = await page.locator('#infoModal').boundingBox();
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('dialog')?.id, [info.x + info.width / 2, info.y + 12])).toBe('infoModal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#infoModal')).toBeHidden();
  await expect(page.locator('#houseModal:modal')).toBeVisible();
  // Escape closes the sheet and the focus goes back to what opened it.
  await page.keyboard.press('Escape');
  await expect(house).toBeHidden();
  await expect(opener).toBeFocused();
  // A click in the dialog's own padding keeps it open; a click on the backdrop closes it (closedby="any", or
  // lib/light-dismiss.js in browsers without it).
  await page.evaluate(() => { history.replaceState(null, '', '/'); });
  await open();
  const box = await house.boundingBox();
  await page.mouse.click(box.x + 6, box.y + box.height - 6);
  await expect(house).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(house).toBeHidden();
  await expect(opener).toBeFocused();
  // Close buttons ([data-close]) still close it.
  await open();
  await house.locator('.close-modal').click();
  await expect(house).toBeHidden();
});

test('where <dialog closedby> is not supported, a backdrop click still closes a sheet (lib/light-dismiss.js)', async ({ page }) => {
  // Simulate such a browser: no closedBy property, and no closedby attribute for the browser to act on by itself.
  await page.addInitScript(() => {
    delete HTMLDialogElement.prototype.closedBy;
    new MutationObserver(() => document.querySelectorAll('dialog[closedby]').forEach((d) => d.removeAttribute('closedby')))
      .observe(document, { childList: true, subtree: true });
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEMO + '/#my-house');
  const house = page.locator('#houseModal:modal');
  await expect(house).toBeVisible();
  expect(await house.evaluate((d) => [d.hasAttribute('closedby'), d.dataset.lightDismiss])).toEqual([false, '1']);
  const box = await house.boundingBox();
  await page.mouse.click(box.x + 6, box.y + box.height - 6);
  await expect(house).toBeVisible();
  // A drag that starts inside (selecting text) and ends on the backdrop does not close it.
  await page.mouse.move(box.x + 40, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(10, 10);
  await page.mouse.up();
  await expect(house).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(page.locator('#houseModal')).toBeHidden();
});

test('on a phone the sheet is a bottom sheet: full width, flush with the bottom, rounded top corners', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(DEMO + '/#list-my-house');
  const sheet = page.locator('#registerModal:modal');
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(Math.round(box.x)).toBe(0);
  expect(Math.round(box.width)).toBe(390);
  expect(Math.round(box.y + box.height)).toBe(844);
  expect(box.height).toBeLessThanOrEqual(844 * 0.92 + 1);
  const radius = await sheet.evaluate((d) => { const s = getComputedStyle(d); return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomLeftRadius, s.borderBottomRightRadius]; });
  expect(radius).toEqual(['22px', '22px', '0px', '0px']);
  expect(await sheet.evaluate((d) => getComputedStyle(d, '::backdrop').overscrollBehaviorY)).toBe('contain');
});

test('Appearance panel: Light over a dark system (kept after reload), Auto again, accessibility options', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await politeTiles(page);
  await page.goto(DEMO + '/privacy');
  const lum = () => page.evaluate(() => { const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; });
  expect(await lum()).toBeLessThan(40);
  await page.getByRole('button', { name: 'Appearance and accessibility' }).click();
  const panel = page.getByRole('dialog', { name: 'Appearance' });
  await panel.getByRole('button', { name: 'Light', exact: true }).click();
  expect(await lum()).toBeGreaterThan(200);
  await panel.getByLabel(/Larger text/).check();
  await panel.getByLabel(/Reduce motion/).check();
  await panel.getByRole('button', { name: 'Done' }).click();
  await page.reload();
  expect(await lum(), 'applied before paint on the next page').toBeGreaterThan(200);
  expect(await page.evaluate(() => [document.documentElement.dataset.text, document.documentElement.dataset.motion, getComputedStyle(document.documentElement).scrollBehavior])).toEqual(['large', 'reduce', 'auto']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'larger text never scrolls sideways').toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Appearance and accessibility' }).click();
  await expect(panel.getByRole('button', { name: 'Light', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Reset' }).click();
  expect(await lum()).toBeLessThan(40);
  expect(await page.evaluate(() => localStorage.getItem('nhm:appearance'))).toBeNull();
  await ctx.close();
});

test('route: skip stops, bring them back, add nearby suggestions, switch between saved and all matching', async ({ page }) => {
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const openHomes = (await (await page.request.get(DEMO + '/api/homes')).json()).homes.filter((h) => h.status === 'active');
  // No favourites: every matching home (on request); skip one.
  await page.getByRole('button', { name: /^Plan with all \d+ matching homes$/ }).click();
  const items = page.locator('#routeItems .route-item');
  await expect(items).toHaveCount(openHomes.length);
  const first = (await items.first().locator('b').textContent()).trim();
  await page.getByRole('button', { name: `Skip ${first}` }).click();
  await expect(items).toHaveCount(openHomes.length - 1);
  // The skipped home is not among the shared stops (links also name the event since 0.11: e=<id>).
  await expect(page.locator('#btnShareRoute')).not.toHaveAttribute('data-url', new RegExp(`[?&]stops=(?:[\\d.]*\\.)?${openHomes.find((h) => h.address === first).id}(?:\\.|&|$)`));
  await page.getByRole('button', { name: 'Bring back' }).click();
  await expect(items).toHaveCount(openHomes.length);
  // One favourite: suggestions nearby can be added; "All matching" shows everything again.
  await page.getByRole('button', { name: /^Saved \(/ }).click();
  await page.locator(`.home-card .save[data-save="${openHomes[0].id}"]`).click();
  await expect(items).toHaveCount(1);
  const add = page.locator('[data-add-stop]').first();
  await expect(add).toBeVisible();
  await add.click();
  await expect(items).toHaveCount(2);
  await page.getByRole('button', { name: /^All matching/ }).click();
  await expect(items).toHaveCount(openHomes.length);
  await page.getByRole('button', { name: /^Saved \(/ }).click();
  await expect(items).toHaveCount(2);
});

test('phone in landscape: no side rail, bottom bar shown, list and map side by side', async ({ page }) => {
  await page.setViewportSize({ width: 956, height: 440 });
  await page.goto(DEMO + '/');
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.locator('.mobile-bottom')).toBeVisible();
  const [list, map] = await Promise.all([page.locator('.list-pane').boundingBox(), page.locator('#mapPane').boundingBox()]);
  expect(Math.abs(list.y - map.y)).toBeLessThan(2);
  expect(map.height).toBeLessThanOrEqual(440);
});

test('compact list: one row per home with icons, remembered after reload; long notes are clamped on cards', async ({ page }) => {
  // On the event day every card also carries its status chip ("Starts 6 PM", "Handing out", "Done for tonight"),
  // the widest compact row, so the clock is pinned to that day: before, during and after the hours.
  const { event } = await (await page.request.get(DEMO + '/api/event')).json();
  await page.clock.setFixedTime(atEventTime(event, '12:00'));
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const note = page.locator('#homeCards .card-note').first();
  await expect(note).toBeVisible();
  // Newer WebKit reads the clamp back from the standard line-clamp ("2 ellipsis") and leaves the prefixed property empty.
  expect(await note.evaluate((n) => getComputedStyle(n).webkitLineClamp || getComputedStyle(n).lineClamp)).toMatch(/^2( |$)/);
  // Cards show the note itself; the 📝 marker is only for the compact list (CHANGELOG 0.7: "shown as 📝 in the compact list").
  await expect(page.locator('#homeCards .note-icon').first()).toBeHidden();
  await page.getByRole('button', { name: 'Compact list' }).click();
  await expect(page.locator('#homeCards')).toHaveClass(/compact/);
  await expect(page.locator('#homeCards .card-note').first()).toBeHidden();
  await expect(page.locator('#homeCards .note-icon').first()).toBeVisible();
  // One line of facts is about 58 px high; a second line makes it about 80.
  const tallest = () => page.locator('#homeCards .home-card').evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().height)));
  await expect(page.locator('#homeCards .card-status').first()).toHaveText(/^Starts /);
  expect(await tallest()).toBeLessThan(70);
  for (const [time, status] of [['18:00', 'Handing out'], ['23:00', 'Done for tonight']]) {
    await page.clock.setFixedTime(atEventTime(event, time));
    await page.reload();
    await expect(page.getByRole('button', { name: 'Compact list' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#homeCards .card-status', { hasText: status }).first()).toBeVisible();
    expect(await tallest(), `at ${time}`).toBeLessThan(70);
  }
  // The hours a status chip replaces are still read out.
  await expect(page.locator('#homeCards .home-card').first()).toContainText(/\d PM–\d/);
  await page.getByRole('button', { name: 'Cards' }).click();
  await expect(page.locator('#homeCards')).not.toHaveClass(/compact/);
});

test('a remembered "My current location" start is used straight away on the next visit', async ({ browser }) => {
  test.skip(browser.browserType().name() === 'webkit', 'location needs HTTPS; only Chromium can treat the plain-HTTP test host as secure');
  const ctx = await browser.newContext({ permissions: ['geolocation'] });
  const page = await ctx.newPage();
  await politeTiles(page);
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const openHomes = (await (await page.request.get(DEMO + '/api/homes')).json()).homes.filter((h) => h.status === 'active');
  const target = openHomes[openHomes.length - 1];
  await ctx.setGeolocation({ latitude: target.lat, longitude: target.lon });
  await page.getByRole('button', { name: /^Plan with all \d+ matching homes$/ }).click();
  await page.locator('#routeStart').selectOption('here');
  await expect(page.locator('#routeItems .route-item b').first()).toHaveText(target.address);
  // Next visit: the choice is remembered, the position is asked for again and used without re-choosing.
  await page.reload();
  await expect(page.locator('#routeStart')).toHaveValue('here');
  await expect(page.locator('#routeItems .route-item b').first()).toHaveText(target.address);
  await ctx.close();
});

test('each filter shows how many homes it would list', async ({ page, request }) => {
  const open = (await (await request.get(DEMO + '/api/homes')).json()).homes.filter((h) => h.status === 'active');
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const candy = page.getByRole('button', { name: 'Candy', exact: true });
  await expect(candy.locator('.fcount')).toHaveText(String(open.filter((h) => h.candy).length));
  const bigScares = open.filter((h) => h.jump_scares || h.scare_level === 'intense').length;
  await expect(page.locator('[data-filter="noScares"] .fcount')).toHaveText(String(open.length - bigScares));
  await page.getByRole('button', { name: 'Sensory-friendly', exact: true }).click();
  await expect(page.locator('#listCount')).toHaveText(`${await page.locator('[data-filter="lowSensory"] .fcount').textContent()} showing`);
});

test('saved routes keep their own homes and filters; switch between them, survive a reload, delete one', async ({ page }) => {
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const openHomes = (await (await page.request.get(DEMO + '/api/homes')).json()).homes.filter((h) => h.status === 'active');
  const save = (h) => page.locator(`.home-card .save[data-save="${h.id}"]`).click();
  const names = () => page.locator('#routeItems .route-item b').allTextContents();
  const saveAs = async (name) => {
    await page.locator('#btnSaveRoute').click();
    await page.locator('#routeName').fill(name);
    await page.locator('#routeNameForm').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('#routePick option:checked')).toHaveText(name);
  };
  await save(openHomes[0]); await save(openHomes[1]);
  await page.getByRole('button', { name: 'Sensory-friendly', exact: true }).click();
  await saveAs('Little kids');
  const little = await names();
  expect(little).toHaveLength(2);
  // A second route from the unsaved one: other homes, other filters.
  await page.locator('#routePick').selectOption({ label: 'My unsaved route' });
  await page.getByRole('button', { name: 'Sensory-friendly', exact: true }).click();
  await save(openHomes[0]); await save(openHomes[1]); await save(openHomes[2]);
  await saveAs('Big kids');
  expect(await names()).toEqual([openHomes[2].address]);
  await expect(page.getByRole('button', { name: 'Sensory-friendly', exact: true })).toHaveAttribute('aria-pressed', 'false');
  // Switching brings back that route's homes and filters, also after a reload.
  await page.locator('#routePick').selectOption({ label: 'Little kids' });
  expect(await names()).toEqual(little);
  await expect(page.getByRole('button', { name: 'Sensory-friendly', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#routePick option:checked')).toHaveText('Little kids');
  expect(await names()).toEqual(little);
  page.once('dialog', (d) => d.accept());
  await page.locator('#btnDeleteRoute').click();
  await expect(page.locator('#routePick option')).toHaveText(['My unsaved route', 'Big kids']);
});

test('bottom tabs are Map, Rules and My house; Rules opens the guide; the map stays on the neighborhood', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(DEMO + '/');
  await expect(page.locator('.mobile-bottom a')).toHaveText(['Map', 'Rules', 'My house']);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.sidebar .nav a'), 'the desktop sidebar offers the same three places').toHaveText([/Map$/, /Rules$/, /My house$/]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.mobile-bottom [data-action="info"]').click();
  await expect(page.locator('#infoModal')).toBeVisible();
  await expect(page.locator('#infoModal .eyebrow')).toContainText('Rules');
  await page.keyboard.press('Escape');
  // Outside the boundary is dimmed, and zooming far out keeps the neighborhood large on screen (zoom buttons are desktop-only).
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await expect(page.locator('path.outside-mask')).toHaveCount(1);
  for (let i = 0; i < 8; i++) await page.locator('#btnZoomOut').click();
  await page.waitForTimeout(800);
  const [area, map] = await Promise.all([page.locator('path[stroke="#f07936"]').first().boundingBox(), page.locator('#map').boundingBox()]);
  expect(area.width, 'the neighborhood still fills a good part of the map').toBeGreaterThan(map.width * 0.25);
});

test('filters are icons with counts on every screen (names for screen readers); Filters expands the rest', async ({ page }) => {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(DEMO + '/');
    await expect(page.locator('.metrics')).toHaveCount(0);
    const quick = page.locator('.quick-filters [data-filter]');
    expect(await quick.count()).toBeGreaterThanOrEqual(3);
    for (const name of ['Candy', 'Sensory-friendly', 'Saved only']) {
      const b = page.getByRole('button', { name, exact: true });
      await expect(b).toBeVisible();
      expect(await b.locator('.sr-only').evaluate((e) => e.getBoundingClientRect().width), `${name}: the word is for screen readers only`).toBeLessThanOrEqual(1);
      await expect(b.locator('.fcount')).toHaveText(/^\d+$/);
      expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByRole('button', { name: 'No big scares' })).toBeHidden();
    await page.locator('#btnFilters').click();
    await expect(page.getByRole('button', { name: 'No big scares' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

/** Where the neighborhood's outline sits on the map: it tells the zoom and the place. (The tiles do not: Leaflet may keep old levels underneath.) */
async function outlineOnMap(page) {
  const [a, m] = await Promise.all([page.locator('path[stroke="#f07936"]').first().boundingBox(), page.locator('#map').boundingBox()]);
  return { x: a.x - m.x, y: a.y - m.y, width: a.width, height: a.height };
}
/** The outline once the map has stopped moving. */
async function settledOutline(page) {
  let last = await outlineOnMap(page);
  await expect.poll(async () => { const now = await outlineOnMap(page); const same = JSON.stringify(now) === JSON.stringify(last); last = now; return same; }, { intervals: [350] }).toBe(true);
  return last;
}
function expectSameView(now, before, why) {
  for (const k of ['x', 'y', 'width', 'height']) expect(Math.abs(now[k] - before[k]), `${why}: ${k} is ${now[k]}, was ${before[k]}`).toBeLessThanOrEqual(2);
}

test('changing filters zooms the map to the matching homes, and Reset shows the whole neighborhood again', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('path.outside-mask')).toHaveCount(1);
  await page.waitForTimeout(800);
  const before = await settledOutline(page);
  const one = (await (await request.get(DEMO + '/api/homes')).json()).homes.find((h) => h.status === 'active');
  await page.locator('#search').fill(one.address);
  await expect(page.locator('#listCount')).toHaveText('1 showing');
  await expect.poll(async () => (await outlineOnMap(page)).width, { timeout: 8000 }).toBeGreaterThan(before.width * 1.1);
  await page.locator('#btnFilters').click(); // Reset sits in the expanded Filters panel
  await page.locator('#btnReset').click();
  await expect.poll(async () => (await outlineOnMap(page)).width, { timeout: 8000 }).toBeLessThanOrEqual(before.width + 2);
  expectSameView(await settledOutline(page), before, 'after Reset');
});

test('Reset and the whole-neighborhood button work while the map is still zooming', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEMO + '/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('path.outside-mask')).toHaveCount(1);
  await page.waitForTimeout(800);
  const homes = (await (await request.get(DEMO + '/api/homes')).json()).homes.filter((h) => h.status === 'active');
  const overview = await settledOutline(page);
  /** Searches for one home and clicks `selector` in the moment the map starts to zoom to it. */
  const interrupt = async (address, selector) => {
    await page.evaluate((sel) => {
      const pane = document.querySelector('.leaflet-map-pane');
      window.interrupted = new Promise((resolve) => {
        new MutationObserver((_, o) => {
          if (!pane.classList.contains('leaflet-zoom-anim')) return;
          o.disconnect();
          document.querySelector(sel).click();
          resolve(true);
        }).observe(pane, { attributes: true, attributeFilter: ['class'] });
      });
    }, selector);
    await page.locator('#search').fill(address);
    expect(await page.evaluate(() => window.interrupted), 'the map zooms to the home').toBe(true);
  };

  await interrupt(homes[0].address, '#btnReset');
  await expect(page.locator('#search')).toHaveValue('');
  expectSameView(await settledOutline(page), overview, 'Reset during the zoom');
  await interrupt(homes[0].address, '#btnFit');
  expectSameView(await settledOutline(page), overview, 'the whole-neighborhood button during the zoom');
});
