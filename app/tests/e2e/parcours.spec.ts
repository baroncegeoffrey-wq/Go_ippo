// Parcours end-to-end. Sans compte de test (TEST_EMAIL / TEST_PASSWORD), seuls les tests « non connecté » tournent.
import { expect, test } from '@playwright/test';

const email = process.env.TEST_EMAIL;
const password = process.env.TEST_PASSWORD;

test('la page d\'entrée : un seul bouton, le principe en 3 étapes, puis le formulaire', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Je me lance').first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Rejoins un club')).toBeVisible();
  await expect(page.getByText('Retrouvez-vous')).toBeVisible();
  // le formulaire n'apparaît qu'après le clic
  await expect(page.getByPlaceholder('toi@mail.com')).toHaveCount(0);
  await page.getByText('Je me lance').first().click();
  await expect(page.getByPlaceholder('toi@mail.com')).toBeVisible();
  // onglets « J'ai un compte / Je crée mon compte » (01/12) : le lien « mot de passe oublié » est côté connexion
  await page.getByRole('tab', { name: 'J\'ai un compte' }).click();
  await expect(page.getByText('Mot de passe oublié ?')).toBeVisible();
});

test('le questionnaire est ouvert sans compte et avance question par question', async ({ page }) => {
  await page.goto('/questionnaire');
  await expect(page).toHaveURL(/\/questionnaire/);
  await page.getByText('C\'est parti').click();
  await expect(page.getByText('Aujourd\'hui, tu cours ?')).toBeVisible();
  await page.getByText('De temps en temps').click();
  await page.getByText('Suivant').click();
  await expect(page.getByText('Quand tu cours, c\'est plutôt…')).toBeVisible();
});

test('un visiteur non connecté est renvoyé vers la connexion', async ({ page }) => {
  await page.goto('/secteurs');
  await expect(page).toHaveURL(/\/login/);
});

test.describe('coureur connecté', () => {
  test.skip(!email || !password, 'compte de test absent (TEST_EMAIL / TEST_PASSWORD)');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByText('J\'ai déjà un compte').first().click();
    await page.getByPlaceholder('toi@mail.com').fill(email!);
    await page.getByPlaceholder('••••••').first().fill(password!);
    await page.getByRole('button', { name: 'Entrer' }).click();
    await expect(page.getByRole('tab', { name: 'Accueil' })).toBeVisible();
  });

  test('accueil, puis suivre une course en cours depuis l\'onglet Courses', async ({ page }) => {
    await page.getByRole('tab', { name: 'Courses' }).click();
    await expect(page.getByText('En ce moment')).toBeVisible();
    // page Courses refaite le 01/12 : on ouvre la première course de « En ce moment »
    await page.getByRole('button', { name: /^Suivre / }).first().click();
    await expect(page.getByText('Classement').first()).toBeVisible();
  });

  test('Quartiers s\'ouvre sur une ville avec sa légende, et la recherche de coureur filtre', async ({ page }) => {
    await page.getByRole('tab', { name: 'Quartiers' }).click();
    await expect(page.getByText(/Légende d/)).toBeVisible();
    await page.getByPlaceholder('Chercher un coureur…').fill('rom');
    await expect(page.getByText('Romain').first()).toBeVisible();
  });

  test('sans club : la page Club propose de rejoindre les clubs existants', async ({ page }) => {
    await page.getByRole('tab', { name: 'Club' }).click();
    await expect(page.getByText('Rejoindre un club')).toBeVisible();
    await expect(page.getByText('Les Moines du Fractionné').first()).toBeVisible();
  });
});
