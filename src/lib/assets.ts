import type { LibraryAsset } from "../types/project";

export function filterLibraryAssets(assets: LibraryAsset[], query: string): LibraryAsset[] {
  const term = query.trim().toLowerCase();
  if (!term) return assets;

  return assets.filter((asset) => {
    if (asset.name.toLowerCase().includes(term) || asset.kind.includes(term)) return true;
    return asset.kind === "object" && asset.object.kind.includes(term);
  });
}
