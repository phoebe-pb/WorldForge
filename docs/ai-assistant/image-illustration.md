# Image illustration

Open **World > AI Assistant > Image Illustration**. Entity Summary continues to use
the existing text component, provider, endpoints and review workflow. The wrapper
keeps both forms mounted after first use, preserving their inputs during mode changes.

1. Select **World cover** (16:9) or **Existing entity**. Images cannot create entities.
2. Describe the scene and select an art style, entity ratio and optional reference entities.
3. Click **Generate image** once. The app prepares grounded visual context and then
   generates the image automatically. Progress covers both stages.
4. Review/download the image, then **Save draft**, **Discard draft**, or use the
   role-specific action: editors **Submit proposal**; owners/co-owners
   **Create entity image** (display image and Resources) or **Create world image** (cover).
   **Image details and settings** is collapsed by default and contains the scene,
   saved-fact quotes, artistic choices and supplied sources.

Missing physical descriptions, clothes, hair or eye color are artistic choices,
so a portrait can be generated without filling every visual field. Only an explicit
contradiction with a saved fact blocks generation. Adjust the request and generate
again to resolve a real conflict. **Recheck and generate** also regenerates context
for an older draft that incorrectly classified missing details as a conflict.

Personal avatar uploads and entity form uploads use the same crop window; entity
form crops upload only when the entity form is saved.

Generation results persist for recovery; **Save draft** explicitly saves the draft
without applying it. Submitted proposals appear in **Pull Request** with an image
preview. Owners/co-owners can approve or reject them. Approval compares saved source
settings and the current world cover before applying, and repeat approval cannot
create duplicate images. Submitted drafts are locked. Successful direct creation
and approved proposals are removed from the draft list, including approvals that
keep the current image. Records remain stored for provenance, idempotent retries
and Pull Request history/preview. Pending, conflicted, resolved and rejected
proposals stay visible; active panels refresh review status every 15 seconds and
on browser focus or return to visibility. Proposal review metadata stays with the image draft, separately
from text proposals, and requires no additional database columns.

Image proposals adapt to the existing `changed_field_paths`,
`conflicting_field_paths` and `resolve_proposal_conflict` methods without changing
the version-control services or the existing text/relationship handlers. An image
is one atomic field; its revision includes saved source settings and, for a world
cover, the existing cover timestamp. Entity image revisions also include current
display-image resource IDs. Replacing the same entity display image requires
resolution if another image was applied in the meantime. Old resources are kept;
only the selected resource has `is_profile_image` set. Existing entities without
a marked display image show their first resource in the detail card.
Owners/co-owners compare the base, current state and proposal image in Pull Request.
**Use current** approves a no-op; **Use proposal** accepts the illustration against
the current settings. **Save resolution** records the live revision and the chosen
image, without applying it. **Approve** checks the revision again; another write
returns the proposal to conflict. Arbitrary image IDs and stale resolution requests
are rejected. Resolutions retain the original generation context and record the
reviewed context separately; they never merge image pixels or change source text.
A failed generation retains the context for **Retry image**, without preparing it again.
A running generation can finish
after the browser leaves the panel; revisit the image drafts to see the result.
Interrupted requests recover for retry after the provider timeout plus 30 seconds.
Gemini context requests rejected with HTTP 502/503/504 retry at most twice with
short backoff using the same model and the remaining request time budget.
Error messages identify the failed stage (Ollama retrieval, Gemini context or
OpenAI image generation). No automatic provider fallback or image regeneration
occurs. Use **Retry image** for a failed OpenAI request.

## Configuration

Text summaries keep the existing Gemini provider. The independent image adapter
uses Gemini for grounded visual briefs and OpenAI for images.
Set the following in the root `.env`:

