#!/usr/bin/env python3
"""Offline validation, inference and scoring for ConservationBench Quick."""
import argparse
import base64
import hashlib
import importlib
import json
import os
from pathlib import Path
import re
import sys
from urllib.request import Request, urlopen
from zipfile import ZipFile

DATASET = "grow-ai-like-a-child/ConservationBench"
REVISION = "4d3436a0e1a9e8b5f6cc496fa4a3a175a30ac98d"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def records(path):
    result = {}
    with path.open(encoding="utf-8") as f:
        for line in f:
            row = json.loads(line)
            key = row["id"]
            require(isinstance(key, str) and key.isdigit() and key not in result,
                    f"Bad or duplicate id in {path.name}")
            result[key] = row
    return result


def validate(root, *, media=True, videos=False):
    info = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    require(info["format"] == "conservation-quick-v1", "Unsupported package")
    base = root / "quick"
    for name in ["questions.jsonl", "labels.jsonl", "sampling.jsonl"] + (["frames.zip"] if media else []):
        require(digest(base / name) == info["sha256"]["quick/" + name], "Checksum failed for " + name)
    q, y, sampling = (records(base / name) for name in ("questions.jsonl", "labels.jsonl", "sampling.jsonl"))
    require(q.keys() == y.keys() == sampling.keys() and len(q) == info["count"] > 0, "Incomplete tables")
    pairs, members = {}, {}
    for key, row in q.items():
        label, meta = y[key], sampling[key]
        require(set(row) == {"id", "question", "prompt", "choices", "frames"}, "Question fields")
        require(len(row["choices"]) == len(set(row["choices"])) == 3, "Choices for " + key)
        require(label["answer"] in ("A", "B", "C"), "Missing answer for " + key)
        require(row["prompt"].count("<image>") == 7 and row["question"] in row["prompt"],
                "Malformed prompt for " + key)
        cond = label["condition"]
        pair = pairs.setdefault(label["pair_id"], {})
        require(cond in ("conserve", "non_conserve") and cond not in pair, "Bad pair")
        pair[cond] = key
        expected = [f"frames/{key}/{j}.{info['extension']}" for j in range(1, 8)]
        require(row["frames"] == expected and len(meta["sha256"]) == 7, "Missing frame for " + key)
        members.update(zip(expected, meta["sha256"]))
        if info["variant"] == "quick":
            idx = meta["frame_indices"]
            require(len(idx) == 7 and idx == sorted(set(idx)) and idx[0] == 0
                    and idx[-1] + 1 == meta["frame_count"], "Sampling indices for " + key)
        if videos:
            require(info["variant"] == "quick", "This sample contains no videos")
            require(digest(root / "videos" / (key + ".mp4")) == meta["video_sha256"], "Video " + key)
    require(len(q) == 2 * len(pairs) and all(len({y[i]["domain"] for i in p.values()}) == 1
            for p in pairs.values()), "Unpaired items")
    if info["variant"] == "quick":
        require(len(q) == 384 and len(pairs) == 192, "Quick requires 384 questions")
        counts = {name: sum(y[p["conserve"]]["domain"] == name for p in pairs.values())
                  for name in ("Number", "Length", "Liquid", "Solid")}
        require(set(counts.values()) == {48}, "Quick requires 48 pairs per domain")
    else:
        require(info["variant"] == "example", "Unknown variant")
    if media:
        with ZipFile(base / "frames.zip") as z:
            require(len(z.namelist()) == len(members) and set(z.namelist()) == set(members),
                    "Unexpected or duplicate ZIP member")
            for name, expected in members.items():
                require(z.getinfo(name).file_size < 32 * 1024 * 1024, "Oversized frame")
                require(hashlib.sha256(z.read(name)).hexdigest() == expected, "Damaged frame " + name)
    return info, q, y, pairs


def choice(s):
    # A single option letter. Extra prose and ambiguous outputs are invalid.
    require(isinstance(s, str), "Prediction must be a string")
    value = s.strip().upper()
    return value if value in ("A", "B", "C") else None


def score(labels, pairs, predictions):
    require(not (predictions.keys() - labels.keys()), "Unknown trial id in predictions")
    answers = {i: choice(row["prediction"]) for i, row in predictions.items()}
    result = {}
    for domain in [None] + sorted({v["domain"] for v in labels.values()}):
        groups = [p for p in pairs.values() if domain is None or labels[p["conserve"]]["domain"] == domain]
        keys = [i for p in groups for i in p.values()]
        correct = {i: answers.get(i) == labels[i]["answer"] for i in keys}
        a, b = [100 * sum(correct[p[c]] for p in groups) / len(groups) for c in ("conserve", "non_conserve")]
        strict = 100 * sum(all(correct[i] for i in p.values()) for p in groups) / len(groups)
        result[domain or "overall"] = dict(
            questions=len(keys), pairs=len(groups), missing=sum(i not in answers for i in keys),
            invalid=sum(i in answers and answers[i] is None for i in keys),
            conserve=round(a, 2), control=round(b, 2), average=round((a + b) / 2, 2), strict=round(strict, 2))
    return result


