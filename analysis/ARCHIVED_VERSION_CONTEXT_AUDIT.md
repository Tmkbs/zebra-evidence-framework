# Supplementary archive audit — version context

This supplement is separate from the existing three-case pattern snapshot. On November 26, 2026, four archived developer first posts were inspected at a pinned public archive commit. The current intake also reads the published 57-row export and joins reviewed context by public ID and original forum URL. No replies were used to infer original context. No claim of a random or held-out sample, live model run, semantic annotation by an independent human, or device verification is made.

| Report | Observed version context |
|---|---|
| TC26 EMDK/Xamarin | A 7.0 tutorial is linked, but installed SDK version is not stated. |
| TC52 MultiBarcode | The 6.2 API constant appears in code; the installed DataWedge release is not stated. |
| Android web integration | Target configurations are not finalized; this is a design question, not a failed device. |
| DataWedge Intent Output | The author explicitly reports DataWedge 6.2.23. This is a counterexample to asking every user for an installed version. |

The four report groups are distinct in the inspected archive. Two troubleshooting reports lack an installed release and one supplies it. The design-stage report forms a separate planning group below the recurrence threshold. This is a supplementary **recurring candidate**, not a validated global pattern and not evidence that the documentation has an error. Do not add these counts to the earlier three-case study, because overlap has not been audited. The case records provide short quotes, exact archive file paths and blob digests. Human/team review remains pending.

The planner uses `version` for the selected documentation edition and `version_context` for the reported release or planned target. A bare TechDocs link produces an edition hint. When a case carries structured context, the operator separately confirms source applicability before retrieval. An author-reported release has no device verification.

Three additional first posts supply development regression cases outside the original four-case recurrence count. A keystroke failure reports DataWedge 13.0.325, a Free Form OCR integration references the 11.2 documentation while planning a target, and a smart-battery API sample request reports no failed installation. Their source URLs, pinned archive paths and blob IDs are in `additional_context_cases`.

To recompute:
```
node analysis/reviewed-pattern-audit.cjs analysis/archived-version-context.json archived-pattern-report.json
node --test analysis/test_reviewed_pattern_audit.cjs analysis/test_public_version_context.cjs
npm run batch -- --csv zebra-cases.csv --output public-context-replay --mode offline
```

The public CSV run records the input and skip counts and number of rows with forum URLs or supported edition hints in `batch-report.json` under `csv_intake`.
The reusable miner groups explicit source-inspected observations of any pattern ID, merges duplicate/shared forum URLs and archive blobs, separates positive, negative and conflicting groups, retains exclusions, and never marks a pattern validated. It automates counting and provenance, not semantic review or autonomous strategy learning. Future records require explicit original-source inspection and a supporting or counterexample annotation. All records here are based on public sources and should be reviewed before a client presentation.
