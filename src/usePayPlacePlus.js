import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { EMAIL_SERVICE_ORIGIN } from './email-api.mjs';
import { ANNUAL_PET_CONSENT_VERSION, annualPetOffer, petRequestInput } from './annual-pet-request.mjs';
import { appleStore, readPlusSession } from './plus-device';

// Fresh server confirmation revalidates lifetime access; this is not a purchase expiration date.
const LIFETIME_SESSION_MS = 24 * 60 * 60 * 1000;

async function plusApi(path, token, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(EMAIL_SERVICE_ORIGIN + '/api/plus/' + path, {
      method:'POST', credentials:'omit', headers:{ Origin:EMAIL_SERVICE_ORIGIN, 'Content-Type':'application/json', Authorization:'Bearer ' + token },
      body: JSON.stringify(body), signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) { const error = new Error(data.error || 'Please try again.'); error.status=response.status; throw error; }
    return data;
  } finally { clearTimeout(timer); }
}
export default function usePayPlacePlus(profileEmail, enabled) {
  const [state,setState] = useState(null), [price,setPrice] = useState(''), [message,setMessage] = useState(''), [working,setWorking] = useState(false);
  const identity = String(profileEmail || '').trim().toLowerCase();
  const generation = useRef(0), busy = useRef(false), owner = useRef(identity);
  const version = useRef(0);
  const [clock, tick] = useState(0);

  if (owner.current !== identity) { owner.current=identity; generation.current++; }
  const refresh = useCallback(async (action='status', params={}) => {
    if (!enabled || Platform.OS==='web' || (busy.current && action !== 'status')) return;
    const g = generation.current, seq = ++version.current;
    const fresh = () => g===generation.current && owner.current===identity && seq===version.current;
    if (action!=='status') { busy.current=true;setWorking(true);setMessage(''); }
    try {
      const session=await readPlusSession();
      if (!session || session.email!==identity) { if(fresh())setState(null);return; }
      const environment=appleStore ? await appleStore.environment() : 'Production';
      const api = async (route, params = {}) => {
        const requestedAt = Date.now();
        const data = await plusApi(route, session.token, {environment, ...params, annualPetConsentVersion: ANNUAL_PET_CONSENT_VERSION, lifetimeVersion:1, ownerAccessVersion:1});
        const remaining = ['owner','lifetime'].includes(data.status) ? LIFETIME_SESSION_MS : Math.max(data.trialEndsAt, data.paidUntil) - data.serverTime;
        return {...data, validUntil: requestedAt + Math.max(0, remaining)};
      };
      let snapshot=await api('status');
      if(!fresh())return;
      const apply=data=>{if(fresh())setState({...data,identity});};
      apply(snapshot);
      // Owner access never starts or restores a StoreKit purchase.
      if (snapshot.status === 'owner') return;
      const record=async tx=>{snapshot=await api('purchase',{signedTransaction:tx.signedTransaction});if(fresh())apply(snapshot);await appleStore.finish(tx.id,snapshot.appAccountToken);};
      if(action==='neighbor') throw new Error('New neighborhood character requests require a qualifying annual Plus purchase.');
      if(action==='annualPet') {
        if (annualPetOffer(snapshot,snapshot.validUntil>Date.now(),false)!=='open')
          throw new Error('This perk is only available with a qualifying annual Plus purchase.');
        const request=petRequestInput(params.petName,params.biography,{base64:params.photoJpeg},params.characterConsent);
        if(!request) throw new Error('Check the name, bio, photo, and permission before sending.');
        const saved=await api('annual-pet',request);
        if(saved.annualPetOffer!=='submitted') throw new Error('PayPlace could not confirm the request. Try again.');
        apply(saved); return;
      }

      if(!appleStore)return;
      if(action==='buy') {
        if(snapshot.status==='lifetime') return;
        const result=await appleStore.purchase(snapshot.appAccountToken);
        if(result.status==='verified') { await record(result); if(fresh())setMessage('PayPlace Plus is active. Welcome home.'); }
        else if(result.status==='pending' && fresh())setMessage('Apple is waiting for purchase approval.');
      } else {
        if(action==='restore')await appleStore.restore();
        if (snapshot.lifetimeAvailable && (action === 'restore' || snapshot.status !== 'lifetime') &&
            appleStore.lifetimeReceipts && appleStore.finishLifetime) {
          for (const tx of await appleStore.lifetimeReceipts(snapshot.appAccountToken)) {
            if (!fresh()) return;
            try {
              snapshot=await api('purchase',{signedTransaction:tx.signedTransaction});
              if(fresh())apply(snapshot);
              if(snapshot.status==='lifetime') await appleStore.finishLifetime(tx.id,snapshot.appAccountToken);
            } catch (e) {
              // A different/old Apple receipt must not stop the normal subscription restore.
              if (e.status !== 422) throw e;
            }
          }
        }
        try {
          for(const tx of await appleStore.receipts(snapshot.appAccountToken)) {
            if (!fresh()) return;
            await record(tx);
          }
        } catch (e) {
          // Preserve a valid lifetime restoration if an unrelated monthly receipt is stale.
          if (snapshot.status !== 'lifetime' || e.status !== 422) throw e;
        }
        if(action==='restore' && fresh())setMessage(snapshot.status==='lifetime'?'Your lifetime PayPlace Plus access is active.':snapshot.status==='paid'?'Your PayPlace Plus purchase was restored.':'No active Plus purchase was found for this PayPlace and Apple account.');
      }
    } catch(e) {
      if(fresh()) { if(e.status===401)setState(null); setMessage(e.name==='AbortError'?'PayPlace took too long to respond. Please try again.':e.message || 'Could not reach PayPlace Plus.'); }
    } finally { if(action!=='status'){busy.current=false;setWorking(false);} }
  },[identity,enabled]);
  useEffect(()=>{
    generation.current++; setState(null);setMessage('');setPrice('');
    if(!enabled)return;
    const current=generation.current;
    const load=()=>{if(!busy.current)refresh();if(appleStore)appleStore.price().then(v=>{if(generation.current===current)setPrice(v);}).catch(()=>{});};
    load();
    const active=AppState.addEventListener('change',v=>{if(v==='active'){ tick(n => n + 1); load(); }});
    const changed=appleStore?.addListener('storeChanged',()=>{if(!busy.current)refresh();});
    const timer=setInterval(()=>{if(AppState.currentState==='active')load();},300000);
    return ()=>{generation.current++;active.remove();changed?.remove();clearInterval(timer);};
  },[refresh]);
  const data=state?.identity===identity && enabled ? state : null;
  const access = !!data && ['paid', 'trial', 'lifetime', 'owner'].includes(data.status) && data.validUntil > Date.now();
  useEffect(() => {
    if (!access) return;
    // A full 30-day trial exceeds the maximum native timer delay. Re-arm until the deadline.
    const remaining = data.validUntil - Date.now();
    const timer = setTimeout(() => tick(n => n + 1), Math.max(0, Math.min(2147483647, remaining)));
    return () => clearTimeout(timer);
  }, [access, data, clock]);
  return {data,price,message,working,storeAvailable:!!appleStore,access,
    refresh, identity};
}
