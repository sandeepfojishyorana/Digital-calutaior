import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const logoPath = path.resolve(
  'public/assets/aistudio/file_00000000b54882088a853e9938cc559b_29deec7b.png'
);
const resDir = path.resolve('android/app/src/main/res');

const densities = [
  { dir: 'mipmap-mdpi', iconSize: 48, fgSize: 108 },
  { dir: 'mipmap-hdpi', iconSize: 72, fgSize: 162 },
  { dir: 'mipmap-xhdpi', iconSize: 96, fgSize: 216 },
  { dir: 'mipmap-xxhdpi', iconSize: 144, fgSize: 324 },
  { dir: 'mipmap-xxxhdpi', iconSize: 192, fgSize: 432 },
];

async function generate() {
  if (!fs.existsSync(logoPath)) {
    throw new Error(`Logo source not found at ${logoPath}`);
  }
  const logoBuffer = fs.readFileSync(logoPath);

  for (const { dir, iconSize, fgSize } of densities) {
    const targetDir = path.join(resDir, dir);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    // Standard square launcher
    await sharp(logoBuffer)
      .resize(iconSize, iconSize, { fit: 'cover' })
      .png()
      .toFile(path.join(targetDir, 'ic_launcher.png'));

    // Round launcher with rounded mask
    const circleBuffer = Buffer.from(
      `<svg width="${iconSize}" height="${iconSize}"><circle cx="${iconSize / 2}" cy="${iconSize / 2}" r="${iconSize / 2}" fill="white"/></svg>`
    );
    await sharp(logoBuffer)
      .resize(iconSize, iconSize, { fit: 'cover' })
      .composite([{ input: circleBuffer, blend: 'dest-in' }])
      .png()
      .toFile(path.join(targetDir, 'ic_launcher_round.png'));

    // Adaptive icon foreground (centered with safe padding)
    const fgInner = Math.round(fgSize * 0.72);
    const pad = Math.round((fgSize - fgInner) / 2);
    await sharp(logoBuffer)
      .resize(fgInner, fgInner, { fit: 'cover' })
      .extend({
        top: pad,
        bottom: fgSize - fgInner - pad,
        left: pad,
        right: fgSize - fgInner - pad,
        background: { r: 10, g: 38, b: 120, alpha: 0 },
      })
      .resize(fgSize, fgSize)
      .png()
      .toFile(path.join(targetDir, 'ic_launcher_foreground.png'));

    console.log(`Updated Android icons in ${dir}`);
  }
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
