import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './Privacy';
import FittedArtwork from './FittedArtwork';
import { billShockSnapshot } from './bill-shock.mjs';
import { requestBillReminderPermission } from './useBillReminders';
import useNeighborhoodClock from './useNeighborhoodClock';
import { reminderDue, dateKey } from './fee-refunds.mjs';

export default function Lighthouse({ finance, sample, status, plusAccess, onOpenPlus, onChange, onBack, onBudget, onBills, onFeeRefunds }) {
  const now = useNeighborhoodClock();
  const refundDue = plusAccess ? (finance.feeRefundRequests || []).filter(r => reminderDue(r,dateKey(now))).length : 0;
  const snapshot = plusAccess ? billShockSnapshot(finance, now) : null;
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 400 || fontScale > 1.2;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const enabled = finance.billShock?.enabled === true;
  async function toggle() {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      if (!enabled && !sample && !(await requestBillReminderPermission())) {
        setMessage('Allow notifications in your phone’s PayPlace settings, then try again.');
        return;
      }
      onChange({ ...finance.billShock, enabled: !enabled });
    } catch { setMessage('Could not update Bill Shock notifications. Please try again.'); }
    finally { setBusy(false); }
  }
  return <ScrollView contentContainerStyle={s.wrap} testID="lighthouse-screen">
    <Pressable accessibilityRole="button" onPress={onBack} style={s.button}><Text style={s.buttonText}>Back to the neighborhood</Text></Pressable>
    <Text accessibilityRole="header" style={s.title}>Wyatt & Tomas’s Lighthouse</Text>
    <Text style={s.body}>A little piece of Heaven, together. A steady light for the days when money feels rough.</Text>
    <View style={[s.keepers, stacked && { flexDirection: 'column' }]}>
      <View style={[s.keeper, stacked && s.stackedKeeper]}><FittedArtwork source={require('../assets/characters/lighthouse-wyatt.webp')} aspectRatio={1199/1312} accessibilityLabel="Wyatt, an old Westie from New Hampshire, keeping the lighthouse" />
        <Text style={s.name}>Wyatt · Lighthouse keeper</Text><Text style={s.body}>A New Hampshire gentleman who loved a Dunkin’ run—because it meant a car ride.</Text></View>
      <View style={[s.keeper, stacked && s.stackedKeeper]}><FittedArtwork source={require('../assets/characters/lighthouse-tomas.webp')} aspectRatio={1199/1312} accessibilityLabel="Tomas, a grey and black tabby from Newark, beside the lighthouse" />
        <Text style={s.name}>Tomas · Harbor lookout</Text><Text style={s.body}>From the mean streets of Newark, NJ. Watching the horizon beside his brother.</Text></View>
    </View>
    {plusAccess && <View style={s.card}><Text style={s.heading}>Fee refund follow-ups</Text><Text style={s.body}>{refundDue ? 'A gentle reminder: '+refundDue+' refund request(s) are ready for a follow-up.' : 'Your fee refund tracker is here whenever you need it.'}</Text><Pressable accessibilityRole="button" style={s.button} onPress={onFeeRefunds}><Text style={s.buttonText}>Open Fee Refund Request</Text></Pressable></View>}
    {!plusAccess ? <View style={s.card}><Text style={s.heading}>Bill Shock with Wyatt and Tomas</Text><Text style={s.body}>Get early notice when a bill falls just before payday. Your account includes 30 days of PayPlace Plus.</Text><Pressable accessibilityRole="button" style={s.button} onPress={onOpenPlus}><Text style={s.buttonText}>View PayPlace Plus</Text></Pressable></View> : <View style={s.card}>
      <Text accessibilityRole="header" style={s.heading}>Bill Shock</Text>
      {!!finance.lighthouseInbox?.deliveredAt && <Text style={s.note}>A note from Wyatt and Tomas: check the bills below for anything due just before payday.</Text>}
      <Text style={s.body}>A heads-up for unpaid bills due one or two days before a projected payday. No shame. Just time to plan.</Text>
      <Text style={s.note}>Paydays are estimates from your Budget schedule. This does not move money, pay bills, or guarantee when a deposit arrives.</Text>
      {!snapshot.configured ? <><Text style={s.body}>Set your next payday and pay frequency to light the way.</Text><Pressable accessibilityRole="button" style={s.button} onPress={onBudget}><Text style={s.buttonText}>Set my payday in Budget</Text></Pressable></>
        : snapshot.bills.length ? snapshot.bills.map((bill, index) => <View key={`${bill.id}-${index}`} style={s.bill}>
          <Text style={s.name}>{bill.name || bill.title || 'Unpaid bill'}</Text>
          <Text style={s.body}>Due {bill.dueDate} · {bill.daysBeforePayday} {bill.daysBeforePayday === 1 ? 'day' : 'days'} before payday {bill.payday}</Text>
          <Text style={s.note}>Review your bill date and current balance before deciding what to do.</Text>
        </View>) : <Text style={s.body}>No dated unpaid bills fall one or two days before a projected payday in the next four calendar months.</Text>}
      {!!snapshot.needsDate && <Text style={s.body}>{snapshot.needsDate} unpaid {snapshot.needsDate === 1 ? 'bill needs' : 'bills need'} a full due date (YYYY-MM-DD) before the lookout can check it.</Text>}
      <Pressable accessibilityRole="button" style={s.button} onPress={onBills}><Text style={s.buttonText}>Review my bills</Text></Pressable>
      <Text style={s.heading}>Optional quiet notifications</Text>
      <Text style={s.body}>Get a discreet note four weeks before a flagged bill is due when there’s enough notice, and again the day before, at your bill-reminder time (9 AM by default). Quiet Mode’s reminder time applies. Bill names and amounts stay out of notifications.</Text>
      {sample ? <Text style={s.note}>Sample neighborhood: explore Bill Shock with fictional bills. No notifications are scheduled.</Text> : !status.supported ? <Text style={s.note}>Notifications are available in the iPhone and Android apps.</Text> : <>
        <Pressable accessibilityRole="switch" accessibilityLabel="Bill Shock notifications" accessibilityState={{ checked: enabled, disabled: busy }} disabled={busy} onPress={toggle} style={s.button}><Text style={s.buttonText}>{busy ? 'Checking…' : enabled ? 'Turn off Bill Shock notifications' : 'Enable Bill Shock notifications'}</Text></Pressable>
        {enabled && <Text style={s.note}>{status.error ? 'Could not update notifications. Reopen PayPlace to try again.' : status.permissionBlocked ? 'Notifications are blocked in your phone’s settings.' : 'Bill Shock is on. Up to 12 upcoming notification days are scheduled; past times are skipped. Reopen after changing your time zone. Phone settings may delay delivery.'}</Text>}
        {status.permissionBlocked && <Pressable accessibilityRole="button" style={s.button} onPress={() => Linking.openSettings()}><Text style={s.buttonText}>Open phone settings</Text></Pressable>}
      </>}
      {!!message && <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text>}
    </View>}
  </ScrollView>;
}
const s = StyleSheet.create({
  wrap: { padding: 18, gap: 14 }, title: { fontSize: 27, fontWeight: '900', color: '#173C50' },
  heading: { fontSize: 22, fontWeight: '800', color: '#173C50' }, name: { fontSize: 18, fontWeight: '800', color: '#173C50', marginTop: 8 },
  body: { fontSize: 16, lineHeight: 24, color: '#173C50' }, note: { fontSize: 14, lineHeight: 21, color: '#34465E' },
  keepers: { flexDirection: 'row', gap: 16 }, keeper: { flex: 1, minWidth: 0 }, stackedKeeper: { flex: 0, width: '100%' },
  card: { padding: 18, backgroundColor: '#F2F8FC', borderColor: '#9BCAD8', borderWidth: 1, borderRadius: 20, gap: 14 },
  bill: { borderTopWidth: 1, borderColor: '#BDD5DE', paddingTop: 10, gap: 4 },
  button: { minHeight: 48, padding: 13, borderRadius: 14, backgroundColor: '#173C50', justifyContent: 'center' },
  buttonText: { color: '#FFF4D5', fontWeight: '800', fontSize: 16, textAlign: 'center' },
});
