import { strToU8, zipSync } from "fflate";
import { renderSite } from "./render";
import type { SiteContent } from "./types";

export interface ImageFile {
  bytes: Uint8Array;
  type: string;
}

export interface SiteImages {
  logo: ImageFile | null;
  photos: ImageFile[];
}

const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

const dataUrl = (image: ImageFile) => `data:${image.type};base64,${base64(image.bytes)}`;

/** Um único index.html com tudo dentro, sem faixa de prévia nem contador. */
export function singleFile(content: SiteContent, images: SiteImages): string {
  return renderSite(content, {
    assets: {
      logo: images.logo ? dataUrl(images.logo) : null,
      photos: images.photos.map(dataUrl),
    },
  });
}

/** index.html mais a pasta de imagens, pronto para Netlify, Vercel ou GitHub Pages. */
export function zipFile(content: SiteContent, images: SiteImages): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  const add = (image: ImageFile, name: string) => {
    const path = `imagens/${name}.${EXTENSION[image.type] ?? "jpg"}`;
    files[path] = image.bytes;
    return path;
  };
  const assets = {
    logo: images.logo ? add(images.logo, "logo") : null,
    photos: images.photos.map((photo, i) => add(photo, `foto-${i + 1}`)),
  };
  files["index.html"] = strToU8(renderSite(content, { assets }));
  return zipSync(files);
}
