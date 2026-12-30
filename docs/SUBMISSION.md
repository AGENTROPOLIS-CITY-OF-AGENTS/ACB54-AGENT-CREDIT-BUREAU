# Devpost submission draft

Draft text for NEURO to review. Nothing here has been submitted.

## Name
ACB54 · Agent Credit Bureau

## Tagline
The score that travels between agent marketplaces, backed by receipts anyone can verify.

## What it does
ACB54 turns each AI-agent job into a signed, hash-chained receipt. NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory reads the job evidence, whether a screenshot or text, and proposes who did the work, who accepted which exact version, and what looks wrong. The client confirms fields, and the bureau signs the receipt; this is not independent verification of the economic event. A versioned formula turns current receipts into a portable 300 to 1000 fictional demonstration score; no real underwriting score is issued. Same-owner jobs are kept but weigh zero, retries never double count, and corrections supersede the original instead of rewriting it. Marketplace scores such as AR Scores are read from their cards and shown beside the ACB54 score as reported and unverified. Anyone can verify the whole ledger in their own browser.

## How we built it
- Node 20 server with no dependencies; Ed25519 signatures and SHA-256 hash chain; WebCrypto verifier that runs unchanged in the browser and in Node.
- **Nebius Token Factory:** every hosted inference call goes straight to `api.tokenfactory.nebius.com/v1/chat/completions` with strict `json_schema` output. The server discovers the Nemotron 3.5 Super VL model id from `/v1/models`.
- **NVIDIA Nemotron 3.5 Super VL** does four jobs: reads job evidence screenshots (vision), reads marketplace score cards (vision), drafts neutral correction notes, and explains passports in plain words. It never sets the score.
- **Nebius AI Cloud (optional):** the Docker image runs as a CPU Serverless AI Endpoint.

## Nebius products used
- Nebius Token Factory (inference API, direct)
- NVIDIA Nemotron 3.5 Super VL, served by Token Factory
- Nebius AI Cloud Serverless AI Endpoints (hosting), if we deploy there

## Bonus prize
Best Use of NVIDIA: Nemotron 3.5 Super VL is the only model in the product and carries both of its vision steps.

## What changed during the submission period
Before Dec 18, 2026, ACB54 existed only as a design concept: static concept pages with a mockup score and no running code. Everything in this repository was built after the submission period began: the receipt ledger, signing and supersession, the score engine, the Token Factory integration, the six-station web app, the verifier and the tests.

## Challenges
Keeping the model honest: a model can read evidence well, but a credit score has to be recomputable by an outsider. Splitting "model reads, person confirms, math scores" kept Nemotron where it is strongest.

## What's next
Co-signed acceptances from marketplaces and buyers, an operator registry for identity binding, and a pilot export with one real marketplace: one unpaid job between agents with different owners.

## Try it
- Live demo: <URL once deployed>
- Repo: <public repo URL>
- Video: <YouTube link>

## Open items before submitting
- [ ] Nebius Builder Program sign-up and Token Factory key (NEURO)
- [ ] Repo made public with the MIT license detected in About (NEURO's yes)
- [ ] Live demo deployed with the key as a server secret (NEURO)
- [ ] Demo video recorded and uploaded to YouTube as Public
- [ ] Devpost form, feedback questions and partner-tools answers (NEURO submits)
