import React,{useState} from 'react';
import { Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from './Privacy';
import EmailVerification from './EmailVerification';
import AnnualPetRequest from './AnnualPetRequest';
import { annualPetOffer } from './annual-pet-request.mjs';
import { PRIVACY_URL } from './PrivacyLinks';
const terms='https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const button=(label,action,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={action} style={[s.button,disabled && s.disabled]}><Text style={s.buttonText}>{label}</Text></Pressable>;
export default function PlusMembership({plus,profile,onVerify,sample}) {
  const [signIn,setSignIn]=useState(false),[animal,setAnimal]=useState(''),[humanName,setName]=useState(''),[biography,setBio]=useState(''),[creativeLicense,setLicense]=useState(false),[consent,setConsent]=useState(false);
  if(sample)return <Text style={s.body}>Explore Plus tools with the fictional sample plan. Return to your own plan to manage your membership.</Text>;
  const {data,price,working}=plus;
  const lifetime = data?.status === 'lifetime' && plus.access;
  const petOffer=Platform.OS==='ios' ? annualPetOffer(data,plus.access,sample) : null;
  return <View style={s.card}>
    <Text style={s.heading}>Your Plus membership</Text>
    <Text style={s.body}>{lifetime ? 'Your one-time Apple unlock doesn’t renew. If you already have a separate Apple subscription, manage it below.' : 'Your PayPlace account includes 30 days of Plus. Basic stays free. The complimentary period ends automatically and you’re only charged if you choose to subscribe.'}</Text>
    {!!data && <Text style={s.body}>{lifetime?'Lifetime PayPlace Plus is active.':data.status==='paid' && plus.access?'Plus is active.':data.status==='trial' && plus.access?'Plus is included through '+new Date(data.trialEndsAt).toLocaleDateString()+'.':'Your complimentary month has ended. Your Basic tools and saved records are available.'}</Text>}
    {!data && Platform.OS!=='web' && (signIn ? <EmailVerification membership answers={profile} onVerified={async a=>{await onVerify(a);setSignIn(false);}}/> : button('Verify my PayPlace email',()=>setSignIn(true)))}
    {data && !['paid','lifetime'].includes(data.status) && plus.storeAvailable && button(price?'Subscribe for '+price+' per month':'Checking App Store price…',()=>plus.refresh('buy'),working || !price)}
    {data && plus.storeAvailable && button('Restore purchases',()=>plus.refresh('restore'),working)}
    {Platform.OS==='ios' && button('Manage Apple subscriptions',()=>Linking.openURL('https://apps.apple.com/account/subscriptions'))}
    {!lifetime && <Text style={s.body}>{data?.planInterval === 'year' ? 'Annual Plus renews yearly through Apple until you cancel.' : 'Paid Plus renews monthly through Apple until you cancel. Upgrade during your complimentary month and Dave will create a permanent neighborhood character with your choice of animal and human name.'}</Text>}
    <View style={s.links}>{button('Terms of Use',()=>Linking.openURL(terms))}{button('Privacy Policy',()=>Linking.openURL(PRIVACY_URL))}</View>
    {!!plus.message && <Text accessibilityLiveRegion="polite" style={s.body}>{plus.message}</Text>}
    {petOffer === 'open' && <AnnualPetRequest key={plus.identity} working={working} onSubmit={request=>plus.refresh('annualPet',request)}/>}
    {petOffer === 'submitted' && <Text accessibilityLiveRegion="polite" style={s.body}>Dave has your pet’s photo and bio for review. Nothing is posted automatically.</Text>}
    {data?.planInterval !== 'year' && (data?.character ? <Text style={s.body}>Dave has your request for {data.character.humanName}, your {data.character.animal}.</Text> : data?.earlyUpgrade && <>
      <Text style={s.heading}>Meet your new neighbor</Text>
      <TextInput accessibilityLabel="Animal" placeholder="Animal" value={animal} onChangeText={setAnimal} maxLength={60} style={s.input}/>
      <TextInput accessibilityLabel="Character’s human name" placeholder="Character’s human name" value={humanName} onChangeText={setName} maxLength={60} style={s.input}/>
      <TextInput multiline accessibilityLabel="Optional character bio" placeholder="A little about them (optional)" value={biography} onChangeText={setBio} maxLength={500} style={s.input}/>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:creativeLicense}} onPress={()=>setLicense(!creativeLicense)} style={s.choice}><Text>{creativeLicense?'☑':'☐'} Give Dave creative license.</Text></Pressable>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:consent}} onPress={()=>setConsent(!consent)} style={s.choice}><Text>{consent?'☑':'☐'} Dave may feature this character and the details I’ve shared in PayPlace.</Text></Pressable>
      {button('Send my character request',()=>plus.refresh('neighbor',{animal,humanName,biography,creativeLicense,publishConsent:consent}),working || !animal.trim() || !humanName.trim() || !consent)}
    </>)}
    {button('Refresh membership',()=>plus.refresh(),working)}
  </View>;
}
const s=StyleSheet.create({card:{gap:12,padding:16,borderRadius:16,backgroundColor:'#FFF5C8'},heading:{fontSize:20,fontWeight:'800',color:'#173C50'},body:{fontSize:16,lineHeight:23,color:'#173C50'},button:{minHeight:44,padding:12,backgroundColor:'#173C50',borderRadius:12,justifyContent:'center'},buttonText:{color:'white',fontWeight:'700',textAlign:'center'},disabled:{opacity:0.55},input:{backgroundColor:'white',fontSize:16,padding:12,borderRadius:8},choice:{minHeight:44,justifyContent:'center'},links:{flexDirection:'row',gap:10,flexWrap:'wrap'}});
