"""Build reviewable evidence from native reports; never infer unexecuted passes.

Run from repository root after copying native reports into a stage directory:
python docs/testing/summarize_execution.py docs/testing/evidence/2026-10-13-ai/after
"""
import argparse
import ast
from collections import Counter
import hashlib
import json
from importlib.metadata import version
from pathlib import Path
import platform
import sqlite3
import subprocess
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def backend_results(path):
    results = []
    for case in ET.parse(path).iter("testcase"):
        status = "failed" if case.find("failure") is not None else "error" if case.find("error") is not None else "skipped" if case.find("skipped") is not None else "passed"
        classname = case.attrib.get("classname", "")
        results.append({"path": "backend/" + classname.replace(".", "/") + ".py",
                        "name": case.attrib["name"], "status": status,
                        "layer": "backend_unit" if ".unit." in classname else "backend_integration"})
    return results


def frontend_results(path):
    data = read_json(path)
    results = []
    for suite in data["testResults"]:
        relative = Path(suite["name"]).resolve().relative_to(ROOT).as_posix()
        for case in suite["assertionResults"]:
            results.append({"path": relative, "name": case["fullName"], "status": case["status"],
                            "layer": "frontend_unit" if "/unit/" in relative else "frontend_components"})
    return results, {"success": data["success"], "failed_suites": data["numFailedTestSuites"],
                     "runtime_errors": data.get("numRuntimeErrorTestSuites", 0)}


def e2e_results(path):
    data = read_json(path)
    results = []

    def visit(suites):
        for suite in suites:
            for spec in suite.get("specs", []):
                for test in spec["tests"]:
                    outcomes = test.get("results", [])
                    status = outcomes[-1]["status"] if outcomes else "not-executed"
                    results.append({"path": "frontend/tests/e2e/" + spec["file"],
                                    "name": spec["title"], "status": status,
                                    "layer": "chromium_e2e", "attempts": len(outcomes)})
            visit(suite.get("suites", []))

    visit(data["suites"])
    return results, data.get("stats", {})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", type=Path)
    args = parser.parse_args()
    stage = args.stage.resolve()
    results = backend_results(stage / "backend.xml")
    initial_backend_counts = dict(Counter(result["status"] for result in results))
    rerun_path = stage / "backend-rerun.xml"
    reruns = backend_results(rerun_path) if rerun_path.exists() else []
    # Retain the original result beside its explicit rerun rather than hiding it.
    for rerun in reruns:
        original = next(result for result in results if (result["path"], result["name"]) == (rerun["path"], rerun["name"]))
        original["initial_status"] = original["status"]
        original["status"] = rerun["status"]
        original["rerun_report"] = "backend-rerun.xml"
    frontend, frontend_health = frontend_results(stage / "frontend.json")
    browser, browser_stats = e2e_results(stage / "e2e.json")
    results += frontend + browser
    layers = {}
    for result in results:
        counts = layers.setdefault(result["layer"], Counter())
        counts[result["status"]] += 1
    backend_coverage = read_json(stage / "backend-coverage.json")["totals"]
    frontend_coverage = read_json(stage / "frontend-coverage.json")["total"]
    traceability = read_json(ROOT / "docs/testing/evidence/traceability.json")
    mapping = []
    for case in traceability["cases"]:
        source = ROOT / case["path"]
        source_text = source.read_text(encoding="utf-8")
        selector = case["selector"]
        matches = [result for result in results if result["path"] == case["path"] and
                   (result["name"].split("[")[0] == selector if source.suffix == ".py" else selector in result["name"])]
        if source.suffix == ".py":
            function = next((node for node in ast.walk(ast.parse(source_text))
                             if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == selector), None)
            exists = function is not None
        else:
            exists = case.get("source_selector", selector) in source_text
        mapping.append({"id": case["id"], "path": case["path"], "selector": selector,
                        "selector_exists": exists, "results": dict(Counter(result["status"] for result in matches)),
                        "status": "passed" if matches and all(result["status"] == "passed" for result in matches) else "review-required"})
    fingerprints = {}
    for folder in ["backend/app", "backend/tests", "frontend/src", "frontend/tests"]:
        digest = hashlib.sha256()
        for path in sorted((ROOT / folder).rglob("*")):
            if path.is_file() and path.suffix in {".py", ".ts", ".tsx", ".mjs", ".css"}:
                digest.update(path.relative_to(ROOT).as_posix().encode())
                digest.update(path.read_bytes())
        fingerprints[folder] = digest.hexdigest()
    output = {
        "date": "2026-10-13", "source_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "source_note": "See source_sha256 and git diff for changes after source_commit; report commit is recorded in the linked checkpoint history.",
        "source_sha256": fingerprints, "layers": layers, "frontend_health": frontend_health,
        "backend_initial_counts": initial_backend_counts, "backend_rerun_counts": dict(Counter(result["status"] for result in reruns)),
        "runtime": {"python": sys.version, "platform": platform.platform(), "sqlite": sqlite3.sqlite_version,
                    "pytest": version("pytest"), "fastapi": version("fastapi"),
                    "node": subprocess.check_output(["node", "--version"], text=True).strip()},
        "browser_stats": browser_stats, "backend_coverage": backend_coverage,
        "frontend_coverage": frontend_coverage, "cases": mapping, "results": results,
        "scope": "Synthetic data, SQLite, jsdom, Chromium; mocked AI HTTP/providers. No live model-quality, production-load, PostgreSQL or cross-browser acceptance claim.",
    }
    (stage / "summary.json").write_text(json.dumps(output, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"layers": layers, "mapping": dict(Counter(case["status"] for case in mapping)),
                      "frontend_health": frontend_health}, indent=2))


if __name__ == "__main__":
    main()
