import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer, { type Page } from 'puppeteer-core';

const screenshotsDir = path.resolve('assets/screenshots');
fs.mkdirSync(screenshotsDir, { recursive: true });

const browserPath = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function clickStart(page: Page) {
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    (btns.find((b) => b.textContent?.trim() === 'Start') as HTMLButtonElement | undefined)?.click();
  });
}

async function clickNavTab(page: Page, label: string) {
  await page.evaluate((t: string) => {
    const btns = Array.from(document.querySelectorAll('header nav button'));
    (btns.find((b) => b.textContent?.includes(t)) as HTMLButtonElement | undefined)?.click();
  }, label);
}

async function main() {
  const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--host', '127.0.0.1'], {
    shell: true,
    stdio: 'ignore',
  });

  const consoleErrors: string[] = [];

  try {
    const url = 'http://127.0.0.1:4176/';
    await waitForServer(url);

    const browser = await puppeteer.launch({
      executablePath: browserPath,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
      defaultViewport: { width: 1440, height: 900 },
    });

    const page = await browser.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err instanceof Error ? err.message : String(err));
    });

    await page.goto(url, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));

    // 1. Scenario 1: University Corridor (Autonomous Start)
    await clickStart(page);
    await new Promise((r) => setTimeout(r, 1400));
    await page.screenshot({ path: path.join(screenshotsDir, '01_indoor_university_corridor.png') });

    // 2. Scenario 10: Central Atrium Crowd (2-Level Skylight Hall)
    await page.select('select[aria-label="Indoor scenario selector"]', 's10_atrium_crowd');
    await new Promise((r) => setTimeout(r, 500));
    await clickStart(page);
    await new Promise((r) => setTimeout(r, 1400));
    await page.screenshot({ path: path.join(screenshotsDir, '02_indoor_central_atrium.png') });

    // 3. Scenario 5: Downward Staircase (Hazard Test Area)
    await page.select('select[aria-label="Indoor scenario selector"]', 's05_downward_staircase');
    await new Promise((r) => setTimeout(r, 500));
    await clickStart(page);
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(screenshotsDir, '03_indoor_downward_staircase.png') });

    // 4. Scenario 6: Transparent Glass Door (Library Wing)
    await page.select('select[aria-label="Indoor scenario selector"]', 's06_glass_door');
    await new Promise((r) => setTimeout(r, 500));
    await clickStart(page);
    await new Promise((r) => setTimeout(r, 1200));
    await page.screenshot({ path: path.join(screenshotsDir, '04_indoor_library_glass.png') });

    // 5. Scenario 9: Hospital Wing & Moving Trolley
    await page.select('select[aria-label="Indoor scenario selector"]', 's09_hospital_hall');
    await new Promise((r) => setTimeout(r, 500));
    await clickStart(page);
    await new Promise((r) => setTimeout(r, 1200));
    await page.screenshot({ path: path.join(screenshotsDir, '05_indoor_hospital_wing.png') });

    // 6. Walkability Analysis Tab (3-Layer Spatial Accessibility)
    await clickNavTab(page, 'Walkability Analysis');
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: path.join(screenshotsDir, '06_walkability_analysis.png') });

    // 7. Performance Evaluation Tab
    await clickNavTab(page, 'Performance Evaluation');
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: path.join(screenshotsDir, '07_performance_analysis.png') });

    await browser.close();
    console.log('Captured 7 genuine VISTA LIVE 3.0 Indoor Digital Twin screenshots!');
    if (consoleErrors.length > 0) {
      console.error('Console errors detected:', consoleErrors);
      process.exitCode = 1;
    } else {
      console.log('Zero console/page errors detected during VISTA LIVE 3.0 verification.');
    }
  } finally {
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
