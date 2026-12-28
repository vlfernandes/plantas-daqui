// O que uma pessoa faz no site, do começo ao fim, num celular de 360 px.
// Se um destes quebrar, o site não é publicado.
import { expect, test as base, type Page } from '@playwright/test';

// Qualquer erro de JavaScript na página derruba o teste; nada sai para sites de fora.
const test = base.extend<{ pagina: Page }>({
  pagina: async ({ page }, usar) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    await page.route('https://viacep.com.br/**', (r) =>
      r.fulfill({ json: { cep: '13400-000', localidade: 'Piracicaba', uf: 'SP', ibge: '3538709' } }));
    await usar(page);
    expect(erros, 'erros de JavaScript na página').toEqual([]);
  },
});

const PAGINAS = [
  '/', '/onde/', '/explorar/', '/busca/', '/favoritos/', '/sobre/', '/mudas/', '/poda/',
  '/arvore-na-calcada/', '/troque-por-nativa/', '/planta/pitangueira/', '/nome/inga/',
];

for (const p of PAGINAS) {
  test(`${p} abre, tem título e cabe na tela`, async ({ pagina }) => {
    const r = await pagina.goto(p);
    expect(r?.status()).toBe(200);
    await expect(pagina.locator('h1').first()).toBeAttached();
    const sobra = await pagina.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(sobra, 'a página rola para o lado').toBeLessThanOrEqual(0);
  });
}

test('endereço errado cai na página de erro', async ({ pagina }) => {
  const r = await pagina.goto('/nao-existe/');
  expect(r?.status()).toBe(404);
});

test('CEP mostra a cidade e leva às plantas de lá', async ({ pagina }) => {
  await pagina.goto('/');
  await pagina.locator('[data-cep]').first().fill('13400000');
  await pagina.locator('[data-enviar]').first().click();
  await expect(pagina.getByText(/Piracicaba/).locator('visible=true').first()).toBeVisible();
  await pagina.locator('[data-r-ver]').click();
  await expect(pagina).toHaveURL(/\/onde\//);
  await expect(pagina.locator('main a[href*="/planta/"]').locator('visible=true').first()).toBeVisible();
});

test('cidade digitada aparece nas opções', async ({ pagina }) => {
  await pagina.goto('/');
  await pagina.locator('[data-abrir-cidade]').first().click();
  await pagina.locator('[data-cidade]').first().pressSequentially('piracic');
  await expect(pagina.getByRole('option', { name: /Piracicaba/ }).first()).toBeVisible();
});

test('busca acha a pitangueira e abre a ficha', async ({ pagina }) => {
  await pagina.goto('/busca/');
  await pagina.locator('[data-b-termo]').fill('pitanga');
  await pagina.locator('main a[href*="/planta/pitangueira/"]').locator('visible=true').first().click();
  await expect(pagina.locator('h1')).toContainText(/pitangueira/i);
  await expect(pagina.getByText('Eugenia uniflora').first()).toBeVisible();
});

test('favorito fica guardado e pode ser tirado', async ({ pagina }) => {
  await pagina.goto('/planta/pitangueira/');
  await pagina.locator('[data-favoritar="pitangueira"]').first().click();
  await pagina.goto('/favoritos/');
  const linha = pagina.locator('[data-f-lista] li');
  await expect(linha).toHaveCount(1);
  await pagina.locator('[data-tirar="pitangueira"]').click();
  await expect(linha).toHaveCount(0);
});

test('explorar mostra plantas com foto do próprio site', async ({ pagina }) => {
  await pagina.goto('/explorar/');
  await expect(pagina.locator('main a[href*="/planta/"]').locator('visible=true').first()).toBeVisible();
  const foto = pagina.locator('main img[src*="/fotos/"]').first();
  await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test('ficha de planta com risco mostra o aviso', async ({ pagina }) => {
  await pagina.goto('/planta/guanandi/');
  await expect(pagina.getByText(/Não coma o fruto/).first()).toBeVisible();
});

test('ficha nunca diz que é segura para pets', async ({ pagina }) => {
  await pagina.goto('/planta/pitangueira/');
  expect(await pagina.locator('main').innerText()).not.toMatch(/segur[ao]s? para (pets|cães|gatos|animais)/i);
});
