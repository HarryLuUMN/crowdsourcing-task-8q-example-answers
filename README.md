# Current six-task example answers

Reference answers for the current study: one easy and one hard task for each of the three DSLs. The GitHub repository name retains “8q” from the earlier plan.

| DSL | Easy | Hard | Checker units |
| --- | --- | --- | --- |
| Vega-Lite | [Category sales bar chart](vegalite/easy.json) | [Linked sales explorer](vegalite/hard.json) | [Task 1](https://github.com/HarryLuUMN/crowdsourcing-task-checker-units/blob/main/vegalite/task1_checker.py), [Task 2](https://github.com/HarryLuUMN/crowdsourcing-task-checker-units/blob/main/vegalite/task2_checker.py) |
| Penrose | [Nested sets](penrose/easy.substance) | [Region diagram](penrose/hard.substance) | [Task 1](https://github.com/HarryLuUMN/crowdsourcing-task-checker-units/blob/main/penrose/task1_checker.py), [Task 2](https://github.com/HarryLuUMN/crowdsourcing-task-checker-units/blob/main/penrose/task2_checker.py) |
| Idyll | [Quantity and price calculator](idyll/easy.idyll) | [Three-stage scroll story](idyll/hard.idyll) | [Task 1](https://github.com/HarryLuUMN/crowdsourcing-task-checker-units/blob/main/idyll/task1_checker.cjs), [Task 2](https://github.com/HarryLuUMN/crowdsourcing-task-checker-units/blob/main/idyll/task2_checker.cjs) |

Each answer is a complete, independent program. Hard answers do not import or extend the easy answer. Both Idyll answers include the supplied article prose and all interaction code. The Penrose answers use the study’s fixed Domain and Style; all data tasks use its fixed sales dataset.

[Task requirements and concept coverage](TASKS.md) mirror the current [task book](https://docs.google.com/document/d/18CcF2D1bLW4AxdWLbvx-OyqJB1OsnZ_6Ude9FIwidew). [tasks.json](tasks.json) maps each answer to its current checker ID and file.

## Verify all six answers

Place this checkout, the [checker checkout](https://github.com/HarryLuUMN/crowdsourcing-task-checker-units), and the [CrowdCode platform checkout](https://github.com/HarryLuUMN/crowdsource-code-platform) alongside each other. Use the platform’s existing Python/Node environment:

```sh
/path/to/crowdsource-code-platform/.venv/bin/python scripts/verify.py \
  --platform /path/to/crowdsource-code-platform \
  --checkers /path/to/crowdsourcing-task-checker-units
```

The command compiles every answer, runs its corresponding checker, and writes [validation-report.json](validation-report.json). The report records answer and checker source hashes plus the compiler checkout revision. A nonzero exit means at least one answer failed.

Validation covers actual compiled Penrose geometry, all calculator input pairs, Idyll stage/control combinations, and executed Vega threshold/brush states. It does not measure participant completion time or certify browser gesture handling.

This repository update does not install task changes into the local or deployed CrowdCode platform. Earlier eight-task files and old browser reports are retained in [legacy/](legacy/) and are not part of the active six-task manifest.
