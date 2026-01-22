/** @type {{
 *  inputDir: string,
 *  outputDir: string,
 *  widths: number[],
 *  jpeg: { quality: number, progressive: boolean },
 *  webp: { quality: number },
 *  avif: { quality: number, speed: number },
 *  png: { compressionLevel: number }
 * }} */
module.exports = {
  inputDir: "public/images",
  outputDir: "public/images/generated",
  widths: [320, 640, 1280],
  jpeg: { quality: 82, progressive: true },
  webp: { quality: 80 },
  avif: { quality: 50, speed: 6 },
  png: { compressionLevel: 9 }
};
