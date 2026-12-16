# ConservationBench

[Project website](https://grow-ai-like-a-child.github.io/ConservationBench/) · [ICML 2026 paper](https://proceedings.mlr.press/v306/luo26n.html) · [arXiv](https://arxiv.org/abs/2603.07109)

**Vision Language Models Cannot Reason About Physical Transformation**

Dezhi Luo, Yijiang Li, Maijunxian Wang, Tianwei Zhao, Bingyang Wang, Siheng Wang, Pinyuan Feng, Pooyan Rahmanzadehgervi, Ziqiao Ma, and Hokin Deng.

ConservationBench asks whether vision language models can tell when a physical quantity survives a change in appearance. The study compares 192 conserving videos with 192 matched controls across number, length, size and volume. The 112 models were evaluated across 60 configurations, giving 23,040 questions.

## Website

Open `index.html` in a browser, or run `python3 -m http.server 8000 --bind 127.0.0.1` here. GitHub Pages serves the root of `main` directly. All assets are local to this site.

- The interactive examples use the published illustrations in Figure 1. The questions are adapted for the website and the explanations follow Appendix B. These illustrations are separate from the evaluation inputs.
- The searchable results reproduce the reported percentages in Tables 5 and 6, including the separately sampled human baseline. The scores come from the paper's full study.
- The benchmark dataset is pending release. This repository contains the project website only.

## Citation

See [the BibTeX file](citation.bib) or the [PMLR record](https://proceedings.mlr.press/v306/luo26n.html).

## Activity

- 2026-12-16 — Initial project page with four paired examples, model results and citation tools.
