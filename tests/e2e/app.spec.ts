import { expect, test, type Page } from '@playwright/test';

/** Sammelt Laufzeitfehler; jeder Test endet mit der Prüfung, dass keine auftraten. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

async function createProfile(page: Page, name = 'Mia') {
  await page.goto('./');
  // ohne Profil leitet die App auf #/profil um – erst danach ausfüllen
  await page.waitForURL(/#\/profil/);
  const field = page.getByLabel('Name', { exact: true });
  await expect(field).toBeVisible();
  await field.fill(name);
  await field.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
}

test('Profil anlegen, Karte und Hauptbereiche ohne Fehler', async ({ page }) => {
  const errors = watchErrors(page);
  await createProfile(page);
  for (const [route, text] of [
    ['', 'Tasten-Berg'], ['insel/saiten', 'Geige'], ['spielen/klavier', 'Klavier'], ['wissen', 'Logbuch'],
    ['schule', 'Musikschule'], ['theorie', 'Theorie'], ['lieder', 'Alle meine Entchen'], ['studio', 'Neues Lied'],
    ['orchester', 'Orchester'], ['duett', 'Duett'], ['geschichten', 'Ein Tag im Wald'], ['pass', 'Instrumentenpass'],
  ] as const) {
    await page.goto(`./#/${route}`);
    await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('alle 12 Instrumente öffnen und spielen', async ({ page }) => {
  const errors = watchErrors(page);
  await createProfile(page);
  const ids = ['klavier', 'synthesizer', 'gitarre', 'geige', 'harfe', 'ebass', 'ukulele', 'trompete', 'floete', 'saxophon', 'schlagzeug', 'xylophon'];
  for (const id of ids) {
    await page.goto(`./#/spielen/${id}`);
    const surface = page.locator('.play-surface').first();
    await expect(surface).toBeVisible({ timeout: 20_000 });
    const box = (await surface.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.6);
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
  }
  await page.goto('./#/pass');
  await expect(page.locator('.stamp.has').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('Studio: Projekt anlegen, Note setzen, rückgängig, gespeichert nach Neuladen', async ({ page }) => {
  const errors = watchErrors(page);
  await createProfile(page);
  await page.goto('./#/studio');
  await page.getByText('Neues Lied').click();
  await expect(page.getByLabel('Name des Lieds')).toBeVisible();
  const cell = page.locator('.seq .cell').first();
  await cell.click();
  await expect(page.locator('.cell.on, .cell.start').first()).toBeVisible();
  await page.getByLabel('Rückgängig').click();
  await expect(page.locator('.cell.on, .cell.start')).toHaveCount(0);
  await page.getByLabel('Wiederholen').click();
  await expect(page.locator('.cell.on, .cell.start').first()).toBeVisible();
  await page.getByLabel('Name des Lieds').fill('Testlied');
  await page.waitForTimeout(1200); // Autosave
  await page.reload();
  await page.goto('./#/studio');
  await expect(page.getByText('Testlied')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Elternbereich ist geschützt und zeigt Offline-Status', async ({ page }) => {
  const errors = watchErrors(page);
  await createProfile(page);
  await page.goto('./#/eltern');
  const q = await page.locator('.gatebox p').innerText();
  const [, a, b] = /(\d+)\s*×\s*(\d+)/.exec(q)!;
  await page.getByLabel('Antwort').fill('1');
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await expect(page.getByText('Das stimmt leider nicht.')).toBeVisible();
  await page.getByLabel('Antwort').fill(String(Number(a) * Number(b)));
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await page.getByRole('tab', { name: 'Offline' }).click();
  await expect(page.locator('.readybox')).toBeVisible();
  await page.getByRole('tab', { name: 'Info' }).click();
  await expect(page.getByText('Datenschutz', { exact: false }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('App-Grundgerüst lädt nach dem ersten Besuch auch offline', async ({ page, context }) => {
  await createProfile(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await context.setOffline(false);
});

test('Klangpakete für offline laden und danach ohne Netz spielen', async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await createProfile(page);
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => true));
  await page.goto('./#/eltern');
  const q = await page.locator('.gatebox p').innerText();
  const [, a, b] = /(\d+)\s*×\s*(\d+)/.exec(q)!;
  await page.getByLabel('Antwort').fill(String(Number(a) * Number(b)));
  await page.getByRole('button', { name: 'Öffnen' }).click();
  await page.getByRole('tab', { name: 'Offline' }).click();
  await page.getByRole('button', { name: /Alles für offline laden/ }).click();
  await expect(page.locator('.packs .okc')).toHaveCount(12, { timeout: 90_000 });
  await context.setOffline(true);
  await page.goto('./#/spielen/geige');
  const surface = page.locator('.play-surface').first();
  await expect(surface).toBeVisible({ timeout: 15_000 });
  const box = (await surface.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('.panel', { hasText: 'fehlen' })).toHaveCount(0);
  await context.setOffline(false);
  expect(errors).toEqual([]);
});
