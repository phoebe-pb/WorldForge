import { createContext, CSSProperties, ReactNode, useContext, useEffect, useState } from "react";

import { World } from "../types";

/** Resolves a world's cover to an object URL; App caches results per cover version. */
export type WorldCoverLoader = (worldId: string, coverUpdatedAt: string) => Promise<string>;

export const WorldCoverLoaderContext = createContext<WorldCoverLoader | null>(null);

/** Object URL of the world's uploaded cover, or "" while loading or when it has none. */
export function useWorldCoverUrl(world: Pick<World, "id" | "cover_image_updated_at"> | null | undefined) {
  const loadCover = useContext(WorldCoverLoaderContext);
  const worldId = world?.id;
  const version = world?.cover_image_updated_at ?? null;
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!loadCover || !worldId || !version) {
      setUrl("");
      return;
    }
    let cancelled = false;
    loadCover(worldId, version)
      .then((objectUrl) => {
        if (!cancelled) setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [loadCover, worldId, version]);

  return url;
}

/** Inline style that swaps a placeholder cover background for the uploaded image. */
export function coverStyle(url: string): CSSProperties | undefined {
  return url
    ? { backgroundImage: `url("${url}")`, backgroundPosition: "center", backgroundSize: "cover" }
    : undefined;
}

type WorldCoverImageProps = {
  world: Pick<World, "id" | "cover_image_updated_at">;
  className: string;
  children?: ReactNode;
};

/** A placeholder cover block that shows the world's uploaded cover once it loads. */
export function WorldCoverImage({ world, className, children }: WorldCoverImageProps) {
  const url = useWorldCoverUrl(world);
  return <div className={className} style={coverStyle(url)}>{children}</div>;
}
