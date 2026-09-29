import { createContext, useContext } from "react";

import { CurrentUserContext } from "./AppTopBar";

/** Object URL of the signed-in user's avatar image, or "" when they have none. */
export const CurrentUserAvatarContext = createContext("");

type Props = {
  className: string;
};

/** The signed-in user's avatar image, falling back to their initial. */
export function UserAvatar({ className }: Props) {
  const currentUser = useContext(CurrentUserContext);
  const avatarUrl = useContext(CurrentUserAvatarContext);
  const initial = (currentUser?.display_name.trim() || "User").charAt(0).toUpperCase();

  return (
    <span className={className} aria-hidden="true">
      {avatarUrl ? <img src={avatarUrl} alt="" /> : initial}
    </span>
  );
}
