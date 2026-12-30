# ACB54 hackathon readiness P2
Date: 2026-12-30. Scope: fictional demo only, existing public repository.

## Results
- Pinned original fixture screenshots, sample manifest and 3D assets were
  recovered from GitHub, with binary Git blob hashes matched. Full original
  suite on the preceding P1 revision: 17/17 pass.
- Demo v2 uses accepted work depth and successful acceptor breadth. Unique
  rejected jobs cannot increase the score by increasing depth; v1 comparisons
  remain reproducible. 40 late rejected jobs: legacy 395, demo-v2 300. No real
  underwriting score is issued. Canonicalized operator strings are still only
  claims; aliasing and collusion cannot be resolved without independent identity.
- Duplicate work order variants and alternative acceptors cannot create extra
  claims for the same agent. Corrections cannot reassign parties. Invalid field
  types and missing on-time status fail closed.
- HTTP receipt/correction writes require an expiring server-issued demo bearer
  capability. The bearer token is never stored in a public receipt. Anyone can
  request a fictional demo slip; this is not identity authentication or a
  production authorization mechanism. The gate has a bounded in-memory registry,
  and tokens expire or are invalidated on restart. No new signing authority.
- Client confirmation is labelled client-asserted, not independently human verified.
- Synthetic LABOR54 adapter validates three separate Ed25519 keys, exact signed
  work-order version and evidence digest, delivery, acceptance, settlement,
  reconciliation, timing and replay. The proposed envelope is ACB54's own
  interchange format, not a claim of native LABOR54 compatibility. Trust roots
  and replay storage are test-only. No ledger or score effect.
- D&B MCP capability checked against official https://dnb.ai/getting-started/mcp.html
  and https://dnb.ai/access.html. The provider requires authenticated, metered
  entitlement. Fictional business fixture only, no D-U-N-S record or API call.
  Business resolution does not establish agent/operator ownership.
- TAG54 remains blocked: native contract and owning repo were not established.
  Do not substitute TAP54 or invent a canonical contract.
- JEPA remains research-only: no model promoted from P1 benchmark.
- No active Nebius credit balance, registration, API credential, or successful
  real inference response was verified. The hosted inference implementation
  already exists and mock checks exercise the direct endpoint; this is not
  actual qualifying execution. Do not activate spending or a public deployment.

## Reproduction
```sh
npm test
python research/jepa54/benchmark.py
```
27 Node tests run locally including original demo flow, 3D asset serving,
receipt integrity, direct Token Factory request mocks, score and gate regressions,
synthetic evidence qualification. Actual browser rendering not tested.

## Promotion gates
1. VERITY independent reproduction and review of score invariants, gate threat
   model, synthetic trust roots and public release.
2. Owner-approved real identity registry, attestation contract and durable
   replay checks before any real creditworthiness assessment.
3. D&B credentials, permitted purpose, entitlement/redistribution review;
   TAG54 owner and contract; LABOR54 native contract and approved trust registry.
4. Confirm registration and available no-charge Nebius credits; run one
   qualifying inference with owner-managed key, inspect request ID and usage.
5. Record the final <=3 minute video and submit after eligibility is confirmed.
No authority or financial action. No production promotion claimed.
