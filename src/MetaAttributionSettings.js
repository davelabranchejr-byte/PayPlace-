import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from './Privacy';
import { attributionAvailable, attributionEnabled, setAttributionEnabled } from './meta-attribution-device';

export default function MetaAttributionSettings({ styles, visible }) {
  const [consent,setConsent]=useState(false), [busy,setBusy]=useState(false);
  useEffect(()=>{ if (visible) attributionEnabled().then(setConsent); }, [visible]);
  if (!attributionAvailable()) return null;
  return <View style={styles.card}>
    <Text style={styles.heading}>Optional ad measurement</Text>
    <Text style={styles.body}>Help PayPlace measure ads with Meta. If you allow it, the app can share an app activation and a new Plus trial event. Meta’s SDK may process device and app details. We never send bills, income, balances, debts, bank details, or your name or email with these events. Your choice never changes your PayPlace access.</Text>
    <Text style={styles.body}>{consent ? 'Ad measurement allowed.' : 'Ad measurement is off.'}</Text>
    <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.outline} onPress={async()=>{setBusy(true);try{setConsent(await setAttributionEnabled(!consent));}finally{setBusy(false);}}}>
      <Text style={styles.link}>{consent ? 'Turn off ad measurement' : 'Allow optional ad measurement'}</Text>
    </TouchableOpacity>
  </View>;
}
