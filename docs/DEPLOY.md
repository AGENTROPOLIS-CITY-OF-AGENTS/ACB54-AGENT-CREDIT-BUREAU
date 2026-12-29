# Deploy the live demo

Judges need a link they can open with no account. These steps put the app and its inference on Nebius. Every step that uses a key or an account is done by the repo owner.

## 1. Get a Token Factory key

1. Join the free Nebius Builder Program from the hackathon page ($25 Token Factory + $25 AI Cloud credits; approval can take up to two business days).
2. In Token Factory, create an API key. Keep it private. It goes only into the server's environment, never into the browser or the repo.
3. In the Token Factory model list, copy the exact id of **NVIDIA Nemotron 3.5 Super VL**. The app discovers it on its own, but setting `ACB54_VL_MODEL` removes the guess.

## 2. Make a fixed signing key

Receipts are signed with an Ed25519 key. Keep one key for the whole judging period, so the public key judges verify against never changes.

```bash
node -e "const c=require('crypto');process.stdout.write(c.generateKeyPairSync('ed25519').privateKey.export({format:'pem',type:'pkcs8'}))" > acb54-signing-key.pem
```

Store the file somewhere private. Do not commit it.

## 3. Smoke test locally

```bash
NEBIUS_API_KEY=... ACB54_SIGNING_KEY="$(cat acb54-signing-key.pem)" npm run seed
NEBIUS_API_KEY=... ACB54_SIGNING_KEY="$(cat acb54-signing-key.pem)" npm start
```

The badge in the top corner must read **LIVE · NEBIUS TOKEN FACTORY · …Nemotron…**. Read each sample in the Evidence Vault and the two score cards in The Seam. Every reading should show "Read by … on Nebius Token Factory · request …".

## 4. Run it on Nebius AI Cloud

Build and push the image to a registry Nebius can pull from, then create a CPU Serverless AI Endpoint:

```bash
docker build -t <registry>/acb54:0.2 .
docker push <registry>/acb54:0.2
nebius ai endpoint create --name acb54 --image <registry>/acb54:0.2 --cpu amd:4 --container-port 8054 --public
```

Set these environment variables on the endpoint (see `nebius ai endpoint create --help` for the flag):

| Variable | Value |
| --- | --- |
| `NEBIUS_API_KEY` | your Token Factory key |
| `ACB54_SIGNING_KEY` | contents of `acb54-signing-key.pem` |
| `ACB54_VL_MODEL` | the exact Nemotron 3.5 Super VL id (optional) |
| `ACB54_DAILY_MODEL_CALLS` | `300` or whatever the credits allow |

Leave token auth off for this endpoint, or judges will not be able to open it. The daily cap and per-address limit protect the credits instead.

The ledger lives inside the container, so it resets when the endpoint restarts. The container seeds the fictional population on each fresh start, and the public key stays the same because the signing key is fixed.

## 5. Before submitting

- Open the endpoint URL on a phone and a laptop. Check the badge says LIVE.
- Run `node bin/verify.mjs https://<endpoint>/api/ledger --key <public key from /api/key>`.
- Put the endpoint URL in the README "Try it" line and on Devpost.
