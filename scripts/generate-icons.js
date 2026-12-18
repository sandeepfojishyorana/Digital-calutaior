import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

async function generateIcons() {
  const logoPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/file_00000000b54882088a853e9938cc559b_29deec7b.png'
  );
  const publicDir = path.resolve(process.cwd(), 'public');

  if (!fs.existsSync(logoPath)) {
    throw new Error(`Logo source not found at ${logoPath}`);
  }
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const logoBuffer = fs.readFileSync(logoPath);

  // 1. 192x192 PNG
  await sharp(logoBuffer)
    .resize(192, 192, { fit: 'cover' })
    .png()
    .toFile(path.join(publicDir, 'pwa-192x192.png'));
  console.log('Created pwa-192x192.png');

  // 2. 512x512 PNG
  await sharp(logoBuffer)
    .resize(512, 512, { fit: 'cover' })
    .png()
    .toFile(path.join(publicDir, 'pwa-512x512.png'));
  console.log('Created pwa-512x512.png');

  // 3. Apple Touch Icon 180x180 PNG
  await sharp(logoBuffer)
    .resize(180, 180, { fit: 'cover' })
    .png()
    .toFile(path.join(publicDir, 'apple-touch-icon.png'));
  console.log('Created apple-touch-icon.png');

  // 4. Maskable 512x512 (with safe-zone margin on deep blue background matching logo)
  const innerIcon = await sharp(logoBuffer)
    .resize(410, 410, { fit: 'cover' })
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: { r: 10, g: 38, b: 120, alpha: 1 },
    },
  })
    .composite([{ input: innerIcon, top: 51, left: 51 }])
    .png()
    .toFile(path.join(publicDir, 'pwa-maskable-512x512.png'));
  console.log('Created pwa-maskable-512x512.png');

  // 5. Favicon 32x32 PNG / ICO
  await sharp(logoBuffer)
    .resize(32, 32, { fit: 'cover' })
    .png()
    .toFile(path.join(publicDir, 'favicon.ico'));
  console.log('Created favicon.ico');

  console.log('All PWA icons successfully generated from new logo!');
}

generateIcons().catch((err) => {
  console.error(err);
  process.exit(1);
});
