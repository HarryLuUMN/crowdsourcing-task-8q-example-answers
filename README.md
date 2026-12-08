# Eight-task example answers

Reference answers for the eight-task study plan: one easy and one hard task for each DSL.

```text
knitscript/
  easy.ks
  hard.ks
idyll/
  easy.idyll
  hard.idyll
penrose/
  easy.substance
  hard.substance
vegalite/
  easy.json
  hard.json
```

| DSL | Easy | Hard |
| --- | --- | --- |
| KnitScript | [Plain stockinette swatch](knitscript/easy.ks) | [Ribbed swatch](knitscript/hard.ks) |
| Idyll | [Quantity and price calculator](idyll/easy.idyll) | [Linked sales explorer](idyll/hard.idyll) |
| Penrose | [Nested sets](penrose/easy.substance) | [Sets and region membership](penrose/hard.substance) |
| Vega-Lite | [Category sales bar chart](vegalite/easy.json) | [Linked scatterplot and category totals](vegalite/hard.json) |

Copy an answer into the corresponding CrowdCode editor. These files use CrowdCode's supplied compilers, components, Domain/Style, and fixed `/sales-data.json` dataset. Both Idyll answers include the complete supplied article and its interactions.

In the hard Vega-Lite answer, adjust the sales slider, drag horizontally across the scatterplot to select months, and double-click to clear the brush. The category totals follow both the slider and brush; changing the threshold preserves the selected month range.

## Validation

All eight files compile and pass the reference-answer validations in [validation-report.json](validation-report.json):

- Existing platform checkers validate the five tasks whose requirements are unchanged.
- The revised Idyll calculator passes all 220 integer quantity/price combinations and its initial values and control requirements.
- The revised Penrose diagram passes all 23 object, label, set-relationship, and point-membership checks in two identical fixed-variation runs.
- The revised Vega-Lite explorer passes 106 executed threshold/brush states, including empty results, selection emphasis, and clearing.

Real Chrome checks also pass for both Idyll answers and the hard Vega-Lite answer. They cover both calculator sliders, 16 explorer control combinations, physical brush gestures, slider changes, and double-click clearing. See [browser-validation.json](browser-validation.json).

The revised Idyll easy, Penrose hard, and Vega-Lite hard requirements differ from the old twelve-task catalog. This repository verifies their answers against the new task book; it does not install the new production task catalog or checkers. The `current_checker_task_id` fields in [tasks.json](tasks.json) identify only the five unchanged tasks.

To reproduce, prepare the [CrowdCode platform](https://github.com/HarryLuUMN/crowdsource-coding-platform) Python/Node environment and run:

```sh
/path/to/platform/.venv/bin/python scripts/verify.py --platform /path/to/platform
```

With that platform running locally, Node 22+ and Chrome available:

```sh
STUDIO_URL=http://127.0.0.1:8000 node scripts/verify_idyll_browser.cjs /path/to/platform
STUDIO_URL=http://127.0.0.1:8000 node scripts/verify_vega_browser.cjs /path/to/platform
```

Set `CHROME_BIN` to override the Chrome executable. The verifiers use the platform's pinned dependencies; this repository adds no dependencies. Reports include the platform revision and answer hashes, so validation can be matched to the exact files.