def openai_adapter(url, model, extension):
    """Use a caller-selected multimodal chat completions server."""
    def predict(prompt, frames):
        parts = prompt.split("<image>")
        content = []
        for text, image in zip(parts, frames):
            if text.strip():
                content.append({"type": "text", "text": text})
            encoded = base64.b64encode(image).decode("ascii")
            mime = "jpeg" if extension == "jpg" else extension
            content.append({"type": "image_url", "image_url": {"url": f"data:image/{mime};base64,{encoded}"}})
        if parts[-1].strip():
            content.append({"type": "text", "text": parts[-1].lstrip()})
        payload = {"model": model, "messages": [{"role": "user", "content": content}],
                   "temperature": 0, "max_tokens": 32}
        require(url.startswith(("http://", "https://")), "Expected an HTTP endpoint")
        req = Request(url, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
        with urlopen(req, timeout=180) as reply:
            return json.load(reply)["choices"][0]["message"]["content"]
    return predict


def select_pairs(questions, pairs, limit):
    if limit is None:
        return questions
    require(1 <= limit <= len(pairs), f"Choose between 1 and {len(pairs)} pairs")
    return {k: questions[k] for p in list(pairs.values())[:limit] for k in p.values()}


def infer(args, info, questions):
    if args.adapter:
        module, func = args.adapter.split(":", 1)
        predict = getattr(importlib.import_module(module), func)
    else:
        require(args.model, "Pass --model for a chat server")
        predict = openai_adapter(args.endpoint, args.model, info["extension"])
    existing = records(args.output) if args.output.exists() else {}
    require(not (existing.keys() - questions.keys()), "Unrelated predictions in output")
    for row in existing.values():
        require(row.get("run") == args.run and row.get("release") == info["release"]
                and row.get("adapter") == (args.adapter or args.model) and isinstance(row.get("prediction"), str),
                "Use a new output path when changing data or models")
    with ZipFile(args.root / "quick/frames.zip") as z, args.output.open("a", encoding="utf-8") as out:
        for i, q in questions.items():
            if i in existing:
                continue
            prediction = predict(q["prompt"], [z.read(n) for n in q["frames"]])
            require(isinstance(prediction, str), "Expected a string prediction for " + i)
            out.write(json.dumps(dict(id=i, prediction=prediction, run=args.run,
                                      adapter=args.adapter or args.model, release=info["release"])) + "\n")
            out.flush()


def download(root, *, videos=False, repo=DATASET, revision=REVISION):
    from huggingface_hub import snapshot_download
    paths = ["manifest.json", "quick/*"]
    if videos:
        paths.append("videos/*.mp4")
    snapshot_download(repo_id=repo, repo_type="dataset", revision=revision,
                      local_dir=str(root), allow_patterns=paths)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    cmds = parser.add_subparsers(dest="action", required=True)
    for name in ("download", "validate", "infer", "score"):
        p = cmds.add_parser(name)
        p.add_argument("--root", type=Path, default=Path("data"))
        if name in ("download", "validate"):
            p.add_argument("--videos", action="store_true", help="Include the optional 384 MP4 files")
        if name == "download":
            p.add_argument("--repo", default=DATASET, help="Hugging Face dataset owner/name")
            p.add_argument("--revision", default=REVISION, help="Override the pinned dataset commit")
        if name == "infer":
            a = p.add_mutually_exclusive_group(required=True)
            a.add_argument("--adapter", help="Python module:function")
            a.add_argument("--endpoint", help="Explicit chat completions URL")
            p.add_argument("--model")
            p.add_argument("--limit-pairs", type=int, help="Run the first N complete pairs for a smoke test")
            p.add_argument("--run", required=True, help="Unique identifier for this run")
            p.add_argument("--output", type=Path, required=True)
        if name == "score":
            p.add_argument("predictions", type=Path)
    args = parser.parse_args()
    if args.action == "download":
        download(args.root, videos=args.videos, repo=args.repo, revision=args.revision)
    info, q, y, pairs = validate(args.root, media=args.action != "score", videos=getattr(args, "videos", False))
    if args.action == "score":
        pred = records(args.predictions)
        require(all(x.get("release", info["release"]) == info["release"] for x in pred.values()),
                "Wrong prediction release")
        print(json.dumps({"release": info["release"], "percentages": score(y, pairs, pred)}, indent=2))
    elif args.action == "infer":
        infer(args, info, select_pairs(q, pairs, args.limit_pairs))
    else:
        extra = f" {len(q)} videos." if args.videos else ""
        print(f"{info['release']} validated. {len(q)} questions, {len(pairs)} pairs, {7*len(q)} frames.{extra}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, ImportError) as exc:
        sys.exit(f"Error: {exc}")
