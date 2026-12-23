export function primaryLogoColor(pixels: ArrayLike<number>): string | null {
  const hues = Array.from({ length: 24 }, () => ({
    count: 0,
    red: 0,
    green: 0,
    blue: 0,
  }));

  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const alpha = pixels[index + 3]!;
    if (alpha < 128) continue;

    const red = pixels[index]! / 255;
    const green = pixels[index + 1]! / 255;
    const blue = pixels[index + 2]! / 255;
    const lightness =
      (Math.max(red, green, blue) + Math.min(red, green, blue)) / 2;
    const delta = Math.max(red, green, blue) - Math.min(red, green, blue);
    const saturation =
      delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
    if (saturation < 0.22 || lightness < 0.12 || lightness > 0.92) continue;

    let hue: number;
    if (red >= green && red >= blue) {
      hue = ((green - blue) / delta) % 6;
    } else if (green >= blue) {
      hue = (blue - red) / delta + 2;
    } else {
      hue = (red - green) / delta + 4;
    }
    hue = (hue * 60 + 360) % 360;

    const bucket = hues[Math.floor(hue / 15)]!;
    bucket.count += 1;
    bucket.red += pixels[index]!;
    bucket.green += pixels[index + 1]!;
    bucket.blue += pixels[index + 2]!;
  }

  const dominant = hues.reduce((best, current) =>
    current.count > best.count ? current : best,
  );
  if (!dominant.count) return null;

  return `#${[dominant.red, dominant.green, dominant.blue]
    .map((channel) =>
      Math.round(channel / dominant.count)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function sampleLogoColor(image: HTMLImageElement): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return primaryLogoColor(
    context.getImageData(0, 0, canvas.width, canvas.height).data,
  );
}
