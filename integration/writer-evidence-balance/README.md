# Writer findings: evidence balance integration

Use the team's existing writer-findings workflow as the product baseline. This is an optional small addition, not a replacement extension.

- Retain the existing case/archive validation, stable case and revision identities, UI workflow, exports, permissions and customer approval boundaries.
- Let the operator select supporting candidate reviews, counterexamples and unresolved reviews separately.
- Validate all groups together and separately using the existing family summarizer. Reject a stable case assigned to multiple roles, even across revisions; show source overlap across roles.
- Add the `evidenceBalance` field to the existing family summary; keep prior fields intact.
- Never treat selected roles or source counts as verified recurrence, defect prevalence, customer outcomes or approved recommendations.

Verification: the separately shared v0.49.1 source candidate passed all 170 existing Node tests and four new tests (174 total), including the actual two-case exports. On the two selected document-discovery cases, the illustrative reviewer assignment was one supporting candidate and one unresolved case, with no forum links and no established independent recurrence. No new model calls. The managed Chromium environment did not allow unpacked extension installation, so the modified UI still needs actual browser QA by the team. No production or customer release.

Only the new standalone module is committed here. The team's privately shared extension source and test artifacts are not published in this public repository. The team should review and merge the patch into its own active version.
