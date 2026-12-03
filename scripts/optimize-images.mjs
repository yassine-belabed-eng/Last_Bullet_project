// Génère les images du frontend (WebP, favicon, image Open Graph) à partir
// des sources. Usage : npm run images
import sharp from "sharp";
import { existsSync, unlinkSync } from "node:fs";

const SRC = "client/design-src/surfclean-logo-source.png";
const ASSETS = "client/src/assets";
const PUBLIC = "client/public";

const logo = () => sharp(SRC).trim();
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

const jobs = [
  // Logo : barre de navigation (affiché en 56 px de large, 2x pour les écrans HiDPI)
  [`${ASSETS}/surfclean-logo.webp`, () => logo().resize({ width: 112 }).webp({ quality: 90 })],
  // Logo : grand format de la page d'accueil
  [`${ASSETS}/surfclean-hero.webp`, () => logo().resize({ width: 640 }).webp({ quality: 85 })],
  // Icônes (fond transparent, logo centré dans un carré)
  [
    `${PUBLIC}/favicon-32.png`,
    () => logo().resize(32, 32, { fit: "contain", background: transparent }).png(),
  ],
  [
    `${PUBLIC}/favicon-192.png`,
    () => logo().resize(192, 192, { fit: "contain", background: transparent }).png(),
  ],
  [
    `${PUBLIC}/apple-touch-icon.png`,
    () =>
      logo()
        .resize(160, 160, { fit: "contain", background: "#ffffff" })
        .extend({ top: 10, bottom: 10, left: 10, right: 10, background: "#ffffff" })
        .flatten({ background: "#ffffff" })
        .png(),
  ],
  // Image de partage (Open Graph) 1200 x 630, fond sable clair
  [
    `${PUBLIC}/og-image.png`,
    async () =>
      sharp({ create: { width: 1200, height: 630, channels: 3, background: "#f7efe1" } })
        .composite([
          {
            input: await logo()
              .resize(700, 470, { fit: "contain", background: transparent })
              .png()
              .toBuffer(),
            gravity: "center",
          },
        ])
        .png(),
  ],
];

// Images déjà au format PNG dans assets : conversion en WebP puis suppression
const conversions = [
  [
    `${ASSETS}/sable.png`,
    `${ASSETS}/sable.webp`,
    (s) => s.resize({ width: 640 }).webp({ quality: 70 }),
  ],
  [`${ASSETS}/logo-ufrst.png`, `${ASSETS}/logo-ufrst.webp`, (s) => s.webp({ quality: 90 })],
  [`${ASSETS}/surfclean-logo.png`, null, null],
];

for (const [out, build] of jobs) {
  const img = await build();
  const info = await img.toFile(out);
  console.log(`${out} : ${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} Ko`);
}
for (const [src, out, convert] of conversions) {
  if (!existsSync(src)) continue;
  if (out) {
    const info = await convert(sharp(src)).toFile(out);
    console.log(`${out} : ${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} Ko`);
  }
  unlinkSync(src);
  console.log(`${src} supprimé`);
}
