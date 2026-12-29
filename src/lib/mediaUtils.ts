import type { BrandProfile, CampaignShot, MediumPreset } from "../types/brand";

export interface Base64Asset {
  data: string;
  mimeType: string;
}

export function fileToDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result || ""),
        mimeType: file.type || "image/jpeg",
      });
    };
    reader.onerror = () => reject(reader.error || new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

export async function urlToBase64Asset(url: string, fallbackMime = "image/jpeg"): Promise<Base64Asset> {
  if (url.startsWith("data:")) {
    const [header, body] = url.split(",");
    const match = header.match(/data:(.*?);/);
    return {
      data: body || "",
      mimeType: match?.[1] || fallbackMime,
    };
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not read reference image (${response.status}).`);
  }
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const commaIdx = result.indexOf(",");
      resolve({
        data: commaIdx !== -1 ? result.slice(commaIdx + 1) : result,
        mimeType: blob.type || fallbackMime,
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for export."));
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) {
        break;
      }
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Trigger a browser download for the raw generated image.
 */
export function downloadRawShot(shot: CampaignShot, medium: MediumPreset, brandName: string) {
  const slug = `${brandName || "brand"}-${medium.id}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const ext = shot.mimeType.includes("png") ? "png" : "jpg";
  const a = document.createElement("a");
  a.href = shot.imageUrl;
  a.download = `${slug}-raw.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Composite a crisp, ready-to-publish PNG at exact medium dimensions with optional
 * headline, subcopy, brand wordmark, and CTA badge drawn cleanly onto an HTML5 canvas.
 */
export async function downloadReadyToUsePng(
  shot: CampaignShot,
  medium: MediumPreset,
  brand: BrandProfile
): Promise<void> {
  const img = await loadImage(shot.imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = medium.width;
  canvas.height = medium.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  // Cover-crop image to exact target aspect ratio
  const targetRatio = medium.width / medium.height;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, medium.width, medium.height);

  if (shot.overlayPlacement !== "none") {
    const padX = Math.round(medium.width * 0.075);
    const padY = Math.round(medium.height * 0.075);
    const isTop = shot.overlayPlacement === "top";
    const isWide = medium.width / medium.height >= 1.35;
    const textMaxWidth = isWide ? Math.round(medium.width * 0.56) : medium.width - padX * 2;

    // Soft readability scrim
    const grad = isTop
      ? ctx.createLinearGradient(0, 0, 0, medium.height * 0.58)
      : ctx.createLinearGradient(0, medium.height, 0, medium.height * 0.42);
    grad.addColorStop(0, "rgba(18, 18, 17, 0.72)");
    grad.addColorStop(0.55, "rgba(18, 18, 17, 0.28)");
    grad.addColorStop(1, "rgba(18, 18, 17, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, medium.width, medium.height);

    // Font sizes scaled relative to canvas width/height
    const base = Math.min(medium.width, medium.height);
    const brandSize = Math.round(base * 0.024);
    const headlineSize = Math.round(base * 0.068);
    const subSize = Math.round(base * 0.03);
    const ctaSize = Math.round(base * 0.024);

    ctx.textBaseline = "top";
    let cursorY = padY;

    if (!isTop) {
      ctx.font = `600 ${headlineSize}px "Fraunces", Georgia, serif`;
      const hLines = wrapText(ctx, shot.headline || "", textMaxWidth, 3);
      ctx.font = `400 ${subSize}px "Plus Jakarta Sans", sans-serif`;
      const sLines = wrapText(ctx, shot.subcopy || "", textMaxWidth, 2);

      const totalHeight =
        (brand.name ? brandSize + base * 0.022 : 0) +
        hLines.length * headlineSize * 1.1 +
        (sLines.length ? base * 0.018 + sLines.length * subSize * 1.38 : 0) +
        (shot.ctaText ? base * 0.032 + ctaSize * 2.2 : 0);

      cursorY = medium.height - padY - totalHeight;
    }

    // Brand mark
    if (brand.name) {
      ctx.font = `600 ${brandSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.fillText(brand.name.toUpperCase(), padX, cursorY);
      cursorY += brandSize + base * 0.022;
    }

    // Headline
    if (shot.headline) {
      ctx.font = `600 ${headlineSize}px "Fraunces", Georgia, serif`;
      ctx.fillStyle = "#FFFFFF";
      const hLines = wrapText(ctx, shot.headline, textMaxWidth, 3);
      for (const line of hLines) {
        ctx.fillText(line, padX, cursorY);
        cursorY += headlineSize * 1.1;
      }
    }

    // Subcopy
    if (shot.subcopy) {
      cursorY += base * 0.018;
      ctx.font = `400 ${subSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      const sLines = wrapText(ctx, shot.subcopy, textMaxWidth, 2);
      for (const line of sLines) {
        ctx.fillText(line, padX, cursorY);
        cursorY += subSize * 1.38;
      }
    }

    // CTA Button
    if (shot.ctaText) {
      cursorY += base * 0.032;
      ctx.font = `600 ${ctaSize}px "Plus Jakarta Sans", sans-serif`;
      const textW = ctx.measureText(shot.ctaText).width;
      const btnPadX = Math.round(ctaSize * 1.25);
      const btnH = Math.round(ctaSize * 2.2);
      const btnW = Math.round(textW + btnPadX * 2);

      ctx.fillStyle = brand.accentColor || "#1F4BFF";
      ctx.beginPath();
      const radius = 8;
      ctx.roundRect(padX, cursorY, btnW, btnH, radius);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.textBaseline = "middle";
      ctx.fillText(shot.ctaText, padX + btnPadX, cursorY + btnH / 2 + 1);
    }
  }

  const slug = `${brand.name || "brand"}-${medium.id}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const dataUrl = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `${slug}-ready-${medium.width}x${medium.height}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
  return Promise.resolve();
}
