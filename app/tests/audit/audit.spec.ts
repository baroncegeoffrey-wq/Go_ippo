// Audit visuel page par page : chaque compte jury, chaque page, téléphone et ordinateur.
// Lancé par .github/workflows/audit.yml sur la base de préprod. Pas un test bloquant : il prend des captures
// et note les problèmes (erreurs console, requêtes en échec, page qui déborde en largeur).
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const password = process.env.TEST_PASSWORD ?? '';
const OUT = path.resolve(__dirname, '../../audit-shots');

const ID = {
  courseJury: 'd0bc681d-fc94-4146-8dfc-e6799e86575c',
  mission: '2828ad5f-341f-473d-b054-320d574b4555',
  inscriptions: '31f16920-11e4-42d5-9e58-874e62e11e02',
  terminee: '1317e4d1-980d-441d-8865-b8ea5cf47cf6',
  moines: 'cfeeb17c-8485-4eda-966b-03eed73a2bfa',
  clan: '415e6cb9-31d1-4726-b941-27f568127864',
  camille: '738da7d7-005c-497d-a16f-12c0b47015ca',
};

type Note = { account: string; device: string; page: string; kind: string; detail: string };
const notes: Note[] = [];

const ACCOUNTS = [
  { key: 'coureur', email: 'jury.coureur@killkm.dev' },
  { key: 'disciple', email: 'jury.disciple@killkm.dev' },
  { key: 'gourou', email: 'jury.gourou@killkm.dev' },
  { key: 'admin', email: 'jury.admin@killkm.dev' },
];

// Pages simples (une adresse) ; les onglets du club sont faits à part
const PAGES: [string, string][] = [
  ['01-accueil', '/'],
  ['02-courses', '/courses'],
  ['03-course-jury', `/course/${ID.courseJury}`],
  ['04-course-mission', `/course/${ID.mission}`],
  ['05-course-inscriptions', `/course/${ID.inscriptions}`],
  ['06-course-terminee', `/course/${ID.terminee}`],
  ['07-quartiers', '/secteurs'],
  ['08-club', '/secte'],
  ['09-club-public-moines', `/secte/${ID.moines}`],
  ['10-club-public-clan', `/secte/${ID.clan}`],
  ['11-profil-camille', `/profil/${ID.camille}`],
  ['12-compte', '/compte'],
  ['13-run', '/run'],
  ['14-avis', '/avis'],
  ['15-reglages-club', '/secte-reglages'],
  ['16-admin-avis', '/admin-avis'],
  ['17-admin-questionnaire', '/admin-questionnaire'],
];
const CLUB_TABS = ['Actu', 'Membres', 'Chat', 'Défis', 'Classement', 'Réglages'];

function watch(page: Page, ctx: () => { account: string; device: string; page: string }) {
  page.on('console', (m) => {
    if (m.type() === 'error') notes.push({ ...ctx(), kind: 'console', detail: m.text().slice(0, 300) });
  });
  page.on('pageerror', (e) => notes.push({ ...ctx(), kind: 'pageerror', detail: String(e).slice(0, 300) }));
  page.on('response', (r) => {
    if (r.status() >= 400 && /supabase\.co/.test(r.url()))
      notes.push({ ...ctx(), kind: `http ${r.status()}`, detail: r.url().replace(/\?.*/, '').slice(0, 200) });
  });
}

async function shoot(page: Page, dir: string, name: string, ctx: { account: string; device: string; page: string }) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
  const over = await page.evaluate(() => {
    const w = window.innerWidth;
    const wide = [...document.querySelectorAll('body *')].filter((el) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      if (!(r.width > 0 && r.right > w + 2)) return false;
      // une rangée qui défile en largeur (onglets, puces) a le droit de dépasser
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return false;
      }
      return true;
    });
    return { scroll: document.documentElement.scrollWidth, w, n: wide.length,
      sample: wide.slice(0, 3).map((el) => (el.textContent ?? '').trim().slice(0, 60)) };
  });
  if (over.n > 0) notes.push({ ...ctx, kind: 'déborde', detail: `${over.n} éléments dépassent (${over.w}px) : ${over.sample.join(' | ')}` });
  const now = new URL(page.url()).pathname;
  const want = ctx.page.split('#')[0];
  if (now !== want) notes.push({ ...ctx, kind: 'redirigé', detail: `→ ${now}` });
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.jpg`), type: 'jpeg', quality: 55 });
  // la page défile dans un conteneur (pas la fenêtre) : on descend et on reprend une capture, jusqu'à 4 fois
  for (let k = 2; k <= 5; k++) {
    const moved = await page.evaluate(() => {
      const els = [...document.querySelectorAll('div')].filter((d) => {
        const st = getComputedStyle(d);
        return (st.overflowY === 'auto' || st.overflowY === 'scroll') && d.scrollHeight > d.clientHeight + 40 && d.clientHeight > 300;
      }).sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth);
      const d = els[0];
      if (!d) return false;
      const before = d.scrollTop;
      d.scrollTop = before + d.clientHeight * 0.9;
      return d.scrollTop > before + 20;
    });
    if (!moved) break;
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(dir, `${name}-${k}.jpg`), type: 'jpeg', quality: 55 });
  }
}

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByText('J\'ai déjà un compte').first().click();
  await page.getByPlaceholder('toi@mail.com').fill(email);
  await page.getByPlaceholder('••••••').first().fill(password);
  await page.getByRole('button', { name: 'Entrer' }).click();
  await page.getByRole('tab', { name: 'Accueil' }).waitFor({ timeout: 20000 });
}

test.describe.configure({ mode: 'serial' });

test('visiteur non connecté', async ({ page }, info) => {
  const device = info.project.name;
  const dir = path.join(OUT, device, '0-visiteur');
  let cur = { account: 'visiteur', device, page: '/login' };
  watch(page, () => cur);
  await page.goto('/login');
  await shoot(page, dir, '01-entree', cur);
  await page.getByText('Je me lance').first().click();
  await shoot(page, dir, '02-inscription', cur);
  await page.getByRole('tab', { name: 'J\'ai un compte' }).click();
  await shoot(page, dir, '03-connexion', cur);
  cur = { ...cur, page: '/questionnaire' };
  await page.goto('/questionnaire');
  await shoot(page, dir, '04-questionnaire', cur);
});

for (const acc of ACCOUNTS) {
  test(`compte ${acc.key}`, async ({ page }, info) => {
    test.skip(!password, 'TEST_PASSWORD absent');
    test.setTimeout(240000);
    const device = info.project.name;
    const dir = path.join(OUT, device, acc.key);
    let cur = { account: acc.key, device, page: '/login' };
    watch(page, () => cur);
    await login(page, acc.email);
    for (const [name, url] of PAGES) {
      cur = { ...cur, page: url };
      try {
        await page.goto(url);
        await shoot(page, dir, name, cur);
        if (url === '/secte') {
          for (const [i, t] of CLUB_TABS.entries()) {
            const tab = page.getByRole('button', { name: new RegExp(`^${t}( \\d+)?$`) }).first();
            if (!(await tab.isVisible().catch(() => false))) continue;
            cur = { ...cur, page: `/secte#${t}` };
            await tab.click();
            await shoot(page, dir, `08${String.fromCharCode(97 + i)}-club-${t.toLowerCase()}`, cur);
          }
        }
      } catch (e) {
        notes.push({ ...cur, kind: 'échec', detail: String(e).slice(0, 300) });
      }
    }
  });
}

test.afterAll(async ({}, info) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `notes-${info.project.name}.json`), JSON.stringify(notes, null, 1));
});
