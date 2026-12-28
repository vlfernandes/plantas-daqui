// Uso real do site já montado (dist), numa tela de celular. Rode depois de `npm run build`.
// Usa o Google Chrome instalado: o do computador e o que já vem nas máquinas do GitHub.
import { defineConfig, devices } from '@playwright/test';

const PORTA = 4399;

export default defineConfig({
  testDir: 'uso',
  fullyParallel: true,
  workers: 3,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORTA}`,
    channel: 'chrome',
    locale: 'pt-BR',
    trace: 'off',
  },
  projects: [{ name: 'celular', use: { ...devices['Pixel 5'], channel: 'chrome', viewport: { width: 360, height: 740 } } }],
  webServer: {
    command: `npx astro preview --ignore-lock --port ${PORTA}`,
    url: `http://localhost:${PORTA}/`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
