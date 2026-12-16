import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, TextInput, View, StyleSheet } from 'react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { cacheDirectory, deleteAsync } from 'expo-file-system/legacy';
import { Text } from './Privacy';
import FittedArtwork from './FittedArtwork';
import { PET_NAME_MAX, PET_BIO_MAX, PET_PHOTO_BASE64_MAX, petRequestInput } from './annual-pet-request.mjs';

const sceneArtwork = {
  intro: require('../assets/characters/pet-form-story-scene.jpg'),
  photo: require('../assets/characters/pet-form-photo-scene.jpg'),
  review: require('../assets/characters/pet-form-delivery-scene.jpg'),
  lighthouse: require('../assets/characters/pet-form-lighthouse-scene.jpg'),
};

function cleanCache(uri) {
  if (cacheDirectory && uri?.startsWith(cacheDirectory)) void deleteAsync(uri,{idempotent:true}).catch(()=>{});
}

export default function AnnualPetRequest({working, onSubmit}) {
  const [name,setName]=useState(''), [bio,setBio]=useState(''), [photo,setPhoto]=useState(null);
  const [consent,setConsent]=useState(false), [picking,setPicking]=useState(false), [error,setError]=useState('');
  const pickInFlight=useRef(false), active=useRef(true);
  useEffect(()=>{ active.current=true; return ()=>{ active.current=false; }; },[]);
  useEffect(()=>()=>cleanCache(photo?.uri),[photo?.uri]);
  const request=petRequestInput(name,bio,photo,consent);
  async function choosePhoto() {
    if (pickInFlight.current || working) return;
    pickInFlight.current=true; setPicking(true); setError('');
    let staged;
    try {
      const result=await launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:false,allowsEditing:false,exif:false,base64:false});
      if (result.canceled) return;
      const selected=result.assets?.[0];
      staged=selected?.uri;
      if (!active.current) return;
      if (!selected?.uri || !(selected.width>0 && selected.height>0)) throw new Error();
      const actions=Math.max(selected.width,selected.height)>1440 ?
        [{resize:selected.width>=selected.height?{width:1440}:{height:1440}}] : [];
      const jpeg=await manipulateAsync(selected.uri,actions,{compress:0.75,format:SaveFormat.JPEG,base64:true});
      if (!active.current) {cleanCache(jpeg.uri);return;}
      if (!jpeg.base64 || jpeg.base64.length>PET_PHOTO_BASE64_MAX) {
        cleanCache(jpeg.uri);setError('This photo is too large. Choose a smaller photo of your pet.');return;
      }
      setPhoto(jpeg);
    } catch { if (active.current) setError('That photo couldn’t be opened. Try a different image.'); }
    finally {cleanCache(staged);pickInFlight.current=false;if (active.current) setPicking(false);}
  }
  const disabled=working||picking;
  return <View style={s.form} testID="annual-plus-pet-form">
    <View style={s.hero}>
      <Text style={s.kicker}>PAYPLACE LANE  •  NEW NEIGHBORS</Text>
      <FittedArtwork accessible={false} testID="annual-pet-lane-welcome-art"
        source={require('../assets/characters/annual-pet-lane-welcome.jpg')} aspectRatio={2}
        resizeMode="contain" style={s.welcomeArt} />
      <Text accessibilityRole="header" style={s.title}>There’s room on PayPlace Lane.</Text>
      <Text style={s.intro}>Bobbie’s giving the tour. Taters is saving your pet a spot. Send Dave a photo and a little about them, and he’ll create their PayPlace character by hand.</Text>
    </View>

    <View style={[s.card,s.coral]} testID="annual-pet-intro-card">
      <Step number="1" title="Meet your pet" color={s.coralChip}/>
      <NeighborhoodScene scene="intro" background="#F9C9C2" note="Annie’s listening. Westley and Chapo want the good stories."/>
      <Text style={s.label}>Pet’s name</Text>
      <TextInput style={s.input} accessibilityLabel="Pet’s name" placeholder="For example: Peanut" placeholderTextColor="#496074" maxLength={PET_NAME_MAX} value={name} onChangeText={setName} editable={!disabled}/>
      <Text style={s.label}>A little about them</Text>
      <TextInput style={[s.input,s.bio]} accessibilityLabel="Short pet bio" placeholder="Favorite toy? Funny habit? Secret job on PayPlace Lane?" placeholderTextColor="#496074" maxLength={PET_BIO_MAX} value={bio} onChangeText={setBio} editable={!disabled} multiline/>
    </View>

    <View style={[s.card,s.aqua]} testID="annual-pet-photo-card">
      <Step number="2" title="Pick their best photo" color={s.aquaChip}/>
      <NeighborhoodScene scene="photo" background="#9DE2DA" note="Em says a little personality beats a perfect pose. Turkeith agrees."/>
      <Text style={s.body}>This request is optional and does not affect your subscription. Dave may manually share your pet’s photo, name, and short bio with ChatGPT (OpenAI) to create the artwork, without sharing your PayPlace account or contact details. The original photo won’t be posted.</Text>
      <Text style={s.note}>Use a photo you have permission to share. Keep people, addresses, and contact info out of the photo and bio.</Text>
      {photo && <Image accessibilityLabel="Selected pet photo preview" resizeMode="contain" source={{uri:photo.uri}} style={s.preview}/>}
      <Pressable accessibilityRole="button" accessibilityState={{disabled}} onPress={choosePhoto} style={s.action} disabled={disabled}>
        <Text style={s.actionText}>{picking?'Preparing photo…':photo?'Replace photo':'Choose one pet photo'}</Text>
      </Pressable>
      {photo && <Pressable accessibilityRole="button" accessibilityState={{disabled}} onPress={()=>setPhoto(null)} style={s.remove} disabled={disabled}><Text style={s.actionText}>Remove photo</Text></Pressable>}
      {!!error && <Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
    </View>

    <View style={[s.card,s.lavender]} testID="annual-pet-review-card">
      <Step number="3" title="Send it to Dave" color={s.lavenderChip}/>
      <NeighborhoodScene scene="review" background="#DCC3F2" note="Billiam delivers the request. Daddy makes the art."/>
      <Text style={s.body}>Dave reviews each request. Nothing goes on PayPlace Lane automatically.</Text>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:consent,disabled}} disabled={disabled} onPress={()=>setConsent(v=>!v)} style={s.check}>
        <View style={[s.checkBox,consent&&s.checked]} accessible={false} importantForAccessibility="no-hide-descendants">
          <Text style={s.checkTick} accessible={false}>{consent?'✓':''}</Text>
        </View>
        <Text style={[s.body,s.checkLabel]}>I give Dave permission to use my pet’s photo, name, and bio for AI-assisted artwork with ChatGPT (OpenAI), and to post only the finished character, pet name, and approved bio on PayPlace Lane.</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{disabled:disabled||!request}} style={[s.send,(disabled||!request)&&s.off]}
        disabled={disabled||!request} onPress={()=>{ if(request&&!disabled)onSubmit(request); }}>
        <Text style={[s.sendText,(disabled||!request)&&s.offText]}>{working?'Sending…':'Send my pet to Dave'}</Text>
      </Pressable>
    </View>
    <View style={[s.card,s.lighthouse]} testID="annual-pet-lighthouse-farewell">
      <NeighborhoodScene scene="lighthouse" background="#F6D987" note="Wyatt and Tomas will leave a light on for you."/>
    </View>
  </View>;
}
function NeighborhoodScene({scene,background,note}) {
  return <View style={s.scene} testID={`annual-pet-scene-${scene}`}>
    <FittedArtwork accessible={false} testID={`annual-pet-scene-art-${scene}`}
      source={sceneArtwork[scene]} aspectRatio={2} resizeMode="contain"
      style={[s.welcomeArt,{backgroundColor:background}]} />
    <Text style={s.note}>{note}</Text>
  </View>;
}
function Step({number,title,color}) {
  return <View style={s.step}>
    <View style={[s.chip,color]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Text accessible={false} style={s.chipText}>{number}</Text>
    </View>
    <Text accessibilityRole="header" style={s.heading}>{title}</Text>
  </View>;
}

const ink='#173040';
const s=StyleSheet.create({
  form:{gap:12,width:'100%',maxWidth:620,alignSelf:'center'},
  hero:{gap:10,padding:16,borderRadius:24,borderWidth:1,borderColor:'#CE940C',backgroundColor:'#FFE374',alignItems:'center'},
  welcomeArt:{width:'100%',maxWidth:540,borderRadius:16,backgroundColor:'#FFEDAC'},
  kicker:{color:'#513856',fontSize:12,lineHeight:18,fontWeight:'900',letterSpacing:0.7,textAlign:'center'},
  title:{fontSize:26,lineHeight:31,fontWeight:'900',color:ink,textAlign:'center'},
  intro:{fontSize:16,lineHeight:23,color:ink,textAlign:'center',maxWidth:430},
  card:{gap:10,padding:14,borderWidth:1,borderRadius:22},
  coral:{backgroundColor:'#FFE1DA',borderColor:'#D8796C'},
  aqua:{backgroundColor:'#C1F4EE',borderColor:'#479F92'},
  lavender:{backgroundColor:'#EDDDFF',borderColor:'#9F7AC4'},
  lighthouse:{backgroundColor:'#FFF1B7',borderColor:'#B88622'},
  scene:{gap:6,paddingBottom:2},
  step:{flexDirection:'row',alignItems:'center',gap:9},
  chip:{minWidth:30,minHeight:30,borderRadius:16,alignItems:'center',justifyContent:'center',paddingHorizontal:6,paddingVertical:3},
  coralChip:{backgroundColor:'#AA4539'},aquaChip:{backgroundColor:'#086F68'},lavenderChip:{backgroundColor:'#65367F'},
  chipText:{fontSize:15,fontWeight:'900',color:'#FFFFFF'},
  heading:{flex:1,fontSize:19,lineHeight:25,fontWeight:'900',color:ink},
  label:{fontSize:15,lineHeight:21,fontWeight:'800',color:ink},
  body:{fontSize:15,lineHeight:22,color:ink},
  note:{fontSize:13,lineHeight:20,color:'#334D61'},
  input:{backgroundColor:'#FFFCFA',color:ink,fontSize:16,padding:11,minHeight:48,borderRadius:12,borderWidth:1,borderColor:'#9D6862'},
  bio:{minHeight:100,textAlignVertical:'top'},
  preview:{width:'100%',height:160,borderRadius:12,backgroundColor:'#F4FFFD'},
  action:{minHeight:48,padding:12,justifyContent:'center',borderWidth:1,borderColor:'#086F68',backgroundColor:'#ECFFFA',borderRadius:12},
  remove:{minHeight:48,padding:10,justifyContent:'center'},
  actionText:{textAlign:'center',fontWeight:'800',color:'#125448',fontSize:16},
  check:{minHeight:48,flexDirection:'row',alignItems:'flex-start',gap:10,padding:10,backgroundColor:'#FBF6FF',borderColor:'#76569B',borderWidth:1,borderRadius:12},
  checkBox:{width:24,height:24,borderRadius:7,borderColor:'#65367F',borderWidth:2,alignItems:'center',justifyContent:'center'},
  checked:{backgroundColor:'#65367F'},checkTick:{color:'#FFFFFF',fontSize:15,fontWeight:'900'},
  checkLabel:{flex:1},
  send:{backgroundColor:'#522D70',minHeight:48,padding:12,justifyContent:'center',borderRadius:12},
  sendText:{color:'white',textAlign:'center',fontWeight:'900',fontSize:16},
  off:{backgroundColor:'#D8C7E8'},offText:{color:'#493353'},
  error:{fontSize:15,lineHeight:22,fontWeight:'700',color:'#8B2E34'},
});
