import { createContext, useContext, useEffect, useState } from "react";

import { CurrentUserContext } from "./AppTopBar";

export const CurrentUserAvatarContext = createContext("");
export const UserAvatarLoaderContext = createContext<((path: string) => Promise<Blob>) | null>(null);

type Props = {
  className?: string;
  user?: { display_name: string; avatar_url?: string | null };
  size?: "small" | "medium" | "large";
};

/** Explicit authors never inherit the signed-in user's photo. */
export function UserAvatar({ className = "", user, size }: Props) {
  const currentUser = useContext(CurrentUserContext);
  const currentAvatarUrl = useContext(CurrentUserAvatarContext);
  const loadAvatar = useContext(UserAvatarLoaderContext);
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState("");
  const path = user?.avatar_url ?? "";

  useEffect(() => {
    if (!path.startsWith("/") || !loadAvatar) return;
    let active = true;
    let objectUrl = "";
    void loadAvatar(path).then(blob => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setLoaded({ path, url: objectUrl });
    }).catch(() => { /* Keep initials when the photo is unavailable. */ });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, loadAvatar]);

  const source = user
    ? path.startsWith("/") ? loaded?.path === path ? loaded.url : "" : path
    : currentAvatarUrl;
  const initial = (user ? user.display_name.trim() : currentUser?.display_name.trim())?.charAt(0).toUpperCase() || "U";
  const pixels = size ? { small: 28, medium: 36, large: 88 }[size] : className ? undefined : 28;

  return <span className={`user-avatar ${className}`} style={pixels ? { width: pixels, height: pixels } : undefined} aria-hidden="true">
    {source && source !== failedUrl ? <img src={source} alt="" onError={() => setFailedUrl(source)}/> : initial}
  </span>;
}
