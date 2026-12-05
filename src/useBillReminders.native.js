import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { planBillReminders, reconcileReminders } from './bill-reminders.mjs';
import { lighthouseDeliveryTime, planBillShock } from './bill-shock.mjs';

const CHANNEL = 'annie-private-reminders';
let queue = Promise.resolve();
export const drainBillReminders = () => queue.catch(() => {});
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
function allowed(permission) { return permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL; }
async function channel() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Annie’s quiet reminders', importance: Notifications.AndroidImportance.LOW,
    sound: null, enableVibrate: false, enableLights: false, showBadge: false,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });
}
export async function requestBillReminderPermission() {
  await channel();
  let permission = await Notifications.getPermissionsAsync();
  if (!allowed(permission) && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: false } });
  return allowed(permission);
}
async function sync(bills, settings, recordDelivery) {
  await channel();
  const permitted = allowed(await Notifications.getPermissionsAsync());
  const plan = planBillReminders(bills, { ...settings, enabled: settings?.enabled === true && permitted });
  const shock = planBillShock(settings?.paydayPlan, { ...settings?.billShock,
    enabled: settings?.billShock?.enabled === true && permitted,
    hour: settings?.hour ?? 9, minute: settings?.minute ?? 0 }).filter(item => item.date.getTime() < settings.billShock.plusThrough);
  plan.reminders.push(...shock);
  const count = await reconcileReminders(plan, {
    scheduled: Notifications.getAllScheduledNotificationsAsync,
    presented: async () => {
      const delivered = await Notifications.getPresentedNotificationsAsync();
      // Reconciliation can dismiss past reminders. Record them before that happens.
      delivered.forEach(recordDelivery);
      return delivered.map(item => item.request);
    },
    cancel: Notifications.cancelScheduledNotificationAsync,
    dismiss: Notifications.dismissNotificationAsync,
    schedule: item => Notifications.scheduleNotificationAsync({ identifier: item.identifier, content: item.content, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId: CHANNEL } }),
  });
  return { count: count - shock.length, shockCount: shock.length, needsDate: plan.needsDate,
    permissionBlocked: (settings?.enabled === true || settings?.billShock?.enabled === true) && !permitted, error: false };
}
export default function useBillReminders(bills, settings, ready, onOpenBills, onOpenLighthouse, onDelivery) {
  const [status, setStatus] = useState({ count: 0, needsDate: 0, permissionBlocked: false, error: false });
  const latest = useRef(); latest.current = { bills, settings, ready, onOpenBills, onOpenLighthouse, onDelivery };
  function recordDelivery(notification) {
    const deliveredAt = lighthouseDeliveryTime(notification);
    if (deliveredAt && latest.current.ready) latest.current.onDelivery?.(deliveredAt);
  }
  useEffect(() => {
    let active = true;
    function refresh() {
      const current = latest.current;
      if (!current.ready) return;
      const operation = queue.catch(() => {}).then(() => sync(current.bills, current.settings, item => { if (active) recordDelivery(item); }));
      queue = operation;
      operation.then(value => { if (active) setStatus(value); }, () => { if (active) setStatus(value => ({ ...value, error: true })); });
    }
    refresh();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, 60000);
    return () => { active = false; sub.remove(); clearInterval(timer); };
  }, [bills, settings, ready]);
  useEffect(() => {
    let active = true;
    const open = response => {
      const kind = response?.notification.request.content.data?.kind;
      if (active && (kind === 'payplace-bill-reminder' || kind === 'payplace-bill-shock')) {
        if (kind === 'payplace-bill-shock') { recordDelivery(response.notification); latest.current.onOpenLighthouse?.(); }
        else latest.current.onOpenBills();
        Notifications.clearLastNotificationResponseAsync().catch(() => {});
      }
    };
    const received = Notifications.addNotificationReceivedListener(recordDelivery);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    return () => { active = false; sub.remove(); received.remove(); };
  }, []);
  return { ...status, supported: true };
}
