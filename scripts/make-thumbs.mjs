// Makes the small copies of the look pictures (public/img/look-*-sm.webp, 320 px wide) that the page uses where it
// shows them tiny: the marquee's circles, the hero chip and the reference-photo thumbnail. Without them those spots
// would each download a full 1000 px picture. Run it after replacing any look-*.webp:
//
//   node scripts/make-thumbs.mjs
//
// It uses `sharp`, which Next.js installs along with the project.

import sharp from "sharp";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const dir = fileURLToPath(new URL("../public/img/", import.meta.url));
const WIDTH = 320;

for (const file of readdirSync(dir).filter((name) => /^look-[a-z]+\.webp$/.test(name))) {
  const out = file.replace(".webp", "-sm.webp");
  const info = await sharp(join(dir, file)).resize({ width: WIDTH }).webp({ quality: 78, effort: 6 }).toFile(join(dir, out));
  console.log(`${out}: ${info.width}x${info.height}, ${info.size} bytes`);
}
