from fastapi import HTTPException, Response, UploadFile


IMAGE_SIGNATURES = {
    "image/png": lambda content: content.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/jpeg": lambda content: content.startswith(b"\xff\xd8\xff"),
    "image/webp": lambda content: content[:4] == b"RIFF" and content[8:12] == b"WEBP",
}


async def read_uploaded_image(file: UploadFile, max_bytes: int, label: str) -> tuple[bytes, str]:
    """Read an upload and check it is a real PNG, JPG or WebP no larger than max_bytes."""
    content = await file.read(max_bytes + 1)
    if not content:
        raise HTTPException(status_code=400, detail="The selected image is empty")
    if len(content) > max_bytes:
        raise HTTPException(status_code=413, detail=f"{label} must be {max_bytes // (1024 * 1024)} MB or smaller")
    mime_type = file.content_type or ""
    matches_signature = IMAGE_SIGNATURES.get(mime_type)
    if not matches_signature or not matches_signature(content):
        raise HTTPException(status_code=400, detail="Only valid PNG, JPG and WebP images are supported")
    return content, mime_type


def versioned_image_response(content: bytes, mime_type: str | None) -> Response:
    # Clients request stored images with ?v=<updated_at>, so a cached copy is never stale.
    return Response(
        content=content,
        media_type=mime_type or "application/octet-stream",
        headers={"Cache-Control": "private, max-age=31536000, immutable"},
    )
