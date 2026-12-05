import { Asset, uid } from "./types";

const MAX_ASSET_BYTES = 250 * 1024 * 1024;

export type AssetKind = "video" | "audio" | "image";

export function kindForFile(file: File): AssetKind | null {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("image/")) return "image";
  return null;
}

export function assetError(file: File): string | null {
  if (file.size > MAX_ASSET_BYTES) return "Yeh file bahut bhari hai — 250MB tak try karo.";
  if (!kindForFile(file)) return "Sirf video, audio ya image chalegi (mp4, mov, mp3, wav, jpg, png).";
  return null;
}

export function addAsset(file: File): Asset {
  const kind = kindForFile(file);
  if (!kind) throw new Error("BAD_TYPE");
  if (file.size > MAX_ASSET_BYTES) throw new Error("FILE_TOO_LARGE");
  return {
    id: uid("a"),
    kind,
    name: file.name,
    url: URL.createObjectURL(file),
    size: file.size,
  };
}

export function releaseAsset(asset: Asset) {
  URL.revokeObjectURL(asset.url);
}
