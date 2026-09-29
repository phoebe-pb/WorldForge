import { ChangeEvent, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";

import { deleteWorldCover, uploadWorldCover } from "../api/worldCovers";
import { ApiClient, World } from "../types";
import { resizeCoverImage } from "../utils/imageResize";
import { coverStyle, useWorldCoverUrl } from "./WorldCover";

type Props = {
  api: ApiClient;
  world: World;
  canEdit: boolean;
  onWorldUpdated: (world: World) => void;
};

export function WorldCoverSettings({ api, world, canEdit, onWorldUpdated }: Props) {
  const coverUrl = useWorldCoverUrl(world);
  const hasCover = Boolean(world.cover_image_updated_at);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(change: () => Promise<World>) {
    setIsSaving(true);
    setError("");
    try {
      // Keep the caller's role/membership fields; the cover endpoints return the same shape.
      onWorldUpdated({ ...world, ...(await change()) });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update the cover image");
    } finally {
      setIsSaving(false);
    }
  }

  function handleSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void save(async () => uploadWorldCover(api, world.id, await resizeCoverImage(file)));
  }

  return (
    <div className="settings-field world-cover-settings">
      <span>Cover Image</span>
      <div className={`world-cover-settings-preview ${hasCover ? "" : "empty"}`} style={coverStyle(coverUrl)}>
        {!hasCover && <p>No cover image yet.</p>}
      </div>
      {canEdit ? (
        <>
          <p className="settings-help">Shown on world cards. PNG, JPG or WebP; large images are resized automatically.</p>
          <div className="world-cover-settings-actions">
            <button type="button" className="world-primary-outline" disabled={isSaving} onClick={() => inputRef.current?.click()}>
              <ImagePlus size={16} />{isSaving ? "Saving..." : hasCover ? "Change cover" : "Upload cover"}
            </button>
            {hasCover && (
              <button type="button" className="world-cover-remove" disabled={isSaving} onClick={() => void save(() => deleteWorldCover(api, world.id))}>
                <Trash2 size={16} />Remove
              </button>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            data-testid="world-cover-input"
            onChange={handleSelected}
          />
          {error && <p className="world-cover-settings-error" role="alert">{error}</p>}
        </>
      ) : (
        <p className="settings-help">Only owners and co-owners can change the cover image.</p>
      )}
    </div>
  );
}
