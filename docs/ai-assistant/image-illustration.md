# Image illustration

Open **World > AI Assistant > Image Illustration**. Entity Summary continues to use
the existing text component, provider, endpoints and review workflow. The wrapper
keeps both forms mounted after first use, preserving their inputs during mode changes.

1. Select **World cover** (16:9) or **Existing entity**. Images cannot create entities.
2. Describe the scene and select an art style, entity ratio and optional reference entities.
3. Click **Generate image** once. The backend gathers saved settings and sends them
   with your request directly to OpenAI, streaming progress and partial image previews.
   **Stop generation** closes the request and discards the preview without keeping a draft.
4. Review/download the image, then **Save draft**, **Discard draft**, or use the
   role-specific action: editors **Submit proposal**; owners/co-owners
   **Create entity image** (display image and Resources) or **Create world image** (cover).
   **Image details and settings** is collapsed by default and contains the request,
   art style, aspect ratio, image model and supplied source settings.

Missing physical descriptions, clothes, hair or eye color are artistic choices,
so a portrait can be generated without filling every visual field. No intermediate
model judges whether the description is detailed enough. Drawing instructions
prioritize explicit saved facts over contradictory requests and allow reasonable
choices for unspecified details. Review the generated image before applying it.
Older ungenerated drafts require creating a new image draft; they are not migrated automatically.

Personal avatar uploads and entity form uploads use the same crop window; entity
form crops upload only when the entity form is saved.

Only complete generation results persist; **Save draft** explicitly saves the draft
without applying it. Submitted proposals appear in **Pull Request** with an image
preview. Owners/co-owners can approve or reject them. Approval compares only the
target image slot before applying, and repeat approval cannot
create duplicate images. Submitted drafts are locked. Successful direct creation
and approved proposals are removed from the draft list, including approvals that
keep the current image. Records remain stored for provenance, idempotent retries
and Pull Request history/preview. Pending, conflicted, resolved and rejected
proposals stay visible; active panels refresh review status every 15 seconds and
on browser focus or return to visibility. Proposal review metadata stays with the image draft, separately
from text proposals, and requires no additional database columns.

Image proposals adapt to the existing `changed_field_paths`,
`conflicting_field_paths` and `resolve_proposal_conflict` methods. The shared merge
service and relationship handlers remain unchanged. An image
is one atomic field; its revision identifies the displayed resource and image
content. Source settings, schema changes and reference deletions are provenance,
not image conflicts. Concurrent pending proposals are reviewed independently.
An editor's proposal requires resolution if it changes the same display-image field
as the current world and the final images differ. Owners/co-owners save directly
without submitting proposals or checking the draft's previous image. Old resources are kept;
only the selected resource has `is_profile_image` set. Existing entities without
a marked display image show their first resource in the detail card.
Pull Request uses the original review controls and conflict workspace, without
an image-specific merge component or source-change panels. Conflict status is
derived from the live image slot, so resolution is available immediately.
Keeping current approves a no-op; selecting the proposal accepts the illustration.
**Save resolution** records the live revision and the chosen
image, without applying it. **Approve** checks the revision again; another write
returns the proposal to conflict. Arbitrary image IDs and stale resolution requests
are rejected. Resolutions retain the original generation context and record the
reviewed image baseline separately; they never merge image pixels or change source text.
New requests gather context in memory and persist a draft only after a complete image
arrives. Stopping, disconnecting or timing out closes the upstream stream and drops
partial images. A stop also removes a result if it races with the final database commit.
Existing prepared drafts from the direct workflow can use **Retry image** without
preparing context again; stopping a retry deletes that draft. Ordinary provider
failures leave an existing prepared draft available for retry. When both Cloudflare
credentials are configured, a failed GPT request automatically tries Workers AI once.
Stopping or disconnecting cancels the active provider without triggering fallback.

## Configuration

Text summaries keep the existing Gemini provider. The independent image adapter
sends the prepared source settings and image request directly to OpenAI.
Set the following in the root `.env`:

```dotenv
AI_PROVIDER=gemini
AI_GEMINI_MODEL=gemini-3.1-flash-lite
AI_GEMINI_API_KEY=your-gemini-api-key
OPENAI_API_KEY=your-openai-api-key
AI_IMAGE_PROVIDER=openai
AI_IMAGE_MODEL=gpt-image-2.5-flare
CLOUDFLARE_ACCOUNT_ID=your-cloudflare-account-id
CLOUDFLARE_API_TOKEN=your-workers-ai-api-token
AI_IMAGE_FALLBACK_MODEL=@cf/black-forest-labs/flux-1-schnell
```

Image generation uses `OPENAI_API_KEY` with a GPT Image 2 or 2.5 model and does not
require a Gemini key. Local RAG still requires Ollama/EmbeddingGemma.
The OpenAI account needs access and quota for the selected image model.

Cloudflare credentials are optional. When both are set, configuration errors,
provider errors, timeouts, interrupted streams and unusable GPT output trigger one
fallback attempt. No visual brief or text-model call is added. The original
[FLUX.1 schnell model](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/)
has a 2,048-character input limit. The fallback builds its own scene prompt with
field budgets, prioritizing the requested scene, world background and selected
subjects over automatically retrieved scenery. Long fields use locally selected
source excerpts, so the submitted prompt always fits the limit; it does not resend
the full OpenAI instructions or source JSON. The original source snapshot and
OpenAI prompt remain available, and the exact compact fallback prompt is recorded.
Cloudflare output uses the existing center crop and JPEG validation. Draft metadata
records the actual provider, model and fallback prompt. GPT partial previews are
never saved as the fallback result. If both fail, the error identifies both failures.
Each provider has its own `AI_IMAGE_TIMEOUT_SECONDS` budget (180 seconds by default);
with fallback enabled, the overall stream allows twice that budget.

