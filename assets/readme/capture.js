// Render the hero as the social card and as a GIF and MP4 for posts. Needs playwright and ffmpeg.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const assets = join(__dirname, ".."), tmp = mkdtempSync(join(require("node:os").tmpdir(), "liarliar-hero-"));
const FPS = 15, SECONDS = 12;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  // The card is 640 high and the hero 600, so the scene sits at the bottom of a taller field of the same orange.
  const svg = readFileSync(join(assets, "hero.svg"), "utf8").replace('viewBox="0 0 1280 600"', 'viewBox="0 -40 1280 640"').replace('height="600"', 'height="640"').replace('rx="28"', 'y="-40"').replace(/<rect width="1280" height="600" fill/, '<rect y="-40" width="1280" height="640" fill').replace(/(id="c"><rect width="1280" height=)"600"/, '$1"640"');
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
  const at = (ms) => page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), ms);
  await at(4700);
  await page.screenshot({ path: join(assets, "social-preview.png") });
  for (let i = 0; i < FPS * SECONDS; i++) {
    await at((i * 1000) / FPS);
    await page.screenshot({ path: join(tmp, `${String(i).padStart(4, "0")}.png`) });
  }
  await browser.close();
  const input = ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(tmp, "%04d.png")];
  execFileSync("ffmpeg", [...input, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", join(assets, "demos/liarliar-mascot.mp4")]);
  execFileSync("ffmpeg", [...input, "-vf", "scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", join(assets, "demos/liarliar-mascot.gif")]);
})();
