"""Refresh designed scenarios and execution status from recorded native results."""
import ast
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EVIDENCE = ROOT / "docs/testing/evidence"
PATH = EVIDENCE / "traceability.json"
AI = "backend/tests/integration/test_ai_acceptance_contracts.py"
WORLD = "backend/tests/integration/test_world_creation_acceptance.py"

# Case IDs are scenario groups, not additional tests to add to suite totals.
ADDITIONS = [
    ("TC-E8-02-TYPE", "US-E8-02", "Abnormal", AI, "test_word_count_requires_a_json_positive_integer",
     "Submit true, false, string 1 and floating-point 1.0 as requested_words to JSON and streaming endpoints.",
     "422 identifies requested_words; provider is not called; no draft retained.", ["AC-E8-02-05"]),
    ("TC-E8-01-PROMPT", "US-E8-01", "Boundary", AI, "test_summary_prompt_limits_do_not_mutate_world",
     "Submit prompt lengths 0, 1, 4000 and 4001 through both generation transports.",
     "1/4000 produce drafts only; 0/4001 fail validation; streaming reports status, sources, delta and done; no canonical entity created.", ["AC-E8-01-01", "AC-E8-01-04"]),
    ("TC-E8-04-REGENERATE", "US-E8-04", "Normal", AI, "test_regeneration_preserves_previous_private_draft",
     "Generate twice with revised prompts; a Co-owner lists drafts; author discards only the second draft.",
     "Distinct drafts initially remain available to their author; other member sees none; first draft survives discard; world stays unchanged.", ["AC-E8-04-01", "AC-E8-04-07"]),
    ("TC-E8-03-DEFAULT", "US-E8-03", "Normal", AI, "test_image_defaults_match_selected_target",
     "Prepare cover and existing-entity image requests without style or aspect_ratio.",
     "Painterly defaults; cover 16:9, entity 1:1; prepared draft has no image and has not been applied.", ["AC-E8-03-01", "AC-E8-03-02"]),
    ("TC-E8-03-INVALID", "US-E8-03", "Abnormal", AI, "test_invalid_cover_settings_create_no_draft",
     "Prepare a cover with blank prompt, unsupported style, non-16:9 ratio, or six reference IDs.",
     "422 before preparing any image draft.", ["AC-E8-03-01", "AC-E8-03-03"]),
    ("TC-E8-01-COMPLETE", "US-E8-01", "Abnormal", AI, "test_incomplete_cloud_response_is_not_retained",
     "Real synchronous Gemini adapter receives mocked HTTP candidates with MAX_TOKENS, SAFETY or absent finish reason.",
     "503 explains unfinished generation; no editable draft or canonical entity is retained.", ["AC-E8-01-01"]),
    ("TC-E2-01-DESCRIPTION", "US-E2-01", "Abnormal", WORLD, "test_missing_world_description_is_rejected_without_creation",
     "Submit world creation with missing, empty or whitespace-only Description.",
     "422 identifies Description; no World or owner membership is created.", ["AC-E2-01-02"]),
    ("TC-E2-01-MINIMUM", "US-E2-01", "Boundary", WORLD, "test_minimum_description_creates_owned_world",
     "Submit a valid Name with a one-character Description.",
     "201 preserves Description and assigns Owner role.", ["AC-E2-01-01"]),
    ("TC-E8-01-STOP-UI", "US-E8-01", "Abnormal", "frontend/tests/components/AssistantPanel.test.tsx", "stops generation from the Stop button",
     "Receive partial summary text, then stop the pending stream.",
     "Signal aborted; preview remains incomplete; no editable summary, Save button, saved draft, save call or adoption call.", ["AC-E8-01-05"]),
    ("TC-E8-03-STOP-UI", "US-E8-03", "Abnormal", "frontend/tests/components/ImageAssistantPanel.test.tsx", "discards the streamed preview and keeps no draft when stopped",
     "Receive an image preview, then stop generation.",
     "Preview removed, no saved draft, Save unavailable, prompt preserved for retry.", ["AC-E8-03-04"]),
]


