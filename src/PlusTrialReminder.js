import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function PlusTrialReminder({notice, onDismiss, onPlans}) {
  if (!notice) return null;
  const ends = new Date(notice.endsAt).toLocaleString(undefined, { month:'long', day:'numeric', hour:'numeric', minute:'2-digit' });
  return <Modal visible transparent animationType="fade" onRequestClose={onDismiss}>
    <View style={s.backdrop} accessibilityViewIsModal>
      <ScrollView style={s.box} contentContainerStyle={s.content} bounces={false}>
        <Text accessibilityRole="header" style={s.title}>Your free Plus access ends soon</Text>
        <Text style={s.body}>Your 30 days of Plus end on {ends}. Nothing renews automatically from this free period. If you subscribe early, Apple can charge you right away.</Text>
        {notice.features.length > 0 && <>
          <Text accessibilityRole="header" style={s.heading}>Plus tools you’ve opened on this device</Text>
          <Text style={s.body}>These tools pause when your free access ends:</Text>
          {notice.features.map(feature => <Text key={feature} style={s.body}>• {feature}</Text>)}
        </>}
        <Text style={s.body}>Basic is still free. Your saved records stay in PayPlace.</Text>
        <Pressable accessibilityRole="button" onPress={onPlans} style={[s.button, s.primary]}>
          <Text style={s.primaryText}>See PayPlace Plus options</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onDismiss} style={s.button}>
          <Text style={s.secondaryText}>Keep using free Basic</Text>
        </Pressable>
        <Text style={s.note}>Choosing Basic won’t end your remaining free Plus days early.</Text>
      </ScrollView>
    </View>
  </Modal>;
}
const s=StyleSheet.create({
  backdrop:{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#102333A8',padding:18},
  box:{flexGrow:0,width:'100%',maxWidth:490,maxHeight:'90%',borderRadius:20,backgroundColor:'#FFFCF4'},
  content:{gap:12,padding:22},
  title:{fontSize:26,fontWeight:'900',color:'#173C50'},
  heading:{fontSize:18,fontWeight:'800',color:'#173C50'},
  body:{fontSize:16,lineHeight:24,color:'#173C50'},
  note:{fontSize:14,lineHeight:20,color:'#34465E'},
  button:{minHeight:48,borderWidth:1,borderColor:'#173C50',borderRadius:12,padding:12,justifyContent:'center'},
  primary:{backgroundColor:'#173C50'},
  primaryText:{color:'white',fontWeight:'800',textAlign:'center',fontSize:16},
  secondaryText:{color:'#173C50',fontWeight:'800',textAlign:'center',fontSize:16},
});
