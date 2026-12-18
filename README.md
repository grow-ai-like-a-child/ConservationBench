<div align="center">

# ConservationBench

### Vision Language Models Cannot Reason About Physical Transformation

**ICML 2026** · Proceedings of Machine Learning Research, Vol. 306

Dezhi Luo · Yijiang Li · Maijunxian Wang · Tianwei Zhao · Bingyang Wang<br>
Siheng Wang · Pinyuan Feng · Pooyan Rahmanzadehgervi · Ziqiao Ma · Hokin Deng

[**Website**](https://grow-ai-like-a-child.github.io/ConservationBench/) · [Paper](https://proceedings.mlr.press/v306/luo26n.html) · [arXiv](https://arxiv.org/abs/2603.07109) · [**Hugging Face Dataset**](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench) · [Evaluation](#quick-evaluation) · [Results](#paper-results) · [Citation](#citation)

</div>

When a liquid moves into a shorter glass, did the amount change? A model that always answers “the same” can pass a conservation question without noticing when some liquid stays behind. ConservationBench pairs the two cases to test whether models track what actually happened.

<table>
  <tr><th>Liquid volume</th><th>Before</th><th>During</th><th>After</th></tr>
  <tr><td><b>Conserving</b><br>All liquid moves.</td><td><img src="figure/volume-1.jpg" alt="Liquid in the tall glass" width="230"></td><td><img src="figure/volume-2.jpg" alt="Pouring into the short glass" width="230"></td><td><img src="figure/volume-3.jpg" alt="Empty original glass" width="230"></td></tr>
  <tr><td><b>Control</b><br>Some stays behind.</td><td><img src="figure/volume-4.jpg" alt="Glasses before the partial pour" width="230"></td><td><img src="figure/volume-5.jpg" alt="Transferring part of the liquid" width="230"></td><td><img src="figure/volume-6.jpg" alt="Liquid in both glasses" width="230"></td></tr>
</table>

*Three illustrative frames per sequence from [Figure 1](https://arxiv.org/html/2603.07109v2#S1.F1).* [Try all eight examples →](https://grow-ai-like-a-child.github.io/ConservationBench/#benchmark)

## Benchmark

| Property | Transformation | Pairs | Questions in Quick |
| --- | --- | ---: | ---: |
| Number | Coins rearranged in rows | 48 | 96 |
| Length | Straws shifted relative to each other | 48 | 96 |
| Liquid volume | Liquid poured between glasses | 48 | 96 |
| Solid size | Playdough reshaped | 48 | 96 |
| **Total** | | **192** | **384** |

The paper evaluated **112 models** on 23,040 trials. Each of the 384 video IDs appears in 60 configurations spanning five frame counts, three sampling methods and four prompts. Quick uses one configuration.

> [Evaluate a new model on Quick](#quick-evaluation) · [Rebuild the 112-model leaderboard](#paper-results) · [Check the data notes](#data-notes)

## Quick evaluation

Quick evaluates 384 questions across 192 matched pairs. It uses Direct Question with seven frames sampled again at uniform time intervals, including both endpoints. Report this as a separate evaluation from the 60-configuration study. The prompts and option order come from the image trials. Video experiments may use different option orders.

Use Python 3.10 or later. The default download is about 398 MiB. Only the downloader needs `huggingface_hub`. For an existing local copy, start at validation.

```sh
git clone https://github.com/grow-ai-like-a-child/ConservationBench.git
cd ConservationBench
python3 -m pip install -U huggingface_hub
python3 quick.py download
python3 quick.py validate
```

The downloader uses the [verified Quick snapshot](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench/tree/4d3436a0e1a9e8b5f6cc496fa4a3a175a30ac98d) and writes to `data/` by default. Use `--root PATH` for a different directory. The evaluator reads the frame ZIP directly. A successful check prints `quick-7-uniform-v1 validated. 384 questions, 192 pairs, 2688 frames.`

To inspect motion or try your own sampling method, include the [full-length videos](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench/tree/main/videos) (3.4 GiB extra). This checks each MP4 against the SHA-256 value recorded for its trial.

```sh
python3 quick.py download --videos
python3 quick.py validate --videos
```

### Run inference

Start a multimodal chat completions server that accepts seven images. Set `MODEL` to its served model name and adjust the URL below. The first call tests a single pair. The second resumes the run and completes the other 382 questions. Use a trusted endpoint because it receives the prompt and images.

```sh
python3 quick.py infer --root data --endpoint http://127.0.0.1:8000/v1/chat/completions \
  --model "$MODEL" --run trial-1 --output trial-1.jsonl --limit-pairs 1
python3 quick.py infer --root data --endpoint http://127.0.0.1:8000/v1/chat/completions \
  --model "$MODEL" --run trial-1 --output trial-1.jsonl
python3 quick.py score --root data trial-1.jsonl
```

For an in-process model, replace `--endpoint ... --model ...` with `--adapter my_model:predict`. Put `my_model.py` next to `quick.py` or on your Python import path. Define `predict(prompt, frames)` to return a single letter. The prompt contains seven `<image>` placeholders. The list contains the corresponding encoded images in chronological order. No gold answer, file path, condition or pair ID is passed to the model.

Reusing the same output and run name resumes completed items. Use a new output for changed models or settings. You can also provide a JSONL file of your own, one object per trial, such as `{"id":"4609","prediction":"B"}`. IDs must be strings. The example illustrates syntax only.

### Interpret scores

Only a single A, B or C counts after trimming whitespace and normalizing case. Missing or invalid responses count as incorrect and are reported separately. Unknown IDs and duplicates fail validation. Average is the arithmetic mean of conserving and control accuracy. Strict is the percentage of pairs with both answers correct. Scores include a domain breakdown. The original study used a separate answer-extraction pipeline and omitted unanswered trials from the corresponding denominators.

Run `python3 -m unittest test_quick` for offline tests using synthetic inputs.

## Data notes

The [dataset card](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench) describes the schema. Join `quick/questions.jsonl`, `quick/labels.jsonl` and `quick/sampling.jsonl` on the string field `id`. Each video is named `videos/<id>.mp4`. The files preserve the original video streams and omit audio, auxiliary tracks and personal recording metadata. Each JPEG is the nearest frame to its target time, with the earlier frame chosen on ties.

| Item | Quick v1 handling |
| --- | --- |
| Shared footage | 384 trial IDs map to 381 distinct video hashes. IDs 4701/4704, 16138/16151 and 16139/16152 share footage within each group. All pairs are retained. |
| Number | Trial 16139 shows seven coins above and eight below. Its Quick answer is C. The original B is preserved in `original_answer`. All other answers are unchanged. |
| Length | Corrected display orientation for IDs 16195–16200 and 16219–16224 to match the upper/lower wording. |
| Liquid | Matched the color sequence for 4710/4711, 4718/4719, 4726/4727, 4734/4735, 4742/4743 and 4750/4751. |
| Solid | Matched the two controls 16282 and 16306 by the final playdough shape. |

## Paper results

### Rebuild the leaderboard

With Python 3.10 or later, run the two commands below from the repository root. This checkout includes the [score matrix](scores.csv.gz) and the original [aggregation script](aggregate.py) from [HF PR #2](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench/discussions/2). Both commands use only the Python standard library.

You can also download either standalone archive from Hugging Face and run the same commands in the extracted folder.

| Download | Contents |
| --- | --- |
| [Score bundle · 2.1 MiB](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench/resolve/7ed249ce85d19e6c52f6c34a724a46c637110f01/paper-results-112.zip?download=true) | Both scripts, model names, trial metadata, decisions, scores and the reference leaderboard |
| [Full results · 34.7 MiB](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench/resolve/7ed249ce85d19e6c52f6c34a724a46c637110f01/per-item-infer-results-all-models.zip?download=true) | Everything in the score bundle, plus the archived responses and coverage report for 112 models |

```sh
python3 aggregate.py
python3 reproduce.py --leaderboard leaderboard.csv
```

The first command works offline. It reads `scores.csv.gz` next to the script and writes `leaderboard.csv` in the same directory. The second compares all 112 ranks, model names and 448 percentages with [Tables 5 and 6](https://arxiv.org/html/2603.07109v2#A8). Append a local arXiv v2 HTML path to the second command to check offline. The human baseline is separate.

**Data version.** The earlier [111-model export](https://huggingface.co/datasets/grow-ai-like-a-child/ConservationBench/tree/5387a37bd82f4bcf3f01f821633e2baa1dc83922) does not reproduce all paper rows. The aligned scores restore Qwen-3-VL-32B-Thinking and use the archived final decisions for Ovis1.6-Gemma2-9B, InternVL-3.5-30B-A3B-MPO, R1-Onevision-7B and llama3-llava-next-8b-hf. The response archive also corrects the file mapping for llava-v1.6-mistral-7b-hf. The script itself is unchanged.

Both archives include `models.csv`, which maps each score column to a model. Of 2,580,480 trial positions, 2,580,448 have recorded decisions and 32 are blank. Keep all 23,040 rows in order. Trial *t* pairs with trial *t* + 11,520. A blank excludes a trial from its condition and its pair from strict accuracy. An invalid answer counts as incorrect. These are historical decisions, including the original key for trial 16139. [Quick](#quick-evaluation) uses a new sampling pass and its own scoring rules.

Run `python3 -m unittest discover` in the repository to check both the paper results and Quick offline.

### Published summary

| Reference | Conserving | Control | Average | Strict |
| --- | ---: | ---: | ---: | ---: |
| Human baseline | 98.55 | 98.15 | 98.35 | 96.72 |
| Gemini 2.5 Pro | 94.33 | 43.88 | 69.11 | 41.20 |
| GPT-5 | 91.48 | 35.82 | 63.65 | 33.14 |

Percentages from [Tables 5–6](https://arxiv.org/html/2603.07109v2#A8). The human baseline uses a separate sample. [Explore the full results](https://grow-ai-like-a-child.github.io/ConservationBench/#results) or [read the findings](https://grow-ai-like-a-child.github.io/ConservationBench/#findings).

```sh
python3 reproduce.py
```

With no arguments, this script reads the published tables from arXiv and checks all 113 rows against `results.js` in the repository. Across the 112 model rows, 82 scored below 10% on matched pairs.

## Website and code

This repository contains both the evaluator and the project website. GitHub Pages serves the root of `main`. Run `python3 -m http.server 8000 --bind 127.0.0.1` here and open [localhost](http://127.0.0.1:8000/). No frontend build step is needed.

| File | Purpose |
| --- | --- |
| [quick.py](quick.py) · [tests](test_quick.py) | Download, validation, model adapters and scoring |
| [aggregate.py](aggregate.py) · [tests](test_aggregate.py) | Original aggregation code for the 23,040-trial score matrix |
| [reproduce.py](reproduce.py) · [results.js](results.js) | Paper table checks and optional CSV comparison |
| [index.html](index.html) · [site.js](site.js) · [charts.js](charts.js) | Interactive examples, rankings and SVG plots |

The project illustrations are separate from the video frames. [AIhub interviewed William Yijiang Li](https://aihub.org/2026/10/05/interview-with-william-yijiang-li-vision-language-models-and-the-physical-world/) about the controlled experiments.

## Citation

[Download BibTeX](citation.bib) · [PMLR record](https://proceedings.mlr.press/v306/luo26n.html)

```bibtex
@InProceedings{pmlr-v306-luo26n,
  title     = {Vision Language Models Cannot Reason About Physical Transformation},
  author    = {Luo, Dezhi and Li, Yijiang and Wang, Maijunxian and Zhao, Tianwei and
               Wang, Bingyang and Wang, Siheng and Feng, Pinyuan and
               Rahmanzadehgervi, Pooyan and Ma, Ziqiao and Deng, Hokin},
  booktitle = {Proceedings of the 43rd International Conference on Machine Learning},
  series    = {Proceedings of Machine Learning Research},
  volume    = {306},
  pages     = {82516--82544},
  year      = {2026},
  publisher = {PMLR},
  url       = {https://proceedings.mlr.press/v306/luo26n.html}
}
```

## Activity

- 2026-12-18 — v1.1.0 includes the scores for 112 models, the original PR #2 aggregation script and a check of all 448 percentages against the paper. Linked both standalone archives.
- 2026-12-18 — Released Quick v1 with uniform frames, optional full-length videos, inference adapters, scoring and offline tests. Pinned both downloads to the verified dataset snapshot.
- 2026-12-16 — Initial project page with four paired examples, model results and citation tools.
- 2026-12-16 — Added the illustration carousel, interactive results and diagnostics, linked findings, Hugging Face paper link and reproducible summary statistics.
- 2026-12-17 — Updated Section 01 to show one sequence per question with three choices and feedback. Linked the AIhub interview from the homepage.