def main():
    data = json.loads(PATH.read_text(encoding="utf-8"))
    by_id = {case["id"]: case for case in data["cases"]}
    by_id["TC-E4-01-B"]["selector"] = "test_relationship_label_accepts_exact_maximum_and_rejects_one_more_character"
    by_id["TC-E3-04-A"]["source_selector"] = "does not report deletion as successful when %s"
    for case_id, story, kind, path, selector, steps, expected, ac_ids in ADDITIONS:
        case = by_id.get(case_id)
        if case is None:
            case = {"id": case_id}
            data["cases"].append(case)
        case.update(story=story, kind=kind, path=path, selector=selector, steps=steps,
                    expected=expected, mapping="Specific partial AC assertions; see scope notes", acceptance_criteria=ac_ids)
        for ac in data["acceptance_criteria"]:
            if ac["id"] in ac_ids and case_id not in ac["cases"]:
                ac["cases"].append(case_id)
    summary_path = EVIDENCE / "2026-10-13-ai/after/summary.json"
    if summary_path.exists():
        summary = json.loads(summary_path.read_text(encoding="utf-8"))
        outcomes = {case["id"]: case for case in summary["cases"]}
        for case in data["cases"]:
            result = outcomes.get(case["id"])
            if result:
                case["execution_count"] = sum(result["results"].values())
                case["execution_status"] = "Passed" if result["status"] == "passed" else "Review required"
                case["actual"] = f"{case['execution_count']} matching native result(s): {case['execution_status']}. Whole-AC acceptance is not inferred."
    for case in data["cases"]:
        text = (ROOT / case["path"]).read_text(encoding="utf-8")
        if case["path"].endswith(".py"):
            function = next(node for node in ast.walk(ast.parse(text))
                            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == case["selector"])
            case["line"] = function.lineno
        else:
            case["line"] = next((number for number, line in enumerate(text.splitlines(), 1) if case.get("source_selector", case["selector"]) in line), case.get("line", 1))
    for ac in data["acceptance_criteria"]:
        if ac["id"] == "AC-E2-01-02":
            ac["status"] = "Missing/blank Name and missing/empty/whitespace Description rejection are exercised; Description API gap fixed in de49337."
        if ac["id"] == "AC-E8-02-05":
            ac["status"] = "UI rejects 0/-1/1.5; API also rejects nonnumeric and non-integer JSON types before provider execution. Browser-native validation-message appearance is not independently checked."
        ac["status"] = ac["status"].replace("a separately approved provider-quality run", "a separate live-provider quality evaluation")
    data["baseline"] = "de49337 plus strengthened summary Stop assertions and corrected browser fixtures; source hashes in 2026-10-13-ai/after/summary.json"
    data["execution_evidence"] = "2026-10-13-ai/after/summary.json"
    # Preserve the explicit 20 October assertion audit when refreshing native counts.
    # A story-level scenario must not be reattached to every AC in that story.
    audit_path = EVIDENCE / "ac-evidence-map.json"
    if audit_path.exists():
        audit = json.loads(audit_path.read_text(encoding="utf-8"))
        assert set(audit) == {ac["key"] for ac in data["acceptance_criteria"]}
        for ac in data["acceptance_criteria"]:
            reviewed = audit[ac["key"]]
            outcomes = {(e["path"], e["name"]) for e in reviewed["evidence"]}
            ac["cases"] = [case["id"] for case in data["cases"]
                           if any((e["path"], e["name"]) in outcomes
                                  for e in case.get("execution_evidence", []))]
            ac["evidence"] = reviewed["evidence"]
            ac["coverage_assessment"] = reviewed["assessment"]
            ac["status"] = reviewed["scope"] + (
                " Remaining check: " + reviewed["follow_up"] if reviewed["follow_up"] else "")
        for case in data["cases"]:
            linked = [ac for ac in data["acceptance_criteria"] if case["id"] in ac["cases"]]
            case["acceptance_criteria"] = list(dict.fromkeys(ac["id"] for ac in linked))
            case["acceptance_criteria_keys"] = [ac["key"] for ac in linked]
            case["actual"] = (
                f"Recorded 2026-10-13: {case.get('execution_count', 0)} matching native result(s). "
                "See exact names and outcomes in Test-Evidence; no whole-AC acceptance inferred.")
    PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Updated {len(data['stories'])} stories, {len(data['acceptance_criteria'])} AC entries, {len(data['cases'])} scenario groups.")


if __name__ == "__main__":
    main()
