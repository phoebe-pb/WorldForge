"""Record chunks, bounded in-process incremental index, hybrid exact retrieval."""
from collections import OrderedDict
from dataclasses import dataclass
import hashlib
import json
import re
from threading import RLock

from . import providers
from .config import settings


def fingerprint(value) -> str:
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


@dataclass
class Chunk:
    key: str
    source: str
    text: str


def chunks(records: dict) -> list[Chunk]:
    result = []
    for source, record in sorted(records.items()):
        # Conservative UTF-8 byte cap also bounds byte-fallback tokenizer inputs.
        header = json.dumps({"source": source, "name": record.get("name", "")}, ensure_ascii=False)
        if len(header.encode()) > 600:
            header = json.dumps({"source": source})
        fields = {key: value for key, value in record.items() if key not in {"schema", "version", "entity_type_id"}}
        paragraphs = []
        for field, value in fields.items():
            value = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, sort_keys=True)
            for paragraph in re.split(r"\n\s*\n", value):
                paragraphs.append(f"{field}: {paragraph}")
        parts, current = [], ""
        for paragraph in paragraphs:
            if current and len((current + "\n" + paragraph).encode()) > 1200:
                parts.append(current)
                current = ""
            # Oversized paragraphs split at a nearby sentence/word boundary.
            while len(paragraph.encode()) > 1200:
                end, size = 0, 0
                for char in paragraph:
                    if size + len(char.encode()) > 1200:
                        break
                    size += len(char.encode())
                    end += 1
                boundary = max(paragraph.rfind(". ", 0, end), paragraph.rfind(" ", 0, end))
                if boundary > end // 2:
                    end = boundary + 1
                parts.append(paragraph[:end])
                # Small overlap only within the same long field/paragraph.
                overlap = paragraph[:end][-30:]
                paragraph = overlap + paragraph[end:]
            current = current + "\n" + paragraph if current else paragraph
        if current:
            parts.append(current)
        for i, part in enumerate(parts):
            value = header + "\n" + part
            result.append(Chunk(fingerprint([source, i, value]), source, value))
    return result


class Index:
    """Only cache vectors; every request reconstructs current authorised records."""
    def __init__(self):
        self.worlds = OrderedDict()
        self.lock = RLock()

    def sync(self, namespace: str, records: dict):
        current = chunks(records)
        with self.lock:
            key = (namespace, settings.embedding_model)
            previous = self.worlds.get(key, {})
            missing = [chunk for chunk in current if chunk.key not in previous]
            updated = dict(previous)
            for start in range(0, len(missing), 16):
                batch = missing[start:start + 16]
                for chunk, vector in zip(batch, providers.embed([c.text for c in batch])):
                    updated[chunk.key] = vector
            # Publish only once the entire update succeeds. Deleted chunks disappear.
            vectors = {chunk.key: updated[chunk.key] for chunk in current}
            self.worlds[key] = vectors
            self.worlds.move_to_end(key)
            while len(self.worlds) > 8:
                self.worlds.popitem(last=False)
            return current, vectors


index = Index()


@dataclass
class GenerationContext:
    # Full records are private freshness snapshots; supplied contains exactly what
    # the model and the references UI receive.
    records: dict
    supplied: dict
    origins: dict[str, str]


def ranked_chunks(namespace: str, records: dict, prompt: str):
    """Rank current authorised passages without choosing or expanding records."""
    current, vectors = index.sync(namespace, records)
    query = providers.embed([prompt], query=True)[0]
    terms = set(re.findall(r"\w+", prompt.lower()))
    lexical = sorted(current, key=lambda c: len(terms & set(re.findall(r"\w+", c.text.lower()))), reverse=True)
    lexical = [c for c in lexical if terms & set(re.findall(r"\w+", c.text.lower()))][:20]
    semantic = sorted(current, key=lambda c: sum(a*b for a, b in zip(query, vectors[c.key])), reverse=True)[:20]
    scores = {}
    for ranking in (lexical, semantic):
        for rank, chunk in enumerate(ranking, 1):
            scores[chunk.key] = scores.get(chunk.key, 0) + 1 / (60 + rank)
    return sorted([c for c in current if c.key in scores], key=lambda c: scores[c.key], reverse=True)


