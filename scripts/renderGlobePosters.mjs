// Renders the still images of the homepage globe that are shown until the WebGL globe has loaded
// (public/globe-poster-sidebar.webp and public/globe-poster-hero.webp; see app/solstice-banner/GlobePoster.tsx).
// Run it again after changing the globe's textures, shading or default points of view:
//
//   yarn dev   (in another terminal)
//   npm install --no-save playwright && npx playwright install chromium
//   node scripts/renderGlobePosters.mjs [http://localhost:3000]
//
// It opens the homepage in each layout, waits for the live globe, and photographs the square that the page reserves
// for the poster, with the stars, pins and overlays taken out. On a phone that square is wider than the screen (the
// globe's halo runs off both sides), so the photograph is padded out to the square with black.
import path from 'path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const baseUrl = process.argv[2] ?? 'http://localhost:3000';

// The hero viewport has the proportions of TYPICAL_PHONE_HEIGHT_OVER_WIDTH in app/solstice-banner/globeView.ts.
const POSTERS = [
  { layout: 'sidebar', viewport: { width: 2000, height: 1000 }, size: 1200 },
  { layout: 'hero', viewport: { width: 800, height: 1728 }, size: 1000 },
];
const DEVICE_SCALE = 2;
// Share of the photograph, at each edge, that fades to black: where the screen cut the halo off, the cut would
// otherwise show as a line on screens wide enough to see past it.
const EDGE_FADE = 0.05;

const edgeFade = (width, height, vertical) => Buffer.from(`
  <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <linearGradient id="fade" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">
      <stop offset="0" stop-color="#000"/><stop offset="${EDGE_FADE}" stop-color="#fff"/>
      <stop offset="${1 - EDGE_FADE}" stop-color="#fff"/><stop offset="1" stop-color="#000"/>
    </linearGradient>
    <rect width="100%" height="100%" fill="url(#fade)"/>
  </svg>`);

const blackPixel = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#000' } }).png().toBuffer();
// Software rendering, so the script also works on machines without a GPU.
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

for (const { layout, viewport, size } of POSTERS) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: DEVICE_SCALE });
  // December, so the globe shows events (pins, which can be hidden) rather than programs (beams drawn into the canvas).
  await page.clock.install({ time: new Date('2026-12-15T12:00:00Z') });
  await page.route(/starfield/, (route) => route.fulfill({ body: blackPixel, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
  await page.goto(baseUrl);
  // Measured straight away: the page removes the poster once the live globe has faded in.
  const square = await page.evaluate(() => {
    const posters = [...document.querySelectorAll('[data-globe-poster]')];
    const poster = posters.find((element) => element.getClientRects().length > 0);
    const { x, y, width, height } = poster.querySelector('img').getBoundingClientRect();
    const globeContainer = poster.parentElement;
    const banner = globeContainer.parentElement;
    for (const sibling of banner.children) {
      if (sibling !== globeContainer) sibling.style.display = 'none';
    }
    Object.assign(banner.style, { zIndex: '2147483647', overflow: 'visible' });
    poster.style.display = 'none';
    document.head.appendChild(document.createElement('style')).textContent = '[data-globe-marker] { visibility: hidden !important; }';
    return { x, y, width, height };
  });
  await page.waitForFunction(() => document.querySelector('canvas')?.closest('.opacity-100'), null, { timeout: 120000 });
  // Let the fade-in finish.
  await page.waitForTimeout(2000);
  const left = Math.max(0, square.x);
  const top = Math.max(0, square.y);
  const right = Math.min(viewport.width, square.x + square.width);
  const bottom = Math.min(viewport.height, square.y + square.height);
  const screenshot = await page.screenshot({ clip: { x: left, y: top, width: right - left, height: bottom - top } });
  const { width, height } = await sharp(screenshot).metadata();
  const faded = await sharp(screenshot)
    .composite([{ input: edgeFade(width, height, false), blend: 'multiply' }, { input: edgeFade(width, height, true), blend: 'multiply' }])
    .toBuffer();
  const padded = await sharp(faded)
    .extend({
      left: Math.round((left - square.x) * DEVICE_SCALE),
      top: Math.round((top - square.y) * DEVICE_SCALE),
      right: Math.round((square.x + square.width - right) * DEVICE_SCALE),
      bottom: Math.round((square.y + square.height - bottom) * DEVICE_SCALE),
      background: '#000',
    })
    .toBuffer();
  const file = path.join('public', `globe-poster-${layout}.webp`);
  await sharp(padded).resize(size, size).webp({ quality: 82 }).toFile(file);
  console.log(`Wrote ${file}`);
  await page.close();
}

await browser.close();
