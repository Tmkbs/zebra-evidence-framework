# Zebra Forge — Interactive Tech Docs with Conversation and Video

**Current handoff:** [Final delivery package](delivery/README.md)  
**Engineering review:** [PR #39 — consolidated Chrome extension integration](https://github.com/Tmkbs/zebra-evidence-framework/pull/39) — open and ready for review; all three CI jobs passed, not merged.  
**Current customer brief:** [Two-page PDF](https://github.com/1235357/zebra-public-site-archive/blob/main/Zebra_Client_Decision_Brief.pdf) · [Editable Markdown](https://github.com/1235357/zebra-public-site-archive/blob/main/Zebra_Client_Decision_Brief.md) — published December 8; separate from prototype and deployment status.  
**Supersedes:** [PR #35](https://github.com/Tmkbs/zebra-evidence-framework/pull/35) and [PR #34](https://github.com/Tmkbs/zebra-evidence-framework/pull/34).  
**Previous delivery baseline:** PR #30 and PR #33 were merged on November 28; customer deployment and acceptance remain separate.

## Customer goal

Reduce avoidable help-seeking through two complementary outcomes:

1. **Immediate automated resolution:** answer eligible questions from approved Zebra documentation and sample code; ask for missing context or escalate when evidence is insufficient.
2. **Proactive case prevention:** compare recurring telephone-originated support tickets and developer-forum cases, then improve the relevant documentation, answer strategies and, in Phase 2, difficult-concept explanations.

The two intake channels share one evidence and answer workflow. The current prototype supports public forum records and a schema for approved, sanitized support samples. It is not connected to Zebra's phone system or production forum and does not post answers or close tickets.

## Delivery phases

- **Phase 1 — documentation and answerability:** original question → product/version scope → official evidence → existing-AI answer → independent review → finding and proposed document/strategy change.
- **Phase 2 — understandability:** source-grounded diagrams and short videos for recurring difficult concepts. Video should teach a concept, not read a document aloud. Learning benefit remains unmeasured.

## Start here

- [Executive summary for client review](delivery/00_EXECUTIVE_SUMMARY.md)
- [Final delivery and current status](delivery/README.md)
- [Updated problem statement draft](delivery/07_PROBLEM_STATEMENT_DRAFT.md)
- [Customer requirements and two channels](delivery/01_CUSTOMER_REQUIREMENTS.md)
- [Case intake and evidence protocol](delivery/02_CASE_EVIDENCE_PROTOCOL.md)
- [Experiment plan](delivery/03_EXPERIMENT_PLAN.md)
- [Demonstration script](delivery/04_DEMO_SCRIPT.md)
- [Backlog traceability](delivery/05_BACKLOG_TRACEABILITY.md)
- [Reproduction record](delivery/06_REPRODUCTION_RECORD.md)
- [Existing file inventory and disposition](delivery/08_SOURCE_FILE_INVENTORY.md)
- [Updated three-person Team Audit draft](delivery/09_TEAM_AUDIT_DRAFT.md)

## Existing prototype

- [Ask & Guide](classroom/answer-guidance.html): version-scoped answer guidance, evidence retrieval, clarification and baseline/guided comparison.
- [Embedded assistant example](classroom/embedded-assistant.html): reusable host-page integration example.
- [Team visual companion](classroom/visual-companion.html?reader=dw62-intent-receiver): read-only handoff from a public team document case.
- [Chrome extension candidate](extension/techdocs-maintenance/README.md): bounded public TechDocs capture and article-scoped assistant; customer installation and live gateway validation remain pending.
- [Batch workflow](analysis/BATCH_AUTOMATION.md): offline intake, evidence processing, optional model runs and narrated-video generation.
- [Offline reproduction](analysis/REPRODUCE_DELIVERY.md): one-command reproduction of the current software/video test package.
- [Evolutionary strategy experiment](analysis/STRATEGY_EVOLUTION.md): bounded experimental search over existing response strategies; no automatic promotion.
- [Zhentong case-register integration contract](integration/ZHENTONG_CASE_REGISTER_CONTRACT.md) and [shared browser/Node adapter](classroom/guidance-intake.js): maps the 57-record public r62 register, preserves original IDs/provenance, and keeps documentation editions separate from reported runtime versions. The [Node wrapper and tests](analysis/zebra-case-register.cjs) exercise the same implementation.

## Current PR #39 validation

At engineering-review commit `acbcbed0413183511a35c70441d2498b470a7c33`, [Classroom QA run #48685544259](https://github.com/Tmkbs/zebra-evidence-framework/actions/runs/48685544259) passed all three jobs and [Paired Review QA run #48685544276](https://github.com/Tmkbs/zebra-evidence-framework/actions/runs/48685544276) passed. The checks include **14/14** case-register helper tests, **16/16** extension tests, Chromium workspace/navigation tests, contextual-video encode/decode, and narrated reproduction.

The CI-built [unpacked Manifest V3 extension](https://github.com/Tmkbs/zebra-evidence-framework/actions/runs/48685544259/artifacts/16472719225) has SHA-256 `b93bc0bb247a69ab058f4370745a2c33398a81e56bd13e1893ff0322f096c4cd`. These are automated and offline checks. Manual clean-profile extension installation/capture and local JSON-download acceptance, Zebra-approved gateway/device checks, and customer acceptance remain separate and **NOT_RUN**.

## Historical verified software baseline

At commit `0ad9035227c4d5a543cb88f9d451423fd5ec5577`, GitHub Actions run [#146](https://github.com/Tmkbs/zebra-evidence-framework/actions/runs/45884549661) passed both offline regression jobs. The consolidated reproduction encoded and decoded five narrated clips, imported three paraphrase-manifest rows, and recounted four archived public report groups (three supporting observations, one counterexample) for a version-context candidate.

These are software and annotated-input checks, not live model accuracy results. The reproduction recorded zero live model calls, zero validated global patterns, evolutionary fitness NOT RUN, and document-revision/answer-strategy/learning effects NOT MEASURED.

The current public r62 case workbook contains 57 records across 21 columns: 54 public-forum cases and three historical Stack Overflow references. The current customer brief groups the 54 public questions into 31 candidate editorial actions (3 priority and 28 other), 14 provisional retain decisions, eight requiring more facts, and one draft-note correction. These are editorial dispositions, not approved changes, an evaluated denominator, or model outcomes. A read-only adapter preserves all 57 original IDs and fields; the three historical references remain excluded, and no register row is admitted to answer generation or blind evaluation.

## Run the prototype outside Northwestern

With Node 20 or newer, run `npm run enterprise` from the repository root and open [Ask & Guide](http://127.0.0.1:3000/answer-guidance.html). The server binds to loopback. With no model configuration, use the bundled examples to inspect questions, sources and answer guidance. Live generation requires a Zebra-approved model gateway. The public case import can make separate requests for public data.

For live generation, set these values in the environment of the server process:

| Variable | Value |
| --- | --- |
| `ZEBRA_MODEL_MODE` | `enterprise` |
| `ZEBRA_MODEL_APPROVED_ORIGIN` | The HTTPS origin approved by Zebra, without a path or trailing slash |
| `ZEBRA_MODEL_BASE_URL` | The same origin followed by `/v1` |
| `ZEBRA_MODEL_NAME` | The model name configured at that gateway |
| `ZEBRA_MODEL_API_KEY` | Inject through Zebra's secret management if the gateway requires a bearer credential |

Restart with `npm run enterprise`. Open [model status](http://127.0.0.1:3000/api/model-status), then use Ask & Guide to submit a public case and inspect the cited sources and applicability. Record this run from Zebra's environment before treating the live gateway as verified. The enterprise command rejects campus mode even if it was inherited from a previous shell session.

## Northwestern development

The local Northwestern runner reuses Harper's previously documented `http://c3dgx0.cs.northwestern.edu:8080/v1` endpoint first, automatically checks `:8000` as a fallback, reads `/v1/models`, and selects an advertised Qwen/DeepSeek model when no explicit override is set. The smoke test uses `/v1/chat/completions` with a harmless synthetic `READY` prompt; it does not use `/responses`. CI tests this discovery/fallback logic with mocked HTTP responses and remains offline. A live campus request has not been executed from this hosted chat environment.

The same answer engine can use an explicitly administrator-approved HTTPS OpenAI-compatible enterprise gateway. The enterprise prototype defaults to model inference off. No Zebra production gateway, private knowledge base, private ticket feed or external model provider has been connected in this branch.

## Data and safety boundaries

- Use original public forum first posts and approved public sources for clean docs-only evaluation.
- Keep expert/forum replies and scoring references out of generation inputs.
- Support-ticket examples require explicit customer authorization and sanitization; never commit raw customer tickets, personal information, secrets or proprietary logs.
- Preserve product and version boundaries. A model failure is not automatically a documentation defect.
- No device fix, user resolution, customer acceptance, support-volume reduction or learning gain is claimed without separate evidence.

## Development

Requirements: Node 20+. For narrated MP4 generation, see `analysis/LOCAL_NARRATION.md` for Python/Pillow, FFmpeg, eSpeak and font requirements.

```sh
npm test
npm run reproduce -- runs/reproduction-01
```

The output directory must be new. Real model experiments are separate, explicit, approved runs; mock/offline CI is never counted as a live model trial.
