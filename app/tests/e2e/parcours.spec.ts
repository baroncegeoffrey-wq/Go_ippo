// Parcours end-to-end. Sans compte de test (TEST_EMAIL / TEST_PASSWORD), seuls les tests « non connecté » tournent.
import { expect, test } from '@playwright/test';

const email = process.env.TEST_EMAIL;
const password = process.env.TEST_PASSWORD;

test('la page d\'entrée explique le run club en 3 étapes et propose le mot de passe oublié', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Tu rejoins un club')).toBeVisible();
  await expect(page.getByText('Et un jour, on se retrouve')).toBeVisible();
  await expect(page.getByText('Mot de passe oublié ?')).toBeVisible();
  await expect(page.getByPlaceholder('toi@mail.com')).toBeVisible();
});

test('un visiteur non connecté est renvoyé vers la connexion', async ({ page }) => {
  await page.goto('/secteurs');
  await expect(page).toHaveURL(/\/login/);
});

test.describe('coureur connecté', () => {
  test.skip(!email || !password, 'compte de test absent (TEST_EMAIL / TEST_PASSWORD)');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('toi@mail.com').fill(email!);
    await page.getByPlaceholder('••••••').first().fill(password!);
    await page.getByRole('button', { name: 'Entrer' }).click();
    await expect(page.getByRole('tab', { name: 'Accueil' })).toBeVisible();
  });

  test('accueil, puis suivre une course en cours depuis l\'onglet Courses', async ({ page }) => {
    await page.getByRole('tab', { name: 'Courses' }).click();
    await expect(page.getByText('En ce moment')).toBeVisible();
    await page.getByText('Clan Clan Qlan vs Moines').first().click();
    await expect(page.getByText('Classement')).toBeVisible();
  });

  test('Quartiers s\'ouvre sur une ville avec sa légende, et la recherche de coureur filtre', async ({ page }) => {
    await page.getByRole('tab', { name: 'Quartiers' }).click();
    await expect(page.getByText(/Légende d/)).toBeVisible();
    await page.getByPlaceholder('Chercher un coureur…').fill('rom');
    await expect(page.getByText('Romain').first()).toBeVisible();
  });

  test('sans club : la page Club propose de rejoindre et montre le classement des clubs', async ({ page }) => {
    await page.getByRole('tab', { name: 'Club' }).click();
    await expect(page.getByText('Rejoindre un club')).toBeVisible();
    await expect(page.getByText('Classement des clubs')).toBeVisible();
  });
});
