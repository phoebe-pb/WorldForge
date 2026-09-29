import { ApiClient, CurrentUser, UserProfileSummary } from "../types";

export function getUserProfile(api: ApiClient) {
  return api<UserProfileSummary>("/auth/me/profile");
}

export function updateUserProfile(api: ApiClient, payload: { display_name?: string; bio?: string }) {
  return api<CurrentUser>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function changePassword(api: ApiClient, payload: { current_password: string; new_password: string }) {
  return api<null>("/auth/me/password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function uploadAvatar(api: ApiClient, image: Blob) {
  const form = new FormData();
  form.append("file", image, "avatar");
  return api<CurrentUser>("/auth/me/avatar", { method: "PUT", body: form });
}

export function deleteAvatar(api: ApiClient) {
  return api<CurrentUser>("/auth/me/avatar", { method: "DELETE" });
}

export function avatarPath(avatarUpdatedAt: string) {
  return `/auth/me/avatar?v=${encodeURIComponent(avatarUpdatedAt)}`;
}