```dotenv
AI_PROVIDER=gemini
AI_GEMINI_MODEL=gemini-3.1-flash-lite
AI_GEMINI_API_KEY=your-gemini-api-key
OPENAI_API_KEY=your-openai-api-key
AI_IMAGE_PROVIDER=openai
AI_IMAGE_MODEL=gpt-image-2.5-flare
AI_IMAGE_BRIEF_MODEL=gemini-3.1-flash-lite
```

Image generation uses `OPENAI_API_KEY` with a GPT Image 2 or 2.5 model; it does not
fall back to Gemini. The brief model uses `AI_GEMINI_API_KEY`, independently of the
text provider selection. Local RAG still requires Ollama/EmbeddingGemma.
The OpenAI account needs access and quota for the selected image model.

Install the updated `backend/requirements.txt` (including Pillow for image processing).
For a Docker backend, rebuild the image; Compose forwards both providers' credentials.

Restart the backend after changing environment settings. Normal startup creates
the separate `ai_image_drafts` table through `Base.metadata.create_all`; no existing
text-generation table or enum is changed. A manual PostgreSQL migration is also
provided in `backend/migrations/20261008_ai_image_drafts.sql`.

## Context and consistency

Only current authorized world/entity/relationship records are read. Forums,
unapproved proposals and text/image drafts are not canonical sources. World
description, selected summaries/attributes and direct relationships reuse the
existing hybrid retrieval. The target entity's **complete body** is mandatory
in the visual brief request. Relevant direct neighbors supply background.
Optional retrieval uses a visual query enriched with the target name.

The separate image context defaults to 24,000 UTF-8 bytes, configurable with
`AI_IMAGE_CONTEXT_BYTES`. Oversized mandatory settings fail explicitly instead of
silently truncating the target. The shared retrieval's own mandatory-summary budget
still applies before the image-specific body is added.

Established-fact quotes must match an actual supplied field; unsupported quotes
reject the brief. Gemini receives the canonical records and composes a self-contained
English scene (up to 6,000 characters), translating non-English visual facts.
OpenAI receives that scene, target name, art style and composition instructions.
Raw records and the original request are not sent to OpenAI. Drawing prompts over
32,000 characters fail instead of being silently truncated.
If required constraints cannot fit, the provider reports a context-length error.
Missing-detail concerns are normalized to artistic choices. A blocking conflict
must cite both an exact saved-fact quotation from an authorized source and an exact
quotation of the incompatible requested change from the user's prompt.
These evidence checks do not certify that the scene includes every fact or that
the generated image follows it: review the image and open its details when useful.
Creative choices never update written entity settings.

The adapter requests one medium-quality JPEG at the selected aspect ratio:
1:1 uses 1024x1024, 3:4 uses 768x1024, 4:3 uses 1024x768 and 16:9 uses 1536x864.
Provider originals may be up to 10 MB. The backend normalizes the result to the
selected ratio and a longest edge of at most 1,024 pixels, with a 2 MB storage limit.
The preview, download and applied image all use the same processed image.

Full snapshots detect source changes before generation and application. Images
generated while sources change can be retained/downloaded. Direct application is
blocked; submitted proposals can use explicit owner/co-owner conflict resolution.
Cover and entity display-image application check that the previous image has not changed.
Application retries are idempotent and cannot duplicate gallery resources.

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
world cover fields/cache timestamp. Neither action changes entity text or its
version number. Existing image upload flows do not provide content-version rollback.

The image API follows the [OpenAI image generation schema](https://developers.openai.com/api/reference/resources/images/methods/generate).

## Validation

`tests/integration/test_ai_images.py` covers target access, role rules, source/image
freshness, failure recovery, idempotency, private assets, world deletion and text
isolation. `tests/unit/test_image_provider.py` validates grounded facts, separate
provider credentials, OpenAI payload/output handling and image cropping.
All test providers are stubbed; no image quota is consumed.
Frontend component tests cover mode preservation, existing-entity selection,
conflicts, preview-before-apply behavior, permission controls and cover refresh.
