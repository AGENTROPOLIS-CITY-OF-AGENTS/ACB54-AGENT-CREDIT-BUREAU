# ACB54 evidence integrity and predictive research — P0/P1

Scope: public hackathon prototype only. Existing MIT source, direct Nebius client,
published score formula, receipts, frontend and demo are preserved. No provider
calls, deployment, new dependencies for the application, credentials, or authority.
All experiments use fictional data; no human credit or underwriting application.

## MEOEQ

- Mirror: inspected pinned public source at 90da2b3ca5816962d216e6533c9ee9384a26c6ff.
  Existing direct inference, hash chain, deterministic score, manual/fixture labels and
  independent browser verifier remain intact.
- Enhance: GET /api/passport/:agent/evidence-review checks receipt signatures and
  supersession, separates extraction provenance from economic attestation, and
  explicitly abstains. It does not modify the ledger, score or permission state.
  Bounded to 1,000 receipts per request; larger histories return not-checked.
- Optimize: no inference calls, new runtime package, or GPU needed for review.
  Signature verification is still linear in ledger size; load testing and rate
  limiting are outstanding before public deployment.
- Evolve: compare persistence, linear and JEPA candidate on independent seed
  partitions; choose by validation MSE before test evaluation. No self-modification.
- Quantize: deferred; no model qualified and no precision/latency evidence justifies
  numeric quantization.

## STRATA54 separation

1. Observation: Nebius extraction and reported-score input are claims.
2. Integrity: signed bureau receipt, sequence, hash chain and supersession.
3. Attestation: independent operator binding, counterparty acceptance and
   payment confirmation are absent in this prototype. Signature integrity is not truth.
4. Deterministic score: existing formula remains separate from model output.
5. Prediction: synthetic research only; runtime evidence review always abstains.
6. Authority: none; no lending, payment, wallet or execution decision.

D&B business data, LABOR54 work evidence and TAG54 evidence are future adapters,
not wired in this change. Only public, synthetic fixture schemas should be used for
the submission until provenance, licensing, identity joins and permissions are approved.

## JEPA research

Run in an existing Python environment with NumPy 2.3.5:
```sh
python research/jepa54/benchmark.py
node --test test/receipts.test.js test/tokenfactory.test.js test/evidence-review.test.js
```

A small trainable online encoder, EMA target encoder and latent predictor use
an auxiliary reconstruction anchor. A separate probe fits the latent decoder.
Five synthetic seeds; separate training, probe, selection, calibration, test and
hidden-shift partitions per seed; 250 cases in each non-training partition.
The inputs are bounded fictional economic-state vectors, not receipt-derived
real observations. The hidden shift changes targets while preserving the input
distribution; it cannot reliably be detected before observing outcomes.
Intervals use split conformal on per-row maximum absolute errors. Coverage is
not guaranteed under distribution shift. This experiment is not an evaluation
of a pretrained JEPA model, real agent credit risk, or Nebius inference.

| Model | Mean test MSE | ID joint coverage | Hidden-shift joint coverage |
|---|---:|---:|---:|
| Persistence | 0.009092 | 91.44% | 2.00% |
| Linear | 0.001748 | 92.64% | 0.40% |
| JEPA candidate | 0.023701 | 89.76% | 5.12% |

Linear selected 5/5; all target latent ranks 3. JEPA candidate rejected for
promotion, and even the winning baseline is not qualified for deployment.
Two local runs produced byte-identical results.json (SHA-256
d94ce0f4cb2b8a0cd625863496273802f640f5783ac374d8f4c0970354a9b4d4).
No independent witness review is claimed.

## P0 material findings

- The demo slip checks client-chosen scope and holder, not a server-issued
  authenticated credential. It is not production ENTITY54 authorization.
- Current receipts are bureau-signed, but neither counterparty co-signature
  nor an operator registry is present. User input and model extraction do
  not prove actual acceptance. Buyer aliases/sybil identities remain possible.
- Formula counterexample: a fresh fictional agent scores 300; forty late,
  rejected receipts from distinct claimed operators produce 395. This reflects
  depth/breadth in the current formula rather than creditworthy performance.
  No formula change here; require a versioned score redesign and regression/
  monotonicity tests before using the score as an economic trust decision.
- State persistence is a single JSON file and independent head anchoring is
  absent. A signature-valid prefix is not proof of completeness.
- Daily call limit is not a verified dollar cap; actual credits, model
  availability and live Token Factory requests remain unverified.

## Verification and gates

15 focused Node tests passed locally (9 existing, 6 new) from connector-fetched
source. The two original fixture/3D server tests require assets not materialized
in this checkout; complete suite and actual browser smoke remain outstanding.
No live external requests were made in the research; loopback API test only.
Independent review, complete app CI, test data/score redesign, eligibility,
registration, credits and live qualifying inference remain separate gates.
