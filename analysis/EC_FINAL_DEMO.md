# Can evolution improve technical document retrieval?

**Evolutionary Computation · Final project follow-up · December 2026**

The Zebra support assistant needs to find the right technical documentation before it can answer a developer's question. This experiment asks whether evolutionary search can improve that first step.

## 1. Start with a real problem

A developer asked:

> Configure RFID output to report RSSI via broadcast intents in DataWedge

The forum reply cited [Get Config](https://techdocs.zebra.com/datawedge/latest/guide/api/getconfig), but the conventional BM25 ranking placed that topic 32nd among 341 document topic families. The title "Get Config" does not contain the words RFID or RSSI.

| Retrieval method | Rank of Get Config |
| --- | ---: |
| BM25 | 32 |
| Random search | 16 |
| Evolutionary search | 16 |

The question is not simply whether ranking can be improved, but whether **selection, crossover and mutation offer an advantage over trying random weight combinations**.

## 2. What evolves?

A document receives a weighted sum of five matching features. A candidate is a vector of five integer weights (0–15).

| Feature | BM25-only weights | Evolved weights, first fold |
| --- | ---: | ---: |
| Title overlap | 0 | 4 |
| URL path overlap | 0 | 0 |
| Character trigram overlap | 0 | 12 |
| Product match | 0 | 15 |
| Normalized BM25 | 15 | 8 |

The fitness function is mean reciprocal rank (MRR) of the highest-ranked cited topic for each training question. A first-place result contributes 1; tenth place contributes 0.1.

Both search methods start with the same eight candidates, including BM25, and have a budget of 64 distinct, nonzero weight vectors. Evolution selects parents from the four highest-scoring candidates evaluated so far, combines their genes, and mutates one gene. Random search spends the remaining budget on random unseen vectors.

Here is the actual ninth evaluation in the first fold:

```text
Parent A          [13, 0, 3, 6, 13]
Parent B          [ 2, 0, 7, 4,  9]
After crossover   [ 2, 0, 3, 6,  9]
After mutation    [ 2, 0, 3, 2,  9]
                            ^
                   product weight: 6 -> 2
```

The child scored 0.3490, below the previous best of 0.3753. It was evaluated and retained in the search history, but did not replace the best candidate. The following evaluations continued to search for better combinations.

## 3. First experiment: better training, mixed test results

The original dataset contains 40 archived public forum questions. Only 15 have citations that match the document catalog. The 15 are divided into nine groups so that questions citing the same topic family cannot cross between training and test sets.

**Best training MRR, first fold (14 training questions):**

| Evaluations | Random | Evolution |
| ---: | ---: | ---: |
| 8 | 0.3753 | 0.3753 |
| 16 | 0.3755 | 0.4133 |
| 32 | 0.3763 | 0.4146 |
| 64 | 0.4089 | 0.4160 |

**Held-out results across all nine folds:**

| Method | MRR | Top 5 |
| --- | ---: | ---: |
| BM25 | **0.3153** | 5/15 |
| Random search | 0.2472 | 6/15 |
| Evolution | 0.2951 | 6/15 |

Evolution found better training weights than random search in the illustrated fold, and its pooled test MRR exceeded random search in this pilot. But BM25 still had the highest held-out MRR. For example, the cited document for "Import datawedge profile via Intent" fell from rank 1 under BM25 to rank 11 under evolution.

## 4. Follow-up: does the result hold up?

That gap motivated three further checks:

- Repeat the search using ten seeds, rather than relying on one initialization.
- Try two changes to fitness: penalize weight vectors that move away from BM25, and give citation groups equal influence instead of giving each question equal influence.
- Add 60 distinct archived questions, with no role in selecting weights. Seventeen have catalog-matched citations; eight of those have no citation-family overlap with the original 40.

| Method | Original grouped CV | 17 additional cases | 8 unseen-citation cases |
| --- | ---: | ---: | ---: |
| BM25 | 0.3153 | 0.1770 | **0.1788** |
| Equal weights (no search) | **0.3555** | **0.2805** | 0.1761 |
| Random search | 0.2912 | 0.2756 | 0.1709 |
| Evolution | 0.3017 | 0.2760 | 0.1673 |

All entries are MRR. The search-method values average the ten seeds.

<details>
<summary>What happened to the modified fitness functions?</summary>

| Search variant | Original grouped CV | 17 additional cases | 8 unseen-citation cases |
| --- | ---: | ---: | ---: |
| Random, BM25 penalty | 0.2727 | 0.2169 | 0.1748 |
| Evolution, BM25 penalty | 0.2915 | 0.1770 | 0.1788 |
| Random, group-balanced | 0.2943 | 0.2756 | 0.1709 |
| Evolution, group-balanced | 0.2875 | 0.2762 | 0.1677 |

The penalty is 0.1 × (1 − BM25 weight / sum of weights); it is subtracted from the training objective. Group-balanced fitness averages the per-group MRRs. Neither modification establishes a reliable advantage over the simpler baselines.

</details>

## 5. Conclusion

Evolution can improve the training objective under a fixed search budget. That does not mean the resulting retrieval rule generalizes. Here the simpler equal-weight rule performed slightly better on the additional cases, and BM25 performed best among the four main methods on the unseen-citation subset.

The evidence does not justify promoting the evolved weights into the Zebra assistant. The useful outcome is a repeatable way to test that decision, rather than assuming that a more elaborate search algorithm is better.

## Reproduce the experiment

This is an offline course experiment with AI-assisted implementation. It makes no language-model calls and does not modify the customer application. The data are frozen public archive metadata, not generated questions or private support tickets. Citation labels are a proxy for relevance, not independently judged correct answers. The ten seeds reuse the same cases; the additional archive sample is not a blind external benchmark.

**[Verified experiment output and tests](https://github.com/Tmkbs/zebra-evidence-framework/actions/runs/48932082936)** · [Paired review QA](https://github.com/Tmkbs/zebra-evidence-framework/actions/runs/48932082937) · [Experiment PR #37](https://github.com/Tmkbs/zebra-evidence-framework/pull/37)

The December 12 run reproduced the search trace and both result tables; all seven tests in the strategy-evolution test file passed.

```sh
git clone -b experiment/evolution-offline-retrieval-20261204 https://github.com/Tmkbs/zebra-evidence-framework.git
cd zebra-evidence-framework
node analysis/ec-demo.cjs --followup
node --test analysis/test_strategy_evolution.cjs
```

Node 20+; Node 22 in CI. The demo recalculates the experiment from the frozen data.

[Initial experiment and data](evolution-retrieval-pilot.cjs) · [Follow-up experiment and data](evolution-retrieval-followup.cjs) · [Demo](ec-demo.cjs) · [Tests](test_strategy_evolution.cjs)

<details>
<summary>Four-minute live demonstration outline</summary>

| Time | Show |
| --- | --- |
| 0:00–0:40 | The real forum question, cited document, and retrieval task |
| 0:40–1:30 | Five weights, shared initialization, fitness and 64-evaluation budget |
| 1:30–2:15 | Actual parents, crossover, mutation and search trace |
| 2:15–3:00 | Initial held-out comparison |
| 3:00–4:00 | Ten-seed follow-up, additional cases, and decision not to deploy |

Raw results can also be regenerated using `node analysis/evolution-retrieval-pilot.cjs > pilot-results.json` and `node analysis/evolution-retrieval-followup.cjs > followup-results.json`.

</details>
