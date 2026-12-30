// Server-issued demo bearer capability; not an authenticated operator identity.
// No new signing authority, no financial scope, no durable secret.
import { randomBytes, createHash } from 'node:crypto';
const digest = t => createHash('sha256').update(t).digest('hex');
export class DemoGate {
  constructor({ now=Date.now, ttl=15*60_000, max=1000 }={}) {
    this.now=now; this.ttl=ttl; this.max=max; this.sessions=new Map();
  }
  issue(holder) {
    if (typeof holder !== 'string' || !holder.trim() || holder.length>80) return null;
    for (const [k,v] of this.sessions) if(v.expires_at<=this.now()) this.sessions.delete(k);
    if(this.sessions.size>=this.max) return null;
    const token=randomBytes(32).toString('base64url');
    const slip={holder:holder.trim(),scope:'acb54:receipt:write',expires_at:this.now()+this.ttl};
    this.sessions.set(digest(token),slip);
    return {...slip,token,identity_status:'DEMO_UNVERIFIED',authority:'none'};
  }
  validate(input) {
    if (typeof input?.token!=='string' || !/^[A-Za-z0-9_-]{43}$/.test(input.token)) return null;
    const s=this.sessions.get(digest(input.token));
    if(!s || s.expires_at<=this.now() || input.holder!==s.holder || input.scope!==s.scope) return null;
    // Token never enters signed public receipts.
    return {holder:s.holder,scope:s.scope};
  }
}
