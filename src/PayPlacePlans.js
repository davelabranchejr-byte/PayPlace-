import React from 'react';
import PlusMembership from './PlusMembership';
import { BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MascotTouchable as TouchableOpacity } from './MascotTouchable';

export const plans = [
  {
    id: 'basic',
    name: 'Basic',
    availability: 'Free',
    onboardingSummary: 'Plan bills and paydays, see your Safe to Spend estimate, and set savings goals.',
    color: '#08796E',
    fill: '#65EBEF',
    heading: 'Start with Daddy',
    artwork: require('../assets/characters/plan-basic-daddy.webp'),
    includes: 'Start wherever you are. No shame.',
    features: [
      ['Manual budget and Safe to Spend', 'Enter your balance and payday, then see what you can spend.', 'budget'],
      ['Bills, debts and reminders', 'Track bills, debts and subscriptions you enter yourself.', 'bills'],
      ['Monthly calendar', 'See due dates, recorded payments and paydays in one place.', 'monthlyCalendar'],
      ['Savings goals', 'Set a target and track your progress.', 'savings'],
      ['Spending categories', 'Organize purchases you enter.', 'spending'],
      ['Neighborhood', 'Visit the PayPlace mascots.', 'neighborhood'],
      ['Calm Garden', 'Take a quiet break with Annie and the mascots.', 'calm'],
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    availability: '30 days included with your account',
    onboardingAvailability: '30 days included with an account, then $4.99/month in the U.S. only if you subscribe.',
    onboardingSummary: 'Get earlier bill warnings with Lighthouse, compare debt payoff methods, and draft fee refund requests.',
    color: '#8C5900',
    fill: '#FFE455',
    heading: 'Build momentum with Taters',
    saying: 'Small bites. Big wins.',
    artwork: require('../assets/characters/plan-plus-tate.webp'),
    includes: 'Explore these Plus tools during your complimentary month. The US subscription price is $4.99 per month.',
    features: [
      ['Snowball, Mixed and Avalanche', 'Choose which debt to focus on and compare payoff approaches.', 'debt'],
      ['Micropayments tracker', 'Record small extra payments you make with your biller. Find the tracker in Bills & Banking under Bill tools, debt & payments.', 'micropayments'],
      ['Extra Paycheck Calendar', 'See projected paydays and plan how to use extra checks. Find the calendar in Budget under Paydays & savings.', 'extraCalendar'],
      ['Money outlook', 'See a month-end forecast, spending by category and how much to set aside per paycheck for your savings goals.', 'outlook'],
      ['Wyatt and Tomas’s Lighthouse', 'Get Bill Shock alerts up to four weeks before a bill falls just before payday.', 'lighthouse'],
      ['Fee Refund Request', 'Review fees, prepare a courtesy refund request and track follow-ups. No bank contact or money movement by PayPlace.', 'feeRefunds'],
      ['Printable monthly calendar', 'Print your month in portrait or landscape.', 'printCalendar'],
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    availability: 'In development',
    onboardingAvailability: 'Coming later. Not available to purchase.',
    onboardingSummary: 'Preview plans for bank sync and automatic subscription tracking.',
    color: '#6925A0',
    fill: '#DCABFF',
    heading: 'Queen Bobbie’s connected plan',
    saying: 'High maintenance, not high and mighty.',
    artwork: require('../assets/characters/plan-premium-queen-bobbie.webp'),
    includes: 'These connected tools are planned for a future release.',
    features: [
      ['Plaid bank sync', 'Connect supported accounts and import transactions.'],
      ['Automatic transaction categorization', 'Organize imported activity and review its categories.'],
      ['Subscription Detective', 'Find possible recurring charges and estimated renewal dates.'],
      ['Connected account insights', 'See spending across linked accounts.'],
    ],
  },
];

const plusTools = new Set(['debt', 'printCalendar', 'micropayments', 'extraCalendar', 'outlook', 'feeRefunds']);
export function canOpenPlanTool(tool, plusAccess) {
  return !plusTools.has(tool) || plusAccess;
}

const toolLabels = {
  lighthouse: 'Visit the Lighthouse',
  feeRefunds: 'Prepare a fee refund request',
  budget: 'Open Budget',
  bills: 'Open Bills & Banking',
  monthlyCalendar: 'View calendar',
  savings: 'Open savings goals',
  neighborhood: 'Visit the Neighborhood',
  calm: 'Open Calm Garden',
  debt: 'Choose a payoff strategy',
  micropayments: 'Open Micropayments',
  extraCalendar: 'View extra paychecks',
  spending: 'Review purchases',
  outlook: 'Open Money outlook',
  printCalendar: 'Open printable calendar',
};

export default function PayPlacePlans({ detail, onBack, selectedId, onSelectPlan, onOpenTool, onOpenDemo, plusAccess, plus, profile, onVerify, sample }) {
  const { width, fontScale } = useWindowDimensions();
  const wrapTabs = width < 350 || fontScale > 1.3;
  const selected = plans.find(plan => plan.id === selectedId);
  React.useEffect(() => {
    if (!detail) return;
    const subscription = BackHandler?.addEventListener('hardwareBackPress', () => { onBack(); return true; });
    return () => subscription?.remove();
  }, [detail, onBack]);
  const demoButton = (
    <Pressable accessibilityRole="button" accessibilityLabel="Try free Banking Demo from Plans"
      onPress={onOpenDemo} style={[styles.action, styles.demo]}>
      <Text style={styles.actionLabel}>Try the free Banking Demo</Text>
    </Pressable>
  );

  if (!detail) return (
    <ScrollView contentContainerStyle={styles.picker}>
      <Text accessibilityRole="header" style={styles.title}>PayPlace subscription plans</Text>
      <View style={[styles.tabs, wrapTabs && styles.wrapTabs]}>
        {plans.map(plan => (
          <TouchableOpacity key={plan.id} testID={`plan-${plan.id}`} accessibilityRole="button" accessibilityLabel={plan.name}
            accessibilityState={{ selected: plan.id === selectedId }} onPress={() => onSelectPlan(plan.id)}
            artworkMode="integrated" style={[styles.tab, wrapTabs && styles.wideTab, { backgroundColor: plan.fill, borderColor: plan.color }]}>
            <Image source={plan.artwork} resizeMode="contain" accessible={false}
              style={[styles.tabArtwork, { height: wrapTabs ? 62 : Math.min((width - 56) / 3, 120) }]} />
            <Text style={styles.tabLabel}>{plan.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.page} testID={`plan-detail-${selected.id}`}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to plans" onPress={onBack} style={styles.back}>
        <Text style={styles.backLabel}>‹  All plans</Text>
      </Pressable>
      <ScrollView key={selectedId} keyboardShouldPersistTaps="handled" style={styles.details} contentContainerStyle={styles.content}>
        <View style={styles.summary}>
          <Text accessibilityRole="header" style={styles.title}>{selected.name}</Text>
          <Text accessibilityRole="header" style={styles.heading}>{selected.heading}</Text>
          {selected.saying && <Text style={styles.saying}>{selected.saying}</Text>}
          <Text style={styles.availability}>{selected.availability}</Text>
          {selected.includes && <Text style={styles.copy}>{selected.includes}</Text>}
        </View>
        {selected.id === 'premium' && (
          <Text style={styles.note}>Live bank sync and automatic subscription finding are planned.</Text>
        )}
        {selected.id === 'plus' && <PlusMembership plus={plus} profile={profile} onVerify={onVerify} sample={sample}/>}
        {selected.id === 'basic' && demoButton}
        {selected.features.map(([title, detail, tool]) => (
          <View key={title} style={styles.feature}>
            <Text accessibilityRole="header" style={styles.featureTitle}>{title}</Text>
            <Text style={styles.copy}>{detail}</Text>
            {tool && (canOpenPlanTool(tool, plusAccess) ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${title} from Plans`}
              onPress={() => onOpenTool(tool)} style={styles.action}>
              <Text style={styles.actionLabel}>{toolLabels[tool]}</Text>
            </Pressable> : <Text style={styles.accessNote}>Requires an active Plus trial or subscription.</Text>)}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { paddingHorizontal: 16, paddingVertical: 8 },
  page: { flex: 1, minHeight: 0, backgroundColor: '#FFFCF7', paddingHorizontal: 20 },
  back: { minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center' },
  backLabel: { color: '#215854', fontSize: 17, fontWeight: '700' },
  title: { color: '#071A3A', fontSize: 24, fontWeight: '900', marginBottom: 8 },
  tabs: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  wrapTabs: { flexWrap: 'wrap' },
  tab: { flex: 1, minHeight: 48, minWidth: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 16, borderWidth: 2 },
  wideTab: { flexBasis: '44%' },
  tabArtwork: { width: '100%', flexShrink: 0 },
  tabLabel: { alignSelf: 'stretch', minWidth: 0, flexShrink: 0, color: '#071A3A', fontSize: 15, fontWeight: '900', textAlign: 'center', paddingHorizontal: 4, paddingVertical: 6 },
  details: { flex: 1 },
  accessNote: { color: '#425563', fontSize: 14, lineHeight: 20 },
  content: { gap: 10, paddingBottom: 18 },
  summary: { paddingVertical: 12, gap: 6 },
  heading: { color: '#071A3A', fontSize: 20, fontWeight: '900' },
  saying: { color: '#243952', fontSize: 17, fontWeight: '800' },
  availability: { color: '#071A3A', fontSize: 20, fontWeight: '900' },
  feature: { paddingVertical: 12, gap: 6, borderTopWidth: 1, borderColor: '#DBDBD1' },
  featureTitle: { color: '#071A3A', fontSize: 17, fontWeight: '900' },
  copy: { color: '#243952', fontSize: 15, lineHeight: 21 },
  note: { color: '#243952', fontSize: 15, lineHeight: 21, padding: 10, borderRadius: 12, backgroundColor: '#FFF0B5' },
  action: { backgroundColor: '#E5F0EA', alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', borderRadius: 14 },
  actionLabel: { color: '#071A3A', fontSize: 15, fontWeight: '800' },
  demo: { backgroundColor: '#E5F0EA', alignSelf: 'stretch', alignItems: 'center' },
});
