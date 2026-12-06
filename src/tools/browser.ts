import { assertPublicUrl } from './web.js';

export async function browserOpen(input: string): Promise<{ title: string; text: string }> {
  const url = await assertPublicUrl(input);
  let playwright: { chromium: { launch: (options: { headless: boolean }) => Promise<{
    newPage: () => Promise<{
      goto: (url: string, options: { waitUntil: string; timeout: number }) => Promise<unknown>;
      title: () => Promise<string>;
      locator: (selector: string) => { innerText: () => Promise<string> };
      route: (pattern: string, handler: (route: { request: () => { url: () => string }; continue: () => Promise<void>; abort: () => Promise<void> }) => Promise<void>) => Promise<void>;
    }>;
    close: () => Promise<void>;
  }> } };
  try {
    const packageName = 'playwright';
    playwright = await import(packageName) as typeof playwright;
  } catch {
    throw new Error('Tarayıcı aracı için isteğe bağlı `playwright` paketini yükleyin');
  }
  const browser = await playwright.chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.route('**/*', async route => {
      try {
        await assertPublicUrl(route.request().url());
        await route.continue();
      } catch {
        await route.abort();
      }
    });
    await page.goto(url.toString(), { waitUntil: 'domcontentloaded', timeout: 20_000 });
    return { title: await page.title(), text: (await page.locator('body').innerText()).slice(0, 20_000) };
  } finally {
    await browser.close();
  }
}
