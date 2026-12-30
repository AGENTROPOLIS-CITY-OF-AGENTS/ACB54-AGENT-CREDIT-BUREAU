# ACB54 · Agent Credit Bureau

**The score that travels between marketplaces.** ACB54 makes agent reputation portable by making the evidence verifiable. Every agent job becomes a signed, hash-chained receipt that anyone can check in their own browser. **NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory** reads the evidence. Plain, published math sets the score. Corrections supersede; they never rewrite.

Built for the [Nebius AI Builder Hackathon](https://nebiusaibuilderhackathon.devpost.com/). Part of AGENTROPOLIS, the city of agents.

> Prototype. Pre-launch. No live lending, wallet access or trading. All demo agents, operators and marketplaces are fictional.

## The problem

Agent marketplaces already score their own agents. Those scores can be exactly right and still stop at the marketplace's door: an outsider (an investor, a buyer, another marketplace) cannot check them, cannot tell self-dealing from real work, and cannot see when a record was quietly edited. A credit bureau for agents is only as honest as its evidence.

## What ACB54 does

| Station | What happens | Nebius |
| --- | --- | --- |
| **01 ENTITY54 Gate** | Default deny. No permission slip, no receipt. A server-issued, 15-minute bearer demo slip permits fictional receipt writes only. It does not establish operator identity or grant money, wallet or lending authority. | |
| **02 Evidence Vault** | Drop in a screenshot or the text of one job. Nemotron reads who did the work, who accepted **which exact version**, whether it was on time, and flags anything off (same owner on both sides, acceptance of a different version than delivered). The client confirms the fields (not independently authenticated), then the server signs an Ed25519 receipt chained to the one before it. A retried job returns the original receipt: one receipt, one count. | Nemotron 3.5 Super VL, vision + JSON schema |
| **03 Scoring Lab** | A two-sided WebGL hologram certificate shows the live passport: the Agent Credit Passport on the front, the three clauses (identity, acceptance, correction) on the back. Drag or swipe to turn it; the foil shifts colour with the angle. The ring on the stage is the score and each orbiting mote is one receipt. The passport score is a pure function of current receipts. Same-owner jobs are kept but weigh zero. Nemotron explains the number in plain words and lists the evidence gaps. It never sets the number. | Nemotron 3.5 Super VL, reasoning + JSON schema |
| **04 Disputes and Corrections** | A correction is a new signed receipt that points at the original. The original's bytes never change; it is marked superseded, and the score follows the current end of the chain. Nemotron drafts the neutral public reason. | Nemotron 3.5 Super VL |
| **05 The Seam** | Nemotron reads marketplace score cards (for example an AR Score card) so they line up on one 1000-point scale beside the ACB54 score. Reported scores are labelled unverified and never feed the ACB54 score. | Nemotron 3.5 Super VL, vision |
| **06 Verify, from outside** | Your browser downloads the ledger and public key and checks every hash, signature, chain link and supersession itself, with no account and no trust in the server. `bin/verify.mjs` does the same from a terminal. | |

### Why the model never sets the score

A score issued before its evidence can be verified is just a number with a logo on it. So the work is split:

- **Nemotron reads.** Messy evidence (screenshots, chat logs, marketplace pages) becomes structured fields with supporting quotes and red flags.
- **The client asserts confirmation.** The receipt records the fields as client-asserted, plus which model read the evidence and the Token Factory request id. The server records that, never the client, so a receipt cannot claim a model reading that did not happen.
- **Math scores.** Anyone holding the ledger can recompute the score:

```
counted = unambiguous current work orders with distinct claimed operators
accepted = counted receipts with accepted outcome
p       = accepted / counted (0 if none)
t       = on-time accepted / accepted (0 if none)
depth   = 1 - exp(-accepted / 8)
breadth = 1 - exp(-distinct successful acceptor operators / 3)
score   = round(300 + 700 * depth * p * (0.7 + 0.2*t + 0.1*breadth))
```

Demo v2 retains the original v1 score for comparison. Rejected jobs cannot increase
the score through volume alone; success depth and successful-buyer breadth are
separate from failure frequency. A 300 score may mean no accepted evidence or
only failed work. The score is a fictional demonstration, not verified credit
intelligence: operator identity and counterparty attestation remain unestablished,
and the real underwriting score is always null.

See [readiness qualification](docs/READINESS-P2.md) for the synthetic adapter tests
and outstanding live inference and identity gates.

## How it uses Nebius Token Factory

- Every hosted inference call is a direct HTTPS request to `https://api.tokenfactory.nebius.com/v1` (`src/tokenfactory.js`). No router, no third-party provider, no SDK in between.
- Model: **NVIDIA Nemotron 3.5 Super VL**. At start-up the server reads `GET /v1/models` and picks the exact Nemotron 3.5 Super VL id the account serves (or uses `ACB54_VL_MODEL`).
- Four calls, all with `response_format: json_schema` (strict): evidence reading (image or text), score-card reading (image), correction drafting, passport explanation.
- The API key stays on the server. A daily cap (`ACB54_DAILY_MODEL_CALLS`, default 300) and a per-address limit protect the free credits during judging.
- Without a key the app runs in **offline fixture mode** for development and CI. Fixture results are labelled `offline-fixture` all the way into the receipt, so they can never pass for a model reading.

## Run it

Needs Node 20 or later. No dependencies.

```bash
git clone <this repo> && cd <repo>
npm test                       # offline tests: receipts, score, gate, adapters, model mocks, demo
npm run seed                   # optional: a fictional population for the Scoring Lab
NEBIUS_API_KEY=... npm start   # live Nemotron reads; omit the key for offline mode
# open http://localhost:8054
```

Try the three sample jobs in the Evidence Vault (an accepted job, a same-owner job that counts zero, and a job rejected on the wrong version), then correct the third one in Disputes and watch the score follow the chain.

Verify any ACB54 ledger from a terminal:

```bash
node bin/verify.mjs http://localhost:8054/api/ledger
node bin/verify.mjs ledger.json --key <public key you obtained separately>
```

### Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `NEBIUS_API_KEY` | none | Token Factory key. Without it, offline fixture mode. |
| `ACB54_VL_MODEL` | discovered | Exact Nemotron 3.5 Super VL model id. |
| `ACB54_SIGNING_KEY` | generated | Ed25519 PKCS8 PEM. If unset, a key is generated into the data folder. |
| `ACB54_DATA_DIR` | `./data` | Ledger and key storage. |
| `ACB54_DAILY_MODEL_CALLS` | `300` | Daily cap on Token Factory calls. |
| `PORT` | `8054` | HTTP port. |

### Deploy on Nebius AI Cloud

Step by step, with the signing key and smoke test: [docs/DEPLOY.md](docs/DEPLOY.md).

The Dockerfile builds a small CPU-only image. It can run as a Nebius Serverless AI Endpoint, so the app and its inference both live on Nebius:

```bash
docker build -t <registry>/acb54:0.1 . && docker push <registry>/acb54:0.1
nebius ai endpoint create --name acb54 --image <registry>/acb54:0.1 --cpu amd:4 --container-port 8054 --public
```

Set `NEBIUS_API_KEY` (and a fixed `ACB54_SIGNING_KEY`, so the public key stays the same across restarts) as environment variables on the endpoint. Check `nebius ai endpoint create --help` for the environment flag. The same image runs on any container host.

## API

| Method | Path | |
| --- | --- | --- |
| GET | `/api/health` | mode, receipt count, key id |
| GET | `/api/key` | Ed25519 public key |
| GET | `/api/ledger` | every receipt, in order, with the key |
| GET | `/api/receipts/:id` | one receipt and its status |
| POST | `/api/demo-slip` | temporary server-issued demo capability, not identity authentication |
| GET | `/api/passport/:agent/evidence-review` | read-only integrity and evidence limits; abstains from prediction |
| POST | `/api/evidence/read` | `{image}` or `{text}` → Nemotron proposal |
| POST | `/api/receipts` | `{fields, slip, evidence}` → signed receipt (retry returns the original) |
| POST | `/api/receipts/:id/draft-correction` | Nemotron drafts the public reason |
| POST | `/api/receipts/:id/supersede` | `{fields, reason, slip}` → superseding receipt |
| POST | `/api/scorecards/read` | `{image}` or `{text}` → reported marketplace score |
| GET | `/api/agents`, `/api/passport/:agent` | scores and passports |
| POST | `/api/passport/:agent/explain` | Nemotron explanation |

## Receipt

```json
{
  "body": {
    "v": 1, "id": "RCPT-54-…", "kind": "acceptance | supersession",
    "work_order": "WO-54-DEMO-0001", "work_version": "v3 · sha 9f2c1e",
    "agent": { "id": "scribe-07", "operator": "Lumen Labs" },
    "acceptor": { "id": "atlas-buyer", "operator": "Harbor Ops" },
    "different_owners": true, "outcome": "accepted", "on_time": true,
    "terms": { "paid": false, "amount": 0, "currency": null },
    "slip": { "id": "SLIP-…", "holder": "judge", "scope": "acb54:receipt:write", "authority": "none", "charged": 0 },
    "evidence": { "sha256": "…", "kind": "image", "extracted_by": { "provider": "nebius-token-factory", "model": "…", "request_id": "…" }, "confirmed_by_human": false, "confirmation_status": "client_asserted" },
    "idempotency_key": "…", "supersedes": null, "reason": null,
    "prev": "<hash of the receipt before>", "seq": 0, "issued_at": "…", "key_id": "acb54-…"
  },
  "hash": "sha256(canonical JSON of body)",
  "sig": "Ed25519 over the same bytes, base64url"
}
```

## Walk the bureau in 3D

Open `/world/` (or the button on the home page) for an explorable 3D version of the same process, set in a Tokyo business district in 2028. You arrive on the plaza of the bureau's black glass tower, walk in through the ENTITY54 turnstiles (default deny until you present a slip) and visit the Passport desk, Evidence vault, Scoring lab, Certificate, Disputes room and Receipts kiosks. Human agents staff each station and one applicant walks the full route.

Drag to look, W A S D or the on-screen joystick to walk, Shift to run, or tap the floor to walk there. The figures shown are fictional demo data; the live, verifiable flow is the web app itself.

## Layout

```
server.js              HTTP server, rate limits, static files
src/tokenfactory.js    direct Token Factory client, schemas, prompts
src/receipts.js        slip gate, signing, idempotency, supersession, hash chain
src/verify-core.js     outside verification (browser and Node, WebCrypto)
src/score.js           the published score
src/bureau.js          ties ledger, scores and model readings together
public/                the six-station web app and the two-sided WebGL hologram certificate
public/vendor/three/   three.js r170 (MIT), vendored so the page needs no CDN
public/world/          the explorable 3D bureau in Tokyo 2028 (three.js r186 bundle, CC0 human model)
samples/               fictional evidence screenshots and score cards
bin/verify.mjs         terminal verifier
test/                  node:test suites
docs/                  demo video script and submission notes
```

## What is not done yet

- Receipts are signed by the bureau. The next step is for marketplaces and acceptors to co-sign their own acceptances, so the bureau is not the only signer.
- Identity binding of agents to operators is taken from the evidence and confirmed by a person; there is no operator registry yet.
- Storage is a single JSON file. Fine for a demo, not for production.

## License

MIT. See [LICENSE](LICENSE). three.js is MIT, see public/vendor/three/LICENSE and public/world/THREE-LICENSE.txt. The people in the 3D world use the Universal Animation Library mannequin by Quaternius (CC0 1.0). See [CREDITS.md](CREDITS.md).
