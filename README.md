# ConservationBench

[Project website](https://grow-ai-like-a-child.github.io/ConservationBench/) · [ICML 2026 paper](https://proceedings.mlr.press/v306/luo26n.html) · [arXiv](https://arxiv.org/abs/2603.07109)

**Vision Language Models Cannot Reason About Physical Transformation**

Dezhi Luo, Yijiang Li, Maijunxian Wang, Tianwei Zhao, Bingyang Wang, Siheng Wang, Pinyuan Feng, Pooyan Rahmanzadehgervi, Ziqiao Ma, and Hokin Deng.

ConservationBench asks whether vision language models can tell when a physical quantity survives a change in appearance. The study compares 192 conserving videos with 192 matched controls across number, length, size and volume. The 112 models were evaluated across 60 configurations, giving 23,040 questions.

## Website

Open `index.html` in a browser, or run `python3 -m http.server 8000 --bind 127.0.0.1` here. GitHub Pages serves the root of `main` directly. All assets are local to this site.

- The eight interactive examples pair three frames from [Figure 1](https://arxiv.org/html/2603.07109v2#S1.F1) with the benchmark’s direct question and three answer choices. The frames are published illustrations. The evaluation used several frame counts, sampling methods and prompts.
- [AIhub interviewed William Yijiang Li](https://aihub.org/2026/10/05/interview-with-william-yijiang-li-vision-language-models-and-the-physical-world/) about the study and its controlled experiments.
- The searchable results reproduce the reported percentages in Tables 5 and 6, including the separately sampled human baseline. The scores come from the paper's full study.
- Four illustrations cycle every five seconds. Select a property to pause on it. Reduced motion disables automatic playback by default. The AI-generated illustrations are separate from the published Figure 1 examples.
- [Findings](https://grow-ai-like-a-child.github.io/ConservationBench/#findings) link to the corresponding experiments in §§4.3–4.7 of the paper.
- The [Hugging Face paper page](https://huggingface.co/papers/2603.07109) is available. The dataset is pending release. The full model evaluation pipeline is outside the scope of this site.

## Charts

`charts.js` renders all plots with SVG and HTML. [Figure 2](https://arxiv.org/html/2603.07109v2#S3.F2) uses `results.js` for the linked bars and scatter plot. The linear fit excludes the human baseline. The website includes all models in the bar chart with six per page.

The smaller charts use the transition percentages from Figure 3, main-effect p-values in §4.4, R² from Figure 5, correlations and sample sizes from Figure 6, and the control counts from Figure 16. The confidence and attention distributions can be inspected in Appendix O. No per-trial values are estimated from the plots.

## Reproduce the summary statistics

Use the [in-browser calculator](https://grow-ai-like-a-child.github.io/ConservationBench/#reproduce) or run [reproduce.py](reproduce.py) with Python 3.10 or newer. The script uses the standard library and reads Tables 5 and 6 directly from [arXiv v2](https://arxiv.org/html/2603.07109v2#A8). To run offline, pass a saved copy of that HTML page as the first argument.

```sh
python3 reproduce.py
```

The script checks all 113 rows against `results.js` when run in this checkout. The human baseline is reported separately. Of the 112 models, 82 scored below 10% on matched pairs. Pearson’s r between conserving and control accuracy rounds to −0.510. These calculations use published percentages. Full inference requires the original benchmark inputs.

## Citation

See [the BibTeX file](citation.bib) or the [PMLR record](https://proceedings.mlr.press/v306/luo26n.html).

## Activity

- 2026-12-16 — Initial project page with four paired examples, model results and citation tools.
- 2026-12-16 — Added the illustration carousel, interactive results and diagnostics, linked findings, Hugging Face paper link and reproducible summary statistics.
- 2026-12-17 — Updated Section 01 to show one sequence per question with three choices and feedback. Linked the AIhub interview from the homepage.
