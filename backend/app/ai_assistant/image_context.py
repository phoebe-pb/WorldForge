"""Scene-focused cover references and local excerpts, without a text-model call."""
import json
import re

from .retrieval import GenerationContext, ranked_chunks


ENVIRONMENT = re.compile(
    r"\b(place|location|setting|building|architecture|environment|landscape|region|city|town|village|"
    r"castle|palace|temple|school|forest|mountain|river|lake|ocean|island|desert|terrain|settlement|"
    r"landmark|district|kingdom|continent|country|realm)s?\b|地点|场所|建筑|环境|地形|地理|城市|"
    r"城堡|森林|山脉|河流|湖泊|岛屿|地区|国家|大陆|学院|学校", re.I)
CHARACTER = re.compile(r"\b(character|person|creature|species|organisation|organization)s?\b|人物|角色|生物|种族|组织", re.I)
VISUAL = re.compile(
    r"\b(hair|eye|eyes|skin|wear|wears|wore|clothing|cloak|robe|tall|height|colour|color|stone|"
    r"tower|towers|roof|roofs|sky|light|lighting|weather|snow|mist|water|wood|silver|golden|"
    r"architecture|appearance|landscape|geography|era)\b|外貌|头发|眼睛|身高|服饰|穿着|颜色|"
    r"建筑|塔|天空|光线|天气|雪|雾|河|森林|山|时代", re.I)
BIOGRAPHY = re.compile(r"\b(born|died|childhood|biography|backstory|married|killed|murdered)\b|出生|去世|童年|生平|身世|结婚|杀死", re.I)
HISTORY_REQUEST = re.compile(r"\b(biography|backstory|history|childhood|birth|death|wedding)\b|生平|身世|历史|童年|出生|死亡|婚礼", re.I)
RELATION_REQUEST = re.compile(r"\b(relationship|family|parent|child|siblings?|friends?|rivals?|enemy|enemies|"
                              r"duel|fight|battle|wedding|confront)\b|关系|家人|父母|兄弟|姐妹|朋友|敌人|决斗|战斗|婚礼|对峙", re.I)
STOP_WORDS = {"a", "an", "the", "of", "at", "in", "on", "to", "for", "and", "with", "is", "are",
              "draw", "create", "show", "cover", "world", "image", "illustrate", "our", "my"}


def terms(text):
    result = set(re.findall(r"[a-z0-9]+", text.lower())) - STOP_WORDS
    for word in re.findall(r"[\u3400-\u9fff]+", text):
        result.update(word[i:i + 2] for i in range(max(1, len(word) - 1)))
    return result


def excerpt(text, limit, query="", *, filter_biography=False, visual_only=False):
    """Select original sentences by scene relevance; never invent a summary."""
    text = re.sub(r"\s+", " ", str(text)).strip()
    if limit <= 0:
        return ""
    passages = re.split(r"(?<=[.!?。！？;；])\s*", text)
    wanted = terms(query)
    allow_history = bool(HISTORY_REQUEST.search(query))
    candidates = []
    for i, passage in enumerate(passages):
        if not passage or (filter_biography and BIOGRAPHY.search(passage) and not allow_history):
            continue
        score = len(terms(passage) & wanted)
        if visual_only and not score and not VISUAL.search(passage) and not allow_history:
            continue
        candidates.append((score, i, passage))
    chosen, remaining = [], limit
    for _, i, passage in sorted(candidates, key=lambda item: (-item[0], item[1])):
        if len(passage) <= remaining:
            chosen.append((i, passage))
            remaining -= len(passage) + 1
        elif not chosen:
            chosen.append((i, passage[:max(0, remaining - 1)].rstrip() + "…"))
            break
    return " ".join(passage for _, passage in sorted(chosen))[:limit]


def scene_record(record, prompt, *, environment=False):
    value = {field: record[field] for field in ("name", "type") if record.get(field)}
    parts = [record.get("summary", ""), record.get("body", "")]
    parts.extend(f"{key}: {val}." for key, val in record.get("attributes", {}).items() if val)
    description = excerpt(" ".join(parts), 700, prompt, filter_biography=True, visual_only=not environment)
    if description:
        value["description"] = description
    return value


def cover_context(namespace, records, prompt, selected, budget, *, query=None):
    supplied = {"world": records["world"]}
    origins = {"world": "world"}
    for item in selected:
        key = f"entity:{item}"
        supplied[key] = scene_record(records[key], prompt, environment=bool(ENVIRONMENT.search(records[key].get("type", ""))))
        origins[key] = "selected"

    # Only scenery is eligible for automatic references. Characters never enter
    # through semantic similarity, and references do not expand their neighbours.
    candidates = {}
    for key, record in records.items():
        if not key.startswith("entity:") or key in supplied:
            continue
        kind = record.get("type", "")
        if CHARACTER.search(kind) or not ENVIRONMENT.search(kind + " " + record["name"]):
            continue
        candidates[key] = scene_record(record, prompt, environment=True)
    ranked = ranked_chunks(namespace + ":cover", candidates, query or prompt) if candidates else []
    for chunk in ranked:
        if chunk.source in supplied:
            continue
        supplied[chunk.source] = candidates[chunk.source]
        origins[chunk.source] = "retrieved"
        if sum(origin == "retrieved" for origin in origins.values()) == 2:
            break

    # Add relationships only when the requested scene actually calls for them.
    mentioned = {key.split(":", 1)[1] for key, record in records.items()
                 if key.startswith("entity:") and record["name"].casefold() in prompt.casefold()}
    subjects = set(selected) | mentioned
    for key, record in records.items():
        if not key.startswith("relationship:"):
            continue
        endpoints = {record["source_id"], record["target_id"]}
        named_edge = bool(terms(record["name"]) & terms(prompt))
        if not endpoints & subjects or not (named_edge or (endpoints <= subjects and RELATION_REQUEST.search(prompt))):
            continue
        supplied[key] = {field: record[field] for field in ("name", "source_name", "target_name")}
        supplied[key]["description"] = excerpt(record.get("description", ""), 350, prompt)
        origins[key] = "selected_relationship"

    if len(json.dumps(supplied, ensure_ascii=False).encode()) > budget:
        raise ValueError("The world background and selected scene descriptions exceed the illustration context limit. Shorten the world background or select fewer references.")
    return GenerationContext({key: records[key] for key in supplied}, supplied, origins)