Install the updated `backend/requirements.txt` (including Pillow for image processing).
For a Docker backend, rebuild the image; Compose forwards both providers' credentials.

Restart the backend after changing environment settings. Normal startup creates
the separate `ai_image_drafts` table through `Base.metadata.create_all`; no existing
text-generation table or enum is changed. A manual PostgreSQL migration is also
provided in `backend/migrations/20261008_ai_image_drafts.sql`.

## Context and consistency

Only current authorized world/entity/relationship records are read. Forums,
unapproved proposals and text/image drafts are not canonical sources.

World covers use the world name/background, requested scene, style and 16:9 ratio.
Dedicated hybrid retrieval selects at most two place, building or environment
records, ranked against the scene and world setting. Selected entities contribute
scene-relevant and visual description excerpts rather than full biographies or
attribute dumps. Biography passages and relationships are included only when
explicitly needed by the user's scene. Cover references never automatically expand
their relationship neighbours; fewer than two scenery records are used if fewer
eligible records exist. Type/name matching recognizes English and Chinese scenery
categories. The full authorized source records remain in the private snapshot.

Entity images retain the existing hybrid retrieval: world description, selected
summaries/attributes and direct relationships. The target entity's **complete body**
is mandatory in the image request. Relevant direct neighbors supply background.
Optional retrieval uses a visual query enriched with the target name.

The separate image context defaults to 24,000 UTF-8 bytes, configurable with
`AI_IMAGE_CONTEXT_BYTES`. Oversized mandatory settings fail explicitly instead of
silently truncating the target. For entity images, the shared retrieval's own
mandatory-summary budget still applies before the image-specific body is added.
World covers use the image context budget directly.

The backend composes drawing instructions locally, including the target key,
source roles, saved source records, original user request, art style and ratio.
These inputs are sent directly to OpenAI. The draft retains the exact drawing
prompt and source snapshot for review and retries. There is no Gemini scene
generation, fact-quotation validation or model-generated conflict gate.
Brief descriptions and missing physical traits are allowed. Instructions preserve
explicit saved facts, keep traits attached to their source entity, and allow the
image model to imagine unspecified details. Drawing prompts over 32,000 characters
fail explicitly rather than silently dropping settings. Generated images still
require user review; applying an image never updates written entity settings.

The adapter requests one medium-quality JPEG at the selected aspect ratio:
1:1 uses 1024x1024, 3:4 uses 768x1024, 4:3 uses 1024x768 and 16:9 uses 1536x864.
Provider originals may be up to 10 MB. The backend normalizes the result to the
selected ratio and a longest edge of at most 1,024 pixels, with a 2 MB storage limit.
It requests `stream: true` and up to two partial images. Partial previews are temporary;
the final preview, download and applied image all use the same processed image.

Saved reference snapshots remain usable when references change. Generation and
application do not require regenerating because a reference changed.
Only editor proposals use the shared three-way conflict check during review.
Pull Request conflict labels use the backend result, not overlap between pending proposals.
Application retries are idempotent and cannot duplicate gallery resources.

## Entity Version History

Entity images use the entity's existing **Version History**, version numbers,
comparison view and rollback controls. Applying an AI image or uploading a new
display image records an ordinary `EntityVersion` with the image alongside text.
Rolling back that entity restores both its written settings and its display image;
editors propose the rollback through the original entity Pull Request workflow.
There is no separate Image Version History or AI image rollback endpoint.

Image bytes are retained privately in the existing AI image storage and referenced
by entity snapshots. A version can restore an archived image even if its resource
was removed. Returning to a recorded empty image clears only the display selection
and keeps Resources. Older snapshots without an image field preserve the current
image; images never recorded in a snapshot cannot be reconstructed.
World cover changes use World Activity without a separate image history interface.
Entity Summary uses the original entity version services, compares only the summary
being written, and preserves the current name, type, body, attributes and image.

## Permissions and storage

Owners, co-owners and editors may generate, retain and download their own drafts.
Owners/co-owners may apply covers and entity gallery images. Editors submit images
for review and cannot apply them directly. Viewers cannot use the workflow; private
drafts remain author-only. Owners/co-owners can view submitted proposal images.
Editors see their own proposals only. Access is rechecked after generation.

Processed JPEG bytes stay in private database storage, served through
authenticated routes. Responses containing draft lists do not load image bytes.
Outputs larger than 2 MB are rejected to match the existing cover limit. Applying
an entity image creates an `EntityResource`; applying a cover updates the existing
world cover fields/cache timestamp. Image application preserves entity text;
entity image changes increment the original entity version number. Image commits
write World Activity through the existing recording service. Private image bytes
support the original entity rollback without new database columns.

The image API follows the [OpenAI image generation schema](https://developers.openai.com/api/reference/resources/images/methods/generate).

## Validation

`tests/integration/test_ai_images.py` covers target access, role rules, source/image
conflicts, image history/rollback, failure recovery, idempotency, private assets, world deletion and text
isolation. `tests/unit/test_image_provider.py` covers direct settings preparation,
OpenAI credentials, payload/output handling and image cropping.
All test providers are stubbed; no image quota is consumed.
Frontend component tests cover mode preservation, existing-entity selection,
legacy draft handling, preview-before-apply behavior, permission controls and cover refresh.
