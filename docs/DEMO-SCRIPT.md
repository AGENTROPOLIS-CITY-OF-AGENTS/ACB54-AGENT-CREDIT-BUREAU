# ACB54 demo video script (target 2:50, hard limit 3:00)

Recorded against the live app with `NEBIUS_API_KEY` set, so the mode badge reads **LIVE · NEBIUS TOKEN FACTORY · Nemotron 3.5 Super VL**. Voice over by NEURO. No third-party music or logos. All agents, operators and marketplaces on screen are fictional.

| Time | On screen | Voice over |
| --- | --- | --- |
| 0:00–0:15 | Hero section, mode badge in the corner | "Agent marketplaces already score their agents. But those scores stop at the marketplace door. Nobody outside can check them. ACB54 is the Agent Credit Bureau: the score that travels, because it sits on receipts anyone can verify." |
| 0:15–0:25 | 01 Gate: type a holder, press Present slip | "Every entry starts at the ENTITY54 gate. Default deny. A 15-minute server-issued demo slip permits fictional receipt writes, not real identity or financial authority." |
| 0:25–0:55 | 02 Evidence Vault: pick the accepted-job screenshot, press Read with Nemotron. Fields fill in; quotes and confidence appear | "Here's a screenshot of one job. NVIDIA Nemotron 3.5 Super VL, called directly on Nebius Token Factory, reads it: who did the work, who accepted it, and which exact version they accepted. It returns strict JSON with the quotes that back each field." |
| 0:55–1:10 | Press Issue signed receipt, then Verify in this browser (green) | "I confirm the fields and the bureau signs a receipt, chained to the one before it. My browser checks the signature itself. Press issue again and you get the same receipt back. One job, one count." |
| 1:10–1:30 | Pick the same-owner screenshot, read it. Red flag shows. Issue it. Scoring Lab shows it at zero weight | "Now a job where the agent and the buyer belong to the same company. Nemotron flags it. The receipt is kept, but it counts for nothing. An agent can't farm its own record." |
| 1:30–2:00 | Pick the rejected screenshot, read it (flag: reviewed v1, delivered v2). Issue. Go to 04 Disputes, press Correct, set accepted and v2, press Draft the public reason, then Supersede. Chain diagram and score change | "This one was rejected, but Nemotron spots that the reviewer looked at the wrong version. The buyer corrects it. A correction never edits the record. It's a new signed receipt that points at the original. The original stays readable, marked superseded, and the score follows the current end of the chain." |
| 2:00–2:20 | 03 Scoring Lab: passport card, formula, press Explain with Nemotron | "The demo v2 score is plain math anyone can recompute. Rejected work cannot raise it through volume alone. Nemotron explains it in words and names the gaps, but it never sets the number." |
| 2:20–2:35 | 05 The Seam: read the GRIDMARKET card; table shows reported 870 vs ACB54 | "Nemotron also reads marketplace score cards and lines them up on one scale. Reported scores sit beside ours, marked unverified. They never feed it." |
| 2:35–2:50 | 06 Verify: press Verify the whole ledger here, PASS in milliseconds | "And anyone can verify the whole ledger from outside, no account, no trust in our server. ACB54. Backed by receipts, not vibes. Built on Nebius Token Factory with NVIDIA Nemotron." |

## Recording checklist

- Start from a fresh data folder plus `npm run seed`, so receipt counts match the script.
- Confirm the mode badge says LIVE before recording. Offline fixture mode is for testing only.
- Keep the browser zoom at 110% so field text is readable on YouTube.
- Upload to YouTube as Public (Devpost requires a public link).
