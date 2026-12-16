import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
function Button({ children, onPress, disabled }) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled: !!disabled}} disabled={disabled} onPress={onPress}
    style={[s.button, disabled && s.disabled]}><Text style={s.label}>{children}</Text></Pressable>;
}

export default function OwnerPetRequests({ api, onAuthError }) {
  const pending = useRef(null), mounted = useRef(true);
  const [requests, setRequests] = useState([]), [selected, setSelected] = useState(null), [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(true), [message, setMessage] = useState('');
  useEffect(() => {
    mounted.current = true;
    refresh();
    return () => { mounted.current = false; pending.current?.abort(); pending.current = null; };
  }, []);

  async function run(work) {
    if (pending.current || !mounted.current) return;
    const controller = new AbortController();
    pending.current = controller; setBusy(true); setMessage('');
    const current = () => mounted.current && pending.current === controller && !controller.signal.aborted;
    const call = (route, body = {}) => api('pet-requests/' + route, body, true, controller.signal);
    try { await work(call, current); }
    catch (error) {
      if (current()) {
        if (error.signIn) onAuthError(error);
        else setMessage('Could not complete that request. Please try again.');
      }
    } finally {
      if (current()) { pending.current = null; setBusy(false); }
    }
  }
  const load = async (call, current) => {
    const result = await call('list');
    if (!Array.isArray(result.requests)) throw new Error('Invalid request list');
    if (current()) setRequests(result.requests);
  };
  const refresh = () => run(load);
  const open = request => run(async (call, current) => {
    setSelected(request); setPhoto(null);
    const {photoJpeg} = await call('photo', {id: request.id});
    if (current() && typeof photoJpeg === 'string' && photoJpeg.length < 2800000 && /^[A-Za-z0-9+/]+={0,2}$/.test(photoJpeg)) setPhoto(photoJpeg);
  });
  const update = (route, body) => run(async (call, current) => {
    await call(route, body);
    if (current()) { setSelected(null); setPhoto(null); }
    await load(call, current);
  });
  return <View style={s.content}>
      <Text accessibilityRole="header" style={s.title}>Pet Requests</Text>
      {message ? <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text> : null}
      {selected ? <View style={s.card}>
        <Button disabled={busy} onPress={() => { setSelected(null); setPhoto(null); setMessage(''); }}>Back to requests</Button>
        <Text accessibilityRole="header" style={s.title}>{selected.petName}</Text>
        <Text style={s.body}>{selected.biography}</Text>
        {photo ? <Image accessibilityLabel="Private pet reference photo" source={{uri: 'data:image/jpeg;base64,' + photo, cache: 'reload'}} resizeMode="contain" style={s.photo}/> :
          <Text style={s.body}>{busy ? 'Loading photo…' : 'Photo unavailable.'}</Text>}
        <Text style={s.body}>Private reference only. Review does not publish anything.</Text>
        <Button disabled={busy} onPress={() => update('review', {id: selected.id, status: selected.status === 'reviewed' ? 'new' : 'reviewed'})}>
          {selected.status === 'reviewed' ? 'Mark as new' : 'Mark reviewed'}
        </Button>
        <Button disabled={busy} onPress={() => {
          Alert.alert('Delete this pet request?', 'This removes the private submission and photo. It does not change the neighborhood.', [
          {text: 'Cancel', style: 'cancel'}, {text: 'Delete', style: 'destructive', onPress: () => { if (mounted.current) update('delete', {id: selected.id}); }},
        ]); }}>Delete request</Button>
      </View> : <>
        <Button disabled={busy} onPress={refresh}>Refresh requests</Button>
        {!requests.length && <Text style={s.body}>{busy ? 'Loading requests…' : 'No pet requests yet.'}</Text>}
        {requests.map(request => <Button key={request.id} disabled={busy} onPress={() => open(request)}>
          {request.petName} · {request.status === 'reviewed' ? 'Reviewed' : 'New'}
        </Button>)}
      </>}
  </View>;
}
const s = StyleSheet.create({
  surface:{flex:1,backgroundColor:'#FFF8F2'},
  content:{padding:16,gap:12,paddingBottom:40,maxWidth:650,width:'100%',alignSelf:'center'},
  title:{fontSize:27,fontWeight:'900',color:'#173557'},
  body:{fontSize:16,lineHeight:22,color:'#34465E'},
  label:{fontSize:16,color:'#173557',fontWeight:'800'},
  button:{minHeight:48,backgroundColor:'#C7F1EF',borderRadius:12,padding:12,justifyContent:'center'},
  disabled:{opacity:0.5},
  input:{minHeight:48,borderWidth:1,borderColor:'#937BB7',backgroundColor:'#FFF',borderRadius:12,padding:12,color:'#173557',fontSize:18},
  photo:{width:'100%',height:230,backgroundColor:'#F2E7FC'},
  card:{gap:12},
});
