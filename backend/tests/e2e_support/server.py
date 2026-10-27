"""Isolated E2E app: real routes/database, deterministic external AI adapters.

Never import this from production. The launcher refuses non-test databases.
No browser API response or application permission/persistence code is mocked.
"""
import asyncio
import hashlib
from io import BytesIO
import os

from PIL import Image

database_url = os.environ.get("DATABASE_URL", "")
if os.environ.get("ENVIRONMENT") != "test" or not database_url.replace("\\", "/").endswith("/tests/e2e.db"):
    raise RuntimeError("E2E adapter stubs require ENVIRONMENT=test and the disposable tests/e2e.db")

from app.ai_assistant import image_provider, providers
from app.main import app


def embed(texts, query=False):
    return [[(byte + 1) / 256 for byte in hashlib.sha256(text.encode()).digest()[:8]] for text in texts]


def generate(context, prompt):
    if "[E2E_FAIL]" in prompt:
        raise providers.ProviderError("Deterministic E2E provider failure. No draft saved.")
    match = providers.LENGTH_CONTROL.search(context)
    length = 120
    if match:
        mode, current, requested = match.groups()
        length = (int(current) if mode == "update" else 0) + (120 if requested == "default" else int(requested))
    words = "Deterministic northern archive draft for browser workflow verification".split()
    return " ".join(words[i % len(words)] for i in range(length))


async def stream_generate(context, prompt):
    if "[E2E_SLOW]" in prompt:
        await asyncio.sleep(5)
    output = generate(context, prompt)
    for offset in range(0, len(output), 80):
        await asyncio.sleep(0.1)
        yield output[offset:offset + 80]


def generate_image(context, request, brief):
    ratio = request.get("aspect_ratio", "1:1")
    width, height = map(int, ratio.split(":"))
    output = BytesIO()
    Image.new("RGB", (width * 32, height * 32), (42, 96, 152)).save(output, format="PNG")
    return output.getvalue(), "image/png"


async def stream_image(request, brief):
    if "[E2E_FAIL]" in request.get("prompt", ""):
        raise providers.ProviderError("Deterministic E2E image provider failure.")
    if "[E2E_SLOW]" in request.get("prompt", ""):
        await asyncio.sleep(5)
    content, mime_type = generate_image({}, request, brief)
    await asyncio.sleep(0.15)
    yield {"type": "preview", "content": content, "mime_type": mime_type}
    await asyncio.sleep(0.15)
    yield {"type": "complete", "content": content, "mime_type": mime_type,
           "generation_metadata": {"image_provider": "deterministic-e2e-stub"}}


providers.embed = embed
providers.generate = generate
providers.stream_generate = stream_generate
image_provider.generate_image = generate_image
image_provider.stream_image = stream_image
