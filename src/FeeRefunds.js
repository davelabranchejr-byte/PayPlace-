import React,{useContext,useState} from 'react';
import {Pressable,ScrollView,Share,StyleSheet,View} from 'react-native';
import {Text,TextInput,PrivacyContext} from './Privacy';
import {FEE_TYPES,ROUTES,REQUEST_TEMPLATES,dollars,mask,safeShareText,lastFour,dateKey,validDate,parseCents,detectedFees,summarizeFees,requestText,followupText,reminderDue,matchingCredits} from './fee-refunds.mjs';
import useNeighborhoodClock from './useNeighborhoodClock';
const statuses=['Submitted','Under review','Partially refunded','Fully refunded','Declined'];
const empty={bank:'',accountType:'Checking',last4:'',name:'',route:'Secure message',template:'general',hardship:'',accountId:'',manual:[],selected:[]};
function Button({label,onPress,disabled=false,secondary=false}) {return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.button,secondary&&s.secondary,disabled&&{opacity:.45}]}><Text style={[s.buttonText,secondary&&{color:'#173C50'}]}>{label}</Text></Pressable>;}
function Field({label,value,onChangeText,...props}){return <View style={{gap:4}}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} style={s.input} value={value} onChangeText={onChangeText} {...props}/></View>;}
function Choice({label,selected,onPress,radio=false,disabled=false}){return <Pressable accessibilityLabel={label} accessibilityRole={radio?"radio":"checkbox"} accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={onPress} style={[s.choice,selected&&{borderColor:'#08796E',backgroundColor:'#DDF4EF'}]}><Text style={s.body}>{selected?'✓  ':'○  '}{label}</Text></Pressable>;}
export default function FeeRefunds({finance,plusAccess,sample,onOpenPlus,onChange,onBack}) {
 const now=useNeighborhoodClock(),today=dateKey(now),{hideAmounts}=useContext(PrivacyContext);
 const [draft,setDraft]=useState(empty),[date,setDate]=useState(today),[type,setType]=useState('Overdraft'),[amount,setAmount]=useState(''),[notice,setNotice]=useState(''),[includeHardship,setHardship]=useState(false),[edited,setEdited]=useState(null),[confirmed,setConfirmed]=useState(false),[credits,setCredits]=useState({});
 const [templateOpen,setTemplateOpen]=useState(false);
 const requests=Array.isArray(finance.feeRefundRequests)?finance.feeRefundRequests:[];
 const all=detectedFees(finance,sample), accounts=[...new Set(all.map(f=>f.accountId))].filter(Boolean);
 const candidates=draft.accountId?all.filter(f=>f.accountId===draft.accountId):[];
 const rows=[...candidates,...draft.manual],summary=summarizeFees(rows.filter(f=>draft.selected.includes(f.id)));
 const change=patch=>{setDraft(d=>({...d,...patch}));setEdited(null);setConfirmed(false);};
 const generated=requestText({...draft,hardship:includeHardship?draft.hardship:'',fees:summary.fees});
 const preview=edited===null?generated:edited;
 const ready=summary.count>0&&draft.bank.trim()&&draft.accountType.trim()&&(!draft.last4||lastFour(draft.last4))&&preview.trim();
 const recovered=requests.reduce((n,r)=>n+(r.recoveredCents||0),0);
 function save(next){onChange(next);}
 function update(id,patch){save(requests.map(r=>r.id===id?{...r,...patch}:r));}
 function add(){
  const cents=parseCents(amount);if(!cents||!validDate(date)||date>today){setNotice('Enter a valid past or current date and a positive fee amount.');return;}
  const row={id:'manual:'+Date.now()+':'+Math.random().toString(36).slice(2),date,type,cents};
  change({manual:[...draft.manual,row],selected:[...draft.selected,row.id]});setAmount('');setNotice('');
 }
 async function share(text){if(!plusAccess||hideAmounts||sample)return;try{await Share.share({message:safeShareText(text)});setNotice('If you sent your request, mark it as sent below.');}catch{setNotice('Could not open sharing. You can select the preview and copy it yourself.');}}
 function sent(){
  if(!ready||!confirmed||!plusAccess)return;
  save([...requests,{id:'request:'+Date.now()+':'+Math.random().toString(36).slice(2),bank:mask(draft.bank),accountType:mask(draft.accountType),last4:lastFour(draft.last4),accountId:draft.accountId,count:summary.count,cents:summary.cents,fees:summary.fees.map(({date,type,cents})=>({date,type,cents})),route:draft.route,sentDate:today,status:'Submitted',reminders:true,followed:[],recoveredCents:0}]);
  setDraft(empty);setTemplateOpen(false);setEdited(null);setHardship(false);setConfirmed(false);setNotice('Request recorded. Wyatt and Tomas will show follow-ups here after 14 and 30 days.');
 }
 function recordRefund(req,status){
  const cents=status==='Fully refunded'?req.cents:parseCents(credits[req.id]||'');
  if(status==='Partially refunded'&&(!cents||cents>=req.cents||cents<(req.recoveredCents||0))){setNotice('Enter the total confirmed credit so far, below the request total.');return;}
  update(req.id,{status,...(['Fully refunded','Partially refunded'].includes(status)?{recoveredCents:cents}:{}),...(['Fully refunded','Declined'].includes(status)?{reminders:false}:{})});
  if(status==='Fully refunded'||status==='Partially refunded')setNotice('Bobbie says: Darling, that money looks considerably better in your account than it did in theirs.');
 }
 if(!plusAccess)return <ScrollView contentContainerStyle={s.page}><Text style={s.title}>Fee Refund Request</Text><Text style={s.body}>Prepare a courtesy request with PayPlace Plus. Your existing records stay saved.</Text><Button label="View PayPlace Plus" onPress={onOpenPlus}/><Button secondary label="Back to Bills" onPress={onBack}/></ScrollView>;
 return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page} testID="fee-refunds-screen">
 <Text style={s.title}>Let’s ask for it back.</Text><Text style={s.body}>Billiam helps you prepare a fee refund request. Wyatt and Tomas help you remember to follow up. Refunds are not guaranteed, and PayPlace never contacts your bank.</Text>
 {sample&&<Text style={s.note}>Fictional sample only. Sharing is disabled in this neighborhood.</Text>}
 {hideAmounts&&<Text style={s.note}>Privacy mode is on. Preview and sharing are hidden until you turn off Hide amounts.</Text>}
 <View style={s.card}><Text style={s.heading}>1. Choose one account</Text>
 <Field label="Bank or credit union" value={draft.bank} onChangeText={bank=>change({bank})} maxLength={100}/>
 <Field label="Account type" value={draft.accountType} onChangeText={accountType=>change({accountType})} maxLength={40}/>
 <Field label="Last 4 digits only (optional)" keyboardType="number-pad" value={draft.last4} onChangeText={v=>change({last4:v.replace(/\D/g,'').slice(0,4)})} maxLength={4}/>
 <Field label="Your name (optional)" value={draft.name} onChangeText={name=>change({name})} maxLength={100}/>
 {accounts.length>0&&<><Text style={s.label}>Review detected fees for one account, or add them yourself.</Text>{accounts.map((id,i)=><Choice key={id} label={mask(finance.categorization?.accounts?.find(a=>a.id===id)?.name)||'Transaction account '+(i+1)} selected={draft.accountId===id} onPress={()=>change({accountId:draft.accountId===id?'':id,selected:draft.manual.map(f=>f.id)})}/>)}</>}
 {!accounts.length&&<Text style={s.note}>No possible fees in the available transaction records. Add fees from your statements below. Live bank sync is not required.</Text>}
 </View>
 <View style={s.card}><Text style={s.heading}>2. Review your fees</Text><Text style={s.total}>{dollars(summary.cents)}</Text><Text style={s.body}>{summary.count} selected fees{summary.heaviest?' · Heaviest month: '+summary.heaviest.month:''}</Text>
 {rows.map(f=><Choice key={f.id} label={f.date+' · '+f.type+' · '+dollars(f.cents)} selected={draft.selected.includes(f.id)} onPress={()=>change({selected:draft.selected.includes(f.id)?draft.selected.filter(id=>id!==f.id):[...draft.selected,f.id]})}/>)}
 {candidates.length>0&&<Button secondary label="Select all detected fees for this account" onPress={()=>change({selected:[...new Set([...draft.selected,...candidates.map(f=>f.id)])]})}/>}
 <Text style={s.label}>Add a fee from your statement</Text><Field label="Fee date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10}/><Field label="Fee amount ($)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount}/>
 {FEE_TYPES.map(t=><Choice key={t} label={t} selected={t===type} onPress={()=>setType(t)}/>)}
 <Button secondary label="Add fee" onPress={add}/><Text style={s.note}>Enter fees for this account only. Check for duplicates and previously refunded fees before including them.</Text>
 </View>
 <View style={s.card}><Text style={s.heading}>3. Prepare your request</Text>
 <Text style={s.label}>Pick a template for your situation</Text>
 <Pressable accessibilityRole="button" accessibilityLabel="Choose fee request template" accessibilityState={{expanded:templateOpen,disabled:edited!==null}} disabled={edited!==null} onPress={()=>setTemplateOpen(open=>!open)} style={s.choice}><Text style={s.body}>{REQUEST_TEMPLATES.find(t=>t.id===draft.template)?.label || 'General refund'} {templateOpen?'▴':'▾'}</Text></Pressable>
 {edited!==null&&<Text style={s.note}>Restore the template below before switching. Copy any edits you want to keep first.</Text>}
 {templateOpen&&edited===null&&<View accessibilityRole="radiogroup" accessibilityLabel="Fee request templates" style={{gap:6}}>{REQUEST_TEMPLATES.map(t=><Choice key={t.id} radio label={t.label} selected={draft.template===t.id} onPress={()=>{change({template:t.id});setTemplateOpen(false);}}/>)}</View>}
 <Text style={s.label}>How will you send it?</Text>
 <View accessibilityRole="radiogroup" accessibilityLabel="Delivery options" style={{gap:6}}>{ROUTES.map(route=><Choice key={route} radio label={route} selected={route===draft.route} disabled={edited!==null} onPress={()=>change({route})}/>)}</View>
 <Choice label="Include optional hardship context" selected={includeHardship} onPress={()=>{setHardship(!includeHardship);setEdited(null);setConfirmed(false);}}/>
 {includeHardship&&<Field label="Your words (only what you want to share)" value={draft.hardship} onChangeText={hardship=>change({hardship})} multiline maxLength={2000}/>}
 <Text style={s.note}>Only the last four account digits belong in your letter. Do not include passwords, full account numbers, or other sensitive identifiers. Hardship context and edited wording are not saved to your tracker.</Text>
 {!hideAmounts&&summary.count>0&&<><Text style={s.label}>Editable preview (select text to copy)</Text><TextInput accessibilityLabel="Editable refund request" value={preview} onChangeText={v=>{setEdited(v);setConfirmed(false);}} multiline style={[s.input,{minHeight:220,textAlignVertical:'top'}]}/><Button secondary label="Restore template" onPress={()=>{setEdited(null);setConfirmed(false);}}/><Button label="Share request myself" disabled={!ready||sample} onPress={()=>share(preview)}/></>}
 <Choice label={sample?'Simulate sending this request':'I sent this request myself'} selected={confirmed} onPress={()=>setConfirmed(!confirmed)}/><Button label="Record as sent" disabled={!ready||!confirmed||hideAmounts} onPress={sent}/>
 </View>
 <View style={s.card}><Text style={s.heading}>4. Your refund tracker</Text><Text style={s.total}>{dollars(recovered)} recovered</Text><Text style={s.note}>Only credits you confirm count as recovered. Reminders appear here and at the Lighthouse when you open PayPlace.</Text>
 {!requests.length&&<Text style={s.body}>No requests recorded yet.</Text>}
 {requests.map(req=>{const due=reminderDue(req,today),matches=matchingCredits(req,finance,sample);return <View key={req.id} style={s.record}><Text style={s.heading}>{req.bank} · {req.status}</Text><Text style={s.body}>{req.count} fees · {dollars(req.cents)} · Sent {req.sentDate}</Text><Text style={s.body}>Confirmed recovered: {dollars(req.recoveredCents||0)}</Text>
 {!!due&&<><Text style={s.label}>Wyatt & Tomas: time for a gentle follow-up ({due} days).</Text>{!hideAmounts&&<Text selectable style={s.body}>{followupText(req)}</Text>}<Button secondary label="Share follow-up myself" disabled={hideAmounts||sample} onPress={()=>share(followupText(req))}/><Button secondary label="Mark follow-up sent" onPress={()=>update(req.id,{followed:[...(req.followed||[]),due]})}/></>}
 {!!matches.length&&<Text style={s.note}>{matches.length} possible fee refund credit(s) in the available records. Check your statement and confirm the amount below; nothing is counted automatically.</Text>}
 <Choice label="Gentle follow-up reminders" selected={req.reminders} onPress={()=>update(req.id,{reminders:!req.reminders})}/>
 <Field label="Total partial refund received ($)" keyboardType="decimal-pad" value={credits[req.id]||''} onChangeText={v=>setCredits(c=>({...c,[req.id]:v}))}/>
 {statuses.map(status=><Button key={status} secondary label={'Mark '+status.toLowerCase()} disabled={req.status===status&&status!=='Partially refunded'} onPress={()=>recordRefund(req,status)}/>)}
 </View>;})}</View>
 {!!notice&&<Text accessibilityLiveRegion="polite" style={s.note}>{notice}</Text>}
 <Button secondary label="Back to Bills" onPress={onBack}/>
 </ScrollView>;
}
const s=StyleSheet.create({page:{padding:16,gap:14,paddingBottom:36},card:{backgroundColor:'#FFFCF7',borderColor:'#B5D9D4',borderWidth:1,borderRadius:18,padding:14,gap:10},title:{fontSize:28,fontWeight:'900',color:'#173C50'},heading:{fontSize:20,fontWeight:'800',color:'#173C50'},label:{fontSize:16,fontWeight:'700',color:'#173C50'},body:{fontSize:16,lineHeight:23,color:'#173C50'},note:{fontSize:14,lineHeight:21,color:'#425563'},total:{fontSize:28,fontWeight:'900',color:'#08796E'},input:{borderWidth:1,borderColor:'#9CB8B6',backgroundColor:'white',padding:12,borderRadius:9,fontSize:16,color:'#173C50'},choice:{minHeight:44,borderWidth:1,borderColor:'#CCD9D6',padding:10,borderRadius:10,justifyContent:'center'},button:{backgroundColor:'#08796E',minHeight:48,padding:12,borderRadius:12,justifyContent:'center'},secondary:{backgroundColor:'#E5F0EA'},buttonText:{textAlign:'center',fontSize:16,fontWeight:'800',color:'white'},record:{borderTopWidth:1,borderColor:'#B5D9D4',paddingTop:14,gap:9}});
