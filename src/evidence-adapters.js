// Research-only fixture adapters. No network, credentials, ledger writes or authority.
// This is an ACB54 proposed interchange envelope, not a provider's native schema.
import { verify, createPublicKey } from 'node:crypto';
import { canonical } from './canonical.js';
import { sha256 } from './receipts.js';
const deny = reason => ({status:'blocked',reason,score_effect:'none',authority:'none'});
const result = (source,details) => ({status:'SYNTHETIC_VERIFIED',source,details,
  score_effect:'none',authority:'none',independently_attested_economic_activity:false});
const id = x => typeof x==='string' && /^[a-zA-Z0-9_.:-]{1,120}$/.test(x);

// Registry is injected by the independent test harness, never derived from the envelope.
// It must contain distinct trusted operator keys with roles. Real trust enrollment is absent.
export function qualifyLabor(envelope, {registry=new Map(), now=Date.now(), seen=new Set()}={}) {
  try {
    const b=envelope?.body, signatures=envelope?.signatures;
    if (!b || b.version!==1 || b.domain!=='ACB54:LABOR54:synthetic:v1' || b.synthetic!==true ||
        !id(b.event_id) || !id(b.work_order) || !id(b.work_version) || !id(b.agent_id) ||
        !id(b.supplier_operator) || !id(b.acceptor_operator) || b.supplier_operator===b.acceptor_operator ||
        !id(b.reconciler_operator) || [b.supplier_operator,b.acceptor_operator].includes(b.reconciler_operator) ||
        !/^[0-9a-f]{64}$/.test(b.evidence_sha256??'') ||
        b.delivered!==true || b.accepted!==true || b.settled!==true || b.reconciled!==true ||
        !Number.isSafeInteger(b.amount_minor) || b.amount_minor<0 ||
        !Number.isSafeInteger(b.issued_at) || !Number.isSafeInteger(b.expires_at) ||
        b.issued_at>now || b.expires_at<=now || b.expires_at-b.issued_at>86400000 ||
        !Array.isArray(signatures) || signatures.length!==3) return deny('invalid synthetic labor envelope');
    const key=b.event_id;
    if(seen.has(key)) return deny('duplicate event');
    const expected={supplier:b.supplier_operator,acceptor:b.acceptor_operator,reconciler:b.reconciler_operator};
    const bytes=Buffer.from(canonical(b));
    const roles=new Set(), keys=new Set();
    for(const sig of signatures) {
      if(!Object.hasOwn(expected,sig.role) || roles.has(sig.role) || sig.operator!==expected[sig.role]) return deny('role mismatch');
      const member=registry.get(sig.operator);
      if(!member || member.role!==sig.role) return deny('untrusted operator');
      const pk=createPublicKey(member.public_key);
      if(pk.asymmetricKeyType!=='ed25519') return deny('unsupported key');
      const fingerprint=sha256(pk.export({type:'spki',format:'der'}));
      if(keys.has(fingerprint)) return deny('shared operator key');
      if(typeof sig.signature!=='string' || !/^[A-Za-z0-9_-]{86}$/.test(sig.signature) ||
        !verify(null,bytes,pk,Buffer.from(sig.signature,'base64url'))) return deny('signature mismatch');
      roles.add(sig.role);keys.add(fingerprint);
    }
    seen.add(key);
    return result('LABOR54',{event_id:b.event_id, work_order:b.work_order, agent_id:b.agent_id,
      envelope_sha256:sha256(bytes), settlement:'synthetic-reconciled'});
  } catch {return deny('malformed or invalid labor envelope');}
}
export function qualifyDnbFixture(input) {
  // Fictional identifiers intentionally do not resemble D-U-N-S Numbers.
  if(input?.synthetic!==true || input.source!=='DNB_MCP_FIXTURE' ||
      !/^DEMO-BIZ-[A-Z0-9]{1,30}$/.test(input.business_ref??'') ||
      typeof input.business_name!=='string' || !input.business_name.startsWith('Fictional ') ||
      input.business_name.length>100 ||
      !['resolved','unresolved'].includes(input.resolution)) return deny('synthetic fixture only');
  return result('D&B-MCP-FIXTURE',{business_ref:input.business_ref,business_name:input.business_name,
    resolution:input.resolution,identity_binding:'not-established'});
}
export function qualifyTag54() {
  return deny('TAG54 native contract and owner not established; no identity or financial inference');
}
