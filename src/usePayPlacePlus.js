import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { EMAIL_SERVICE_ORIGIN } from './email-api.mjs';
import { appleStore, readPlusSession } from './plus-device';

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
      const api=(route,data={})=>plusApi(route,session.token,{environment,...data});
      let snapshot=await api('status');
      if(!fresh())return;
      const apply=data=>{if(fresh())setState({...data,identity,validUntil:Date.now()+Math.max(0,Math.max(data.trialEndsAt,data.paidUntil)-data.serverTime)});};
      apply(snapshot);
      const record=async tx=>{snapshot=await api('purchase',{signedTransaction:tx.signedTransaction});if(fresh())apply(snapshot);await appleStore.finish(tx.id,snapshot.appAccountToken);};
      if(action==='neighbor') { apply(await api('neighbor',params)); return; }
      if(!appleStore)return;
      if(action==='buy') {
        const result=await appleStore.purchase(snapshot.appAccountToken);
        if(result.status==='verified') { await record(result); if(fresh())setMessage('PayPlace Plus is active. Welcome home.'); }
        else if(result.status==='pending' && fresh())setMessage('Apple is waiting for purchase approval.');
      } else {
        if(action==='restore')await appleStore.restore();
        for(const tx of await appleStore.receipts(snapshot.appAccountToken))await record(tx);
        if(action==='restore' && fresh())setMessage(snapshot.status==='paid'?'Your PayPlace Plus purchase was restored.':'No active Plus purchase was found for this PayPlace and Apple account.');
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
    const active=AppState.addEventListener('change',v=>{if(v==='active')load();});
    const changed=appleStore?.addListener('storeChanged',()=>{if(!busy.current)refresh();});
    const timer=setInterval(()=>{if(AppState.currentState==='active')load();},300000);
    return ()=>{generation.current++;active.remove();changed?.remove();clearInterval(timer);};
  },[refresh]);
  const data=state?.identity===identity && enabled ? state : null;
  const [clock,tick]=useState(0);
  useEffect(()=>{if(!data || data.validUntil<=Date.now())return;const t=setTimeout(()=>tick(v=>v+1),Math.min(2147483647,Math.max(1,data.validUntil-Date.now()+25)));return ()=>clearTimeout(t);},[data,clock]);
  return {data,price,message,working,storeAvailable:!!appleStore,access:!!data && ['paid','trial'].includes(data.status) && data.validUntil>Date.now(),
    refresh, identity};
}