def compact_retrieve(namespace: str, records: dict, prompt: str, selected: list[str]):
    ranked = ranked_chunks(namespace, records, prompt)
    supplied = {"world": records["world"]}
    origins = {"world": "world"}

    def core(key):
        record = records[key]
        return {field: record[field] for field in ("name", "type", "summary", "attributes") if record.get(field)}

    def edge(key):
        record = records[key]
        return {field: record[field] for field in ("name", "source_name", "target_name", "description") if record.get(field)}

    def size(value):
        # Byte budget is deliberately conservative for multilingual inputs; this
        # is not an exact model-token count. Metadata keys never enter the prompt.
        return len(json.dumps(list(value.values()), ensure_ascii=False, separators=(",", ":")).encode("utf-8"))

    for item in selected:
        key = f"entity:{item}"
        supplied[key] = core(key)
        origins[key] = "selected"
    for key, record in records.items():
        if key.startswith("relationship:") and (record["source_id"] in selected or record["target_id"] in selected):
            supplied[key] = edge(key)
            origins[key] = "selected_relationship"
    if size(supplied) > settings.context_chars:
        raise ValueError("Core world setting, selected summaries or direct relationships exceed the context budget. Select fewer references or shorten the source summaries; required facts were not truncated.")

    def add(key, value):
        proposed = {**supplied, key: value}
        if size(proposed) <= settings.context_chars:
            supplied.update(proposed)
            origins.setdefault(key, "retrieved")
            return True
        return False

    # Retrieve passages rather than expanding every hit into a full record.
    # Selected summaries/attributes are complete; long bodies are excerpts.
    extras = set()
    for chunk in ranked:
        key = chunk.source
        if key == "world":
            continue
        if key.startswith("relationship:"):
            if key not in supplied and len(extras) < 4 and add(key, edge(key)):
                extras.add(key)
            continue
        if key not in supplied and len(extras) >= 4:
            continue
        record = records[key]
        value = dict(supplied.get(key, {field: record[field] for field in ("name", "type") if record.get(field)}))
        excerpts = list(value.get("excerpts", []))
        if len(excerpts) >= 2:
            continue
        passage = chunk.text.split("\n", 1)[-1]
        if passage not in excerpts:
            value["excerpts"] = [*excerpts, passage]
            if add(key, value) and key not in {f"entity:{item}" for item in selected}:
                extras.add(key)
    return GenerationContext({key: records[key] for key in supplied}, supplied, origins)


def retrieve(namespace: str, records: dict, prompt: str, selected: list[str]):
    mandatory = ["world", *[f"entity:{item}" for item in selected]]
    if len(json.dumps({key: records[key] for key in mandatory}, ensure_ascii=False)) > settings.context_chars:
        raise ValueError("Selected context is too large. Select fewer or smaller entities.")
    current, vectors = index.sync(namespace, records)
    query = providers.embed([prompt], query=True)[0]
    terms = set(re.findall(r"\w+", prompt.lower()))
    lexical = sorted(current, key=lambda c: len(terms & set(re.findall(r"\w+", c.text.lower()))), reverse=True)
    lexical = [c for c in lexical if terms & set(re.findall(r"\w+", c.text.lower()))][:20]
    semantic = sorted(current, key=lambda c: sum(a*b for a, b in zip(query, vectors[c.key])), reverse=True)[:20]
    scores = {}
    for ranking in (lexical, semantic):
        for rank, chunk in enumerate(ranking, 1):
            scores[chunk.source] = scores.get(chunk.source, 0) + 1 / (60 + rank)
    chosen = {key: records[key] for key in mandatory}

    def add(keys):
        proposed = {**chosen, **{key: records[key] for key in keys if key in records}}
        if len(json.dumps(proposed, ensure_ascii=False)) <= settings.context_chars:
            chosen.update(proposed)

    ranked = sorted(scores, key=scores.get, reverse=True)
    seeds = set(mandatory + ranked[:6])
    # Graph expansion before optional lower-ranked hits, including both endpoints.
    for key, record in records.items():
        if key.startswith("relationship:") and (key in seeds or f"entity:{record['source_id']}" in seeds or f"entity:{record['target_id']}" in seeds):
            add([key, f"entity:{record['source_id']}", f"entity:{record['target_id']}"])
    for key in ranked[:10]:
        if key.startswith("relationship:"):
            add([key, f"entity:{records[key]['source_id']}", f"entity:{records[key]['target_id']}"])
        else:
            add([key])
    return chosen
