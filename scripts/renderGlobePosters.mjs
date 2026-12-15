// Regenerates app/solstice-banner/globe-poster-{sidebar,hero}.webp, the stills GlobePoster.tsx shows.
// Rerun after changing the globe's textures, shading or default points of view:
//   yarn dev   (in another terminal)
//   npm install --no-save playwright && npx playwright install chromium   (sharp ships with next)
//   node scripts/renderGlobePosters.mjs [http://localhost:3000]
import { chromium } from 'playwright';
import sharp from 'sharp';

const baseUrl = process.argv[2] ?? 'http://localhost:3000';

// Viewports wide enough to hold the poster's whole square. The hero's is squat enough to get the minimum altitude.
const POSTERS = [
  { layout: 'sidebar', viewport: { width: 2000, height: 1000 }, size: 1200 },
  { layout: 'hero', viewport: { width: 1000, height: 1500 }, size: 1000 },
];

const blankSky = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#000' } }).png().toBuffer();

const openHomepageInSeason = async (browser, viewport) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  // In December the globe shows pins (hideable DOM), not beams (drawn into the canvas).
  await page.clock.install({ time: new Date('2026-12-15T12:00:00Z') });
  await page.route(/starfield/, (route) => route.fulfill({ body: blankSky, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
  await page.goto(baseUrl);
  return page;
};

// Runs before the live globe has loaded, while the poster it will replace is still on the page.
const measurePosterSquareAndIsolateGlobe = (page) => page.evaluate(() => {
  const poster = [...document.querySelectorAll('[data-globe-poster]')].find((element) => element.getClientRects().length > 0);
  const globeContainer = poster.parentElement;
  const banner = globeContainer.parentElement;
  for (const sibling of banner.children) {
    if (sibling !== globeContainer) sibling.style.display = 'none';
  }
  Object.assign(banner.style, { zIndex: '2147483647', overflow: 'visible' });
  globeContainer.style.top = '0';
  document.head.appendChild(document.createElement('style')).textContent = '[data-globe-marker] { visibility: hidden !important; }';
  window.posterBeingReplaced = poster;
  const { x, y, width, height } = poster.querySelector('img').getBoundingClientRect();
  return { x, y, width, height };
});

// The page removes the poster once the live globe has faded in over it.
const liveGlobeHasFadedIn = (page) => page.waitForFunction(() => !window.posterBeingReplaced.isConnected, null, { timeout: 120000 });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

for (const { layout, viewport, size } of POSTERS) {
  const page = await openHomepageInSeason(browser, viewport);
  const posterSquare = await measurePosterSquareAndIsolateGlobe(page);
  await liveGlobeHasFadedIn(page);

  const file = `app/solstice-banner/globe-poster-${layout}.webp`;
  await sharp(await page.screenshot({ clip: posterSquare })).resize(size, size).webp({ quality: 82 }).toFile(file);
  console.log(`Wrote ${file}`);
  await page.close();
}

await browser.close();