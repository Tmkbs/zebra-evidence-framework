# Zhentong Ye's Zebra case-register integration contract

Status: implemented read-only adapter contract in [PR #39](https://github.com/Tmkbs/zebra-evidence-framework/pull/39); PR remains open for review. This does not replace the TechDocs practicum, its case register, or its writer workflow.

## Source of truth and current visibility

The currently accessible public project record is the `1235357/zebra-public-site-archive` repository and its linked research portal. It is a public delivery/research archive, not the full private working repository for the practicum. The separate `zebra-techdocs-practicum` source repository is not accessible through the connected GitHub installation, so this contract is based on the public workbook and public portal only. Do not infer that the public archive is the private development source of truth.

The current workbook has 57 rows and 21 columns: 54 public-forum cases with `ZF-<16 hex>` IDs and 3 historical Stack Overflow references with `DW-SO-<numeric ID>` IDs. All rows use dataset version `public-table-20261120-r62`. The current review-decision distribution is 3 priority correction candidates, 28 editorial candidates, 8 requiring more evidence, 14 retain/defer decisions, 3 historical references, and 1 action-text correction. These are editorial dispositions, not answer labels or blind evaluation outcomes.

## Current client-facing decision

The public archive now publishes a [two-page customer decision brief](https://github.com/1235357/zebra-public-site-archive/blob/main/Zebra_Client_Decision_Brief.pdf) and [editable Markdown](https://github.com/1235357/zebra-public-site-archive/blob/main/Zebra_Client_Decision_Brief.md), dated December 8. It sets the current customer-facing direction: improve documentation consistency before proposing a new platform, review three concrete TechDocs corrections, add a small writer-quality check, and pilot read-only cited answer drafts with human review.

The brief's 31 candidate editorial actions are not approvals for all 31 edits. Its requested decision is a limited writer review and support pilot, not production rollout. The public findings can be used without installing the prototype. Keep this decision layer distinct from the case register: the register remains the case-level source, while the brief summarizes selected recommendations and the scope of the proposed pilot.

The three priority pages are [StageNow 5.14 File Manager · Target URI](https://techdocs.zebra.com/stagenow/5-14/csp/file/#target-uri), [DataWedge 15.0 · Get Scanner Status](https://techdocs.zebra.com/datawedge/15-0/guide/api/getscannerstatus/#returnvalues), and [DataWedge 15.0 · Get Config](https://techdocs.zebra.com/datawedge/15-0/guide/api/getconfig/).

The current official pages expose these specific text inconsistencies for writer/engineering review:

- **StageNow Target URI:** the section description frames the value as the remote destination for an upload, while its input rule calls it the URI of the source file. Confirm the accepted upload URI syntax and filename interaction before editing the rule.
- **Get Scanner Status:** the Return Values sentence says the result is the active DataWedge Profile name, while the result extra is `RESULT_SCANNER_STATUS` and its listed values are scanner states. Correct the copied sentence without changing the documented state list.
- **Get Config:** the Return Values section names `com.symbol.datawedge.api.GET_CONFIG_RESULT`, while the receive-result example checks and reads `com.symbol.datawedge.api.RESULT_GET_CONFIG`. Engineering must verify the actual result key before the prose and sample are aligned.

These are documentation inconsistencies observed in the current public pages, not proof of a device failure or an approved technical correction.

## Field mapping

The shared adapter in `classroom/guidance-intake.js` preserves all 21 source fields under `raw_register_fields` and exposes a normalized view to the browser. `analysis/zebra-case-register.cjs` is a thin Node test/automation wrapper over that same implementation:

| Public register field | Adapter field | Use |
| --- | --- | --- |
| Case ID | `case_id` | Stable cross-system identity; do not mint a replacement ID |
| Feature / Component | `finding.feature` | Product/component hint only |
| Documentation Finding | `finding.description` | Writer finding; not a diagnosis |
| Target TechDocs Page / Section | `documentation.target_url` | Versioned official source candidate |
| Evidence & Missing Content | `finding.evidence_and_missing_content` | Evidence summary and gap statement |
| Original draft TechDocs Action | `finding.original_draft_action` | Proposed writer action, not approved |
| Source type / Source URL / Question | `source` | Public origin and question summary; verbatim-first-post review remains required |
| Revision URL | `documentation.revision_url` | Side-by-side draft/revision preview, not a revision commit |
| Evidence / report URL | `documentation.evidence_report_url` | Provenance/report view |
| Documentation version | `documentation.edition` | Edition of the reviewed document |
| Problem version | `problem_context.reported_version` | Reported environment string; not independently verified |
| Coverage / Issue assessment | `finding` | Scope and assessment notes |
| Revision status / Editorial disposition / Current review decision | `review` | Three distinct review states; do not collapse |
| Device / model validation | `problem_context.device_validation` | Explicit validation boundary |
| Dataset version / Projection checked UTC | `provenance` | Dataset and snapshot provenance |

The adapter preserves shared evidence/report URLs as shared groups instead of treating each case row as independent corroboration. In the current r62 workbook, one report page is shared by `ZF-00924fd080651624` and `ZF-fbf5a630bfcb9f4f`; the adapter exposes both IDs in `provenance.shared_evidence_report_case_ids`.

## Important distinctions

1. `documentation.edition` is not `problem_context.reported_version`. Never copy the former into the installed/runtime version field.
2. The workbook's `Question` field is retained as a case summary. It is not treated as a verbatim original forum first post. The adapter marks `question_status: requires_original_post_review`.
3. `Revision URL` points to a preview/revision surface. It is not a Git commit, immutable revision ID, or approval receipt.
4. `Evidence / report URL` is kept separate from the official TechDocs target. It must not be passed to the answer engine as official source evidence.
5. `Editorial disposition`, `Revision status`, and `Current review decision` remain separate.
6. The public 21-column register does not currently expose a structured `artifact_acquisition`, `channel`, immutable source-file digest, or revision commit SHA. Those fields cannot be safely invented from free-text evidence notes. A future extension should add explicit artifact receipts: acquisition method, original filename, media type, byte length, SHA-256, source URL, retrieved timestamp, and whether the artifact was opened/parsed.
7. No row is automatically eligible for answer generation or blind evaluation. A row first becomes an answer-planning draft only after an operator verifies the original first post and confirms the product/version/source applicability.

## Existing Team Reader binding

The existing `dw62-intent-receiver` reader key maps to the already registered case `ZF-2d4d077ffd880919` (DataWedge 6.2 · Intent Output). The r62 row's case summary, TechDocs target, revision preview, evidence report, and reported version align with the existing bridge's TC700K / Android 6.0.1 / DataWedge 6.2.23 report. The handoff now carries this canonical ID and dataset version; the reader key remains only a presentation route. The Ask & Guide page imports the canonical ID, runtime context and TechDocs URL hint, leaves the selected documentation edition and official source list unset, and displays the revision/evidence/archive links. It auto-runs planning only; the operator must confirm the document edition and source applicability before retrieval. Editing the imported question, context or product clears the case ID to prevent stale attribution. For the linked Intent Output case, it also carries the pinned archive URL, archive Git blob SHA and embedded source-snapshot SHA-256 without duplicating the first-post text; the forum reply is excluded. Reported 6.2.23 is runtime context, while the TechDocs 6.2 edition is a separate hint requiring operator confirmation.

## Case-linked visual and video provenance

The visual storyboard accepts the same normalized case reference from either an imported public r62 row or the Team Reader handoff. A generated video receipt now carries the canonical `case_id`, dataset version, source channel, document edition, reported runtime version, explicit installed-version verification state, question/snapshot status, archive digests, and role-labelled public evidence references. It does not copy the case question or private context into the receipt.

The reference normalizer accepts only `ZF-<16 hex>` IDs from the public r62 dataset and HTTPS links on the approved public source hosts. It keeps the TechDocs target as a hint, separate from the evidence report and revision preview. Required reference roles are recorded with `complete` and `missing_reference_roles`; when a required role is missing, the full case-linked clip is withheld by default while the case-review packet remains exportable. The renderer also rejects an explicitly incomplete case reference if a caller attempts to bypass the UI.

This generic round trip is covered for the existing `dw62-intent-receiver` Team Reader case. It does **not** yet close the separate P0 `NEW-INTEGRATION-01` acceptance for the Enterprise Browser module-acquisition case. That case still needs its canonical r62 `ZF-` ID and exact, edition-scoped evidence links for the API Overview installer path, Setup installer path, and official sample archive. Do not mint an ID or infer a compatible installed runtime. Once the actual register row and sources are confirmed, add them as `additional_evidence_references` with roles `installer_api_overview`, `installer_setup`, and `sample_archive`, and require all three roles before generating its full comparison clip.

## Enterprise Browser 5.6 document-only acquisition review

Ask & Guide now provides a three-source, edition-pinned lesson for acquiring `ebapi-modules.js`. It compares the API Overview host path, Setup host path, and the Sample Apps page's archive listing. The three-page source exception is restricted to this exact topic and edition, while other questions retain the two-source limit. If one selected page is missing or a fresh retrieval omits a required excerpt, the complete comparison is not shown. The lesson does not associate the sources with a fabricated case ID; the full video remains withheld until canonical case mapping is verified. The archive URL is https://techdocs.zebra.com/enterprise-browser/samples/EB_SampleApps.zip (listed by the official Sample Apps page; actual bytes not verified).

## Safe handoff

`toGuidanceDraft(case)` preserves the Zebra case ID and documentation URL as a hint but deliberately leaves product, version, official source URLs, and runtime version context unset. The planner therefore remains in clarification/planning mode until a human supplies and confirms the missing facts.

## Browser import path

The published CSV import in Ask & Guide now detects the 21-column r62 workbook and calls the same adapter exported by `guidance-intake.js` and the Node test wrapper. It offers only the 54 public-forum cases; the three historical Stack Overflow references remain in the imported audit record but are not selectable for answering. The case panel shows the stable ID, dataset version, documentation-edition hint, unverified problem-version note, revision preview, evidence report, and editorial review state. These review fields are display/provenance only; they are not copied into the question or model context. Product hints are displayed for triage but are not auto-selected; unsupported product families remain outside the current Ask & Guide product allowlist.

The initial plan is offline and model-free. Evidence retrieval and model actions are blocked until the operator checks the original first post and confirms that the question text reflects it. The separate public-material consent and source-applicability checks still apply. If the question is edited, origin review resets; the case ID remains as source lineage until the context or product is changed. The full normalized register row and operator review flag are retained in the exported handoff.

## Adjacent experiments in the public archive

Two separate open pull requests in `1235357/zebra-public-site-archive` are authored from the Tmkbs account and target the public archive. They are related research artifacts, not changes to the private practicum application:

- [PR #2 — DataWedge official-document retrieval experiment](https://github.com/1235357/zebra-public-site-archive/pull/2) contains a fixed 12-case DataWedge set (3 archived forum questions and 9 controls), eight short paraphrased, version-pinned TechDocs passages, BM25 top-three retrieval, and a narrow rule-based answer baseline. Its recorded 12/12 label match and 11/11 retrieval checks are regression results for that small fixed set, not an LLM accuracy estimate, a full-page TechDocs index, or device validation. The evidence records are paraphrases, not official source bytes.
- [PR #5 — Portable Evidence Framework and optional localhost lab adapter](https://github.com/1235357/zebra-public-site-archive/pull/5) contains a static review workbench and an optional Python localhost bridge for an OpenAI-compatible endpoint. It sends an editorial case summary and links, not fetched official-document bytes; captured model responses remain unreviewed. The PR explicitly does not establish a live campus/VPN run, private application change, Vercel deployment, or customer acceptance.

The current `zebra-evidence-framework` PR #39 is a separate read-only consumer workspace over the r62 case register. It preserves canonical case IDs and provenance, and adds an answer-side planning/review surface; it does not import the PR #2 paraphrase corpus as authoritative evidence or claim that the older Python adapter is its runtime. Keep these experiments separate until maintainers agree on shared schema, source receipts, review ownership, and reuse rights. The useful integration seam is the stable case ID plus versioned source provenance, not a second copy of the case register.

## Ownership boundary

- Zhentong's practicum owns the case register, public research portal, writer revision previews, and its editorial review state.
- The evidence framework consumes a read-only snapshot and returns answer-planning/evidence-review artifacts keyed by the original `case_id`.
- It must not write into, overwrite, or publish edits to Zhentong's case register or TechDocs revisions.
- Cross-case writer checks are hypotheses until independent case families and counterexamples are reviewed. They are not AI answer-accuracy scores.
