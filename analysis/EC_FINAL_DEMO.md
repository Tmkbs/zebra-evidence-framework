# EC final demonstration — Zebra document retrieval

This is the course experiment, not the Zebra customer release. It uses archived public forum titles and archived official document topic families, not a generated benchmark, private tickets, a live model or devices.

## Reproduce in Node 20+ (Node 22 in CI)

```sh
node analysis/ec-demo.cjs
node analysis/ec-demo.cjs --followup
node --test analysis/test_strategy_evolution.cjs
```

The demo recomputes results from the frozen datasets. It shows the first citation-group fold, selected **before** looking at performance, the shared initial pool, one actual accepted child, its parents and crossover mask, the mutated gene, training fitness at equal evaluation budgets, and all-fold held-out metrics. The optional follow-up reruns all ten seeds and all six search configurations. The raw JSON commands remain available:

```sh
node analysis/evolution-retrieval-pilot.cjs > pilot-results.json
node analysis/evolution-retrieval-followup.cjs > followup-results.json
```

## Four-minute recording / live demonstration

| Time | Show | Explain |
|---|---|---|
| 0:00–0:40 | Dataset and task printed by the command | Why a forum question must retrieve applicable TechDocs. 40 questions, 341 document families, 15 citation-matched questions in nine groups. The other 25 cannot be scored by this proxy. |
| 0:40–1:30 | Five weights and eight initial candidates | The genotype is five bounded integer feature weights. Fitness is mean reciprocal rank on training questions. Random and evolutionary search share the initial candidates and the same 64-evaluation budget. |
| 1:30–2:15 | Actual recorded child and fitness trace | The optimizer chooses parents from the four best evaluated candidates, performs uniform crossover and changes one gene; the child is not fabricated for a slide. Retain evaluated candidates and select the best by training fitness. |
| 2:15–3:00 | Held-out results | Compare BM25, random search and evolution. Explain that the pilot improves over random search but not BM25, so no learned weights should be promoted. |
| 3:00–4:00 | Optional follow-up output | A further 60 archived questions supply 17 eligible cases and eight with no previous citation-family overlap. Compare BM25, equal weights, random and evolution across ten seeds; discuss how results depend on the split and why equal weights matter. |

Do not describe the tests as proof of better Zebra answers. Labels identify cited topic families, not independent human relevance judgments. The additional set is an archive-order sample, not a blind external benchmark. Ten seeds are repeated searches on the same cases. The separate strategy-order experiment has not completed independent live-model fitness review. No result changes the customer application or its evidence gates.

The full pilot/follow-up scripts retain the data source commit, seeds, ranks and traces for audit. The presentation wrapper does not introduce a second search algorithm.
