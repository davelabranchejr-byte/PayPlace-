const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const React = require('react');
const { create, act } = require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT = true;
const root = path.resolve(__dirname, '..');
const models = new Map();

function textContent(children) {
  return React.Children.toArray(children).map(child =>
    React.isValidElement(child) ? textContent(child.props.children) : String(child)
  ).join('');
}

test.before(async () => {
  for (const file of fs.readdirSync(path.join(root, 'src')).filter(name => name.endsWith('.mjs'))) {
    models.set(path.join(root, 'src', file), await import(path.join(root, 'src', file)));
  }
});

// Execute the real app and its components. Only native/device services are mocked.
function appHarness(savedFinance = {}, profile = { name: 'Dave', email: 'd@example.test', emailVerified: true, completed: true }, scanner = {}, viewport = { width: 375, height: 812, fontScale: 1 }) {
  const vaultModel = models.get(path.join(root, 'src/vault-storage.mjs'));
  const records = new Map([
    [vaultModel.PROFILE_KEY, JSON.stringify(profile)],
    [vaultModel.FINANCE_KEY, JSON.stringify(savedFinance)],
  ]);
  const listeners = new Set();
  const alerts = [], openedURLs = [], videoPlayers = [], videoShares = [];
  const appState = { currentState: 'active', addEventListener: (_, fn) => {
    listeners.add(fn); return { remove: () => listeners.delete(fn) };
  } };
  let resolveAuth, authCalls = 0;
  const ui = Object.fromEntries(['View', 'Text', 'TextInput', 'SafeAreaView', 'ScrollView', 'TouchableOpacity',
    'Pressable', 'KeyboardAvoidingView', 'ActivityIndicator', 'Switch'].map(name => [name, name]));
  const Image = props => React.createElement('Image', props);
  Image.resolveAssetSource = () => ({ width: 1536, height: 1024 });
  // Native Modal does not mount hidden content.
  const Modal = ({ visible, children, ...props }) => visible ? React.createElement('Modal', props, children) : null;
  Object.assign(ui, { Image, Modal, Platform: { OS: 'ios', select: values => values.ios ?? values.default }, AppState: appState,
    useWindowDimensions: () => viewport,
    StyleSheet: { create: value => value, flatten: function flatten(value) { return Array.isArray(value) ? Object.assign({}, ...value.map(flatten)) : value || {}; }, absoluteFillObject: { position: 'absolute' } },
    BackHandler: { addEventListener: () => ({ remove() {} }) }, Alert: { alert: (...args) => alerts.push(args) }, Linking: { openURL: async url => openedURLs.push(url), openSettings: async () => {} },
    AccessibilityInfo: { isReduceMotionEnabled: async () => true, addEventListener: () => ({ remove() {} }) },
    Animated: { Value: class { setValue() {} interpolate() { return 0; } }, Text: 'AnimatedText', View: 'AnimatedView', Image },
  });
  const cache = new Map();
  const imageIds = new Map();
  function load(file) {
    if (models.has(file)) return models.get(file);
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} }; cache.set(file, module);
    const code = babel.transformSync(fs.readFileSync(file, 'utf8'), {
      configFile: false, babelrc: false,
      plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
    }).code;
    function dependency(name) {
      if (name === 'react') return React;
      if (name === 'react-native') return ui;
      if (name.endsWith('/owner-session') && scanner.ownerSessionStore) return {ownerSessionStore:scanner.ownerSessionStore};
      if (name.endsWith('/bill-import')) return {supportsBillImport:true,importBillDocuments:scanner.importDocuments || (async()=>null),importBillBatch:scanner.importBatch || (async()=>null)};
      if (name.endsWith('/per-view-sharing')) return { sharePerViewVideo: async (source, id) => { videoShares.push({source,id}); return {status:'returned'}; } };
      if (name.endsWith('/monthly-calendar-print')) return { printCalendar: async () => {} };
      if (name.endsWith('/bill-photo')) return { supportsBillPhoto:true, scanBillPhoto:scanner.scanPhoto || (async () => null) };
      if (name === '@expo/vector-icons') return { Ionicons: 'Ionicons' };
      if (name === 'expo-status-bar') return { StatusBar: 'StatusBar' };
      if (name === 'expo-constants') return { expoConfig: { extra: { metaAttributionEnabled: false } } };
      if (name === 'expo-image') return { Image };
      if (name === 'expo-video') return { VideoView: 'VideoView', useVideoPlayer: (_, setup) => {
        const [player] = React.useState(() => {
          const callbacks = new Map();
          const instance = { duration: 66, currentTime: 0, plays: 0, pauses: 0,
            replaceAsync: async source => { instance.source = source; },
            play() { this.plays++; }, pause() { this.pauses++; },
            addListener(name, callback) { if (!callbacks.has(name)) callbacks.set(name, new Set()); callbacks.get(name).add(callback); return { remove: () => callbacks.get(name).delete(callback) }; },
            emit(name, payload) { for (const callback of callbacks.get(name) || []) callback(payload); },
          };
          videoPlayers.push(instance);
          setup?.(instance); return instance;
        });
        return player;
      } };
      if (name === 'expo-image-picker') return { launchImageLibraryAsync: scanner.pickPetImage || (async () => ({canceled:true})) };
      if (name === 'expo-image-manipulator') return { SaveFormat:{JPEG:'jpeg'}, manipulateAsync: scanner.preparePetImage || (async () => ({})) };
      if (name === 'expo-file-system/legacy') return {cacheDirectory:'file:///cache/',deleteAsync:async()=>{}};
      if (name === 'expo-crypto') return { getRandomBytes: count => new Uint8Array(count) };
      if (name === 'expo-screen-orientation') return { lockAsync: async () => {}, OrientationLock: { DEFAULT: 0, PORTRAIT_UP: 3 } };
      if (name === 'expo-modules-core') return { requireOptionalNativeModule: name => name === 'PayPlaceStore' ? scanner.appleStore || null : null };
      if (name === 'expo-secure-store') return { getItemAsync: async key => key === 'payplace.plus.session.v1' ? (profile.email ? JSON.stringify({email:profile.email,token:'test-plus-session'}) : null) : 'enabled', setItemAsync: async () => {} };
      if (name === 'expo-local-authentication') return { SecurityLevel: { SECRET: 1 }, getEnrolledLevelAsync: async () => 2,
        authenticateAsync: () => { authCalls++; return new Promise(resolve => { resolveAuth = resolve; }); } };
      if (/\.(png|jpg|jpeg|webp|mp4)$/.test(name)) {
        const asset = path.resolve(path.dirname(file), name);
        if (!imageIds.has(asset)) imageIds.set(asset, imageIds.size + 1);
        return imageIds.get(asset);
      }
      if (name.endsWith('/secure-storage')) return {
        getItem: async key => records.get(key) ?? null,
        setItem: async (key, value) => records.set(key, value),
        setItems: async values => { Object.entries(values).forEach(([key, value]) => records.set(key, value)); },
        removeItem: async key => records.delete(key),
        replaceAll: async values => { records.clear(); Object.entries(values).forEach(([key, value]) => records.set(key, value)); },
      };
      if (name.endsWith('/useBillReminders')) return { __esModule: true,
        default: (...args) => { scanner.captureBillReminderCallbacks?.(args); return { supported:true, count:0 }; }, requestBillReminderPermission: async () => true };
      if (name.endsWith('/useAnnieCare')) return { __esModule: true, default: () => ({supported:true,error:false}) };
      if (name.endsWith('/useSubscriptionReminders')) return { __esModule: true, default: () => ({ supported: true, count: 0 }) };
      if (name.endsWith('/backup-files')) return { pickBackupFile: async () => {}, saveBackupFile: async () => {} };
      if (name.endsWith('/device-deletion')) return { clearDeviceRecords: async storage => storage.replaceAll({}) };
      if (name.startsWith('.')) {
        const target = path.resolve(path.dirname(file), name);
        return load(fs.existsSync(target) ? target : `${target}.js`);
      }
      throw new Error(`Unmocked device dependency: ${name}`);
    }
    vm.runInNewContext(code, { module, exports: module.exports, require: dependency, console, Date, Math,
      URL, URLSearchParams, AbortController, fetch: async (url, options) => {
        if (url.endsWith('/api/plus/status')) {
          if (scanner.plusStatus) return {ok:true, json:scanner.plusStatus};
          const now=Date.now(), trialEnd=now+(scanner.expiredPlus?-1:7)*86400000;
          return { ok:true, json:async()=>({appAccountToken:'fixture',serverTime:now,trialEndsAt:trialEnd,paidUntil:0,status:scanner.expiredPlus?'basic':'trial'}) };
        }
        if (url.endsWith('/api/plus/purchase') && scanner.plusPurchase) return scanner.plusPurchase(JSON.parse(options.body));
        if (url.endsWith('/api/plus/annual-pet') && scanner.submitPet) return scanner.submitPet(JSON.parse(options.body));
        if (url.includes('/api/cabaret-owner/') && scanner.ownerRequest) return scanner.ownerRequest(url.split('/api/cabaret-owner/')[1], options);
        if (scanner.weatherRequest) return scanner.weatherRequest(url, options);
        throw new Error('Unexpected network request');
      },
      setInterval: () => 1, clearInterval() {}, setTimeout, clearTimeout,
      ...(file.endsWith("/usePayPlacePlus.js") ? scanner.plusClock : {}),
    }, { filename: file });
    return module.exports;
  }
  return { App: load(path.join(root, 'App.js')).default,
    usePlus: load(path.join(root, 'src/usePayPlacePlus.js')).default,
    PlusMembership: load(path.join(root, 'src/PlusMembership.js')).default,
    Scanner: load(path.join(root, 'src/BillScanner.js')).default,
    Billiam: load(path.join(root, 'src/BilliamHome.js')).default,
    LivingNeighborhood: load(path.join(root, 'src/LivingNeighborhood.js')).default,
    Household: load(path.join(root, 'src/HouseholdPlan.js')).default,
    Mirror: load(path.join(root, 'src/BobbieSmartMirror.js')).default, records, alerts, openedURLs,
    finance: () => JSON.parse(records.get(vaultModel.FINANCE_KEY)),
    artworkId: relativePath => imageIds.get(path.join(root, relativePath)),
    videoPlayers, videoShares, authCalls: () => authCalls, completeAuthentication: result => resolveAuth(result),
    setAppState: state => { appState.currentState = state; listeners.forEach(fn => fn(state)); },
  };
}

test('Bills & Banking debt actions stay readable and keep their actions at regular and large text sizes', async () => {
  const debts = [
    { id: 'personal', name: 'Personal Loan', balance: 6200, apr: 13.4, minimum: 210 },
    { id: 'car', name: 'Car Loan', balance: 9400, apr: 6.2, minimum: 320 },
  ];
  const flat = value => Array.isArray(value) ? Object.assign({}, ...value.map(flat)) : value || {};
  for (const [width, fontScale, direction] of [[375, 1, 'row'], [320, 1, 'column'], [390, 1.5, 'column']]) {
    const harness = appHarness({ balance: 500, bills: [], debts }, undefined, {}, { width, height: 812, fontScale });
    let renderer, pending;
    const button = label => renderer.root.findAllByType('TouchableOpacity').find(n => n.props.accessibilityLabel === label);
    const press = async label => {
      const target = button(label);
      assert.ok(target, label);
      await act(async () => target.props.onPress());
    };
    try {
      await act(async () => { renderer = create(React.createElement(harness.App)); });
      await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
      await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
      if (!button('Open Bills & Banking')) await press('Open neighborhood menu');
      await press('Open Bills & Banking');
      await press('Bill tools, debt & payments');
      await press('Open My debt plan');
      const rows = renderer.root.findAllByType('View').filter(n => n.props.testID === 'debt-payment-actions');
      assert.equal(rows.length, 2);
      const remove = button('Remove Personal Loan');
      const parentView = node => {
        let parent = node.parent;
        while (parent && parent.type !== 'View') parent = parent.parent;
        return parent;
      };
      const row = rows.find(candidate => parentView(candidate) === parentView(remove));
      assert.ok(row, 'Remove gets its own row within the same card');
      assert.equal(flat(row.props.style).flexDirection, direction);
      assert.notEqual(flat(row.props.style).flexWrap, 'wrap');
      const pay = row.findAllByType('TouchableOpacity');
      assert.equal(pay.length, 2);
      for (const [control, file] of [[pay[0], 'westley-tate-25'], [pay[1], 'bobbie-100']]) {
        const art = control.findByType('Image');
        assert.equal(art.props.source, harness.artworkId(`assets/payplace-bucks/${file}.png`));
        assert.equal(art.props.accessible, false);
        assert.equal(art.props.resizeMode, 'contain');
      }
      for (const control of [...pay, remove]) {
        assert.equal(control.props.accessibilityRole, 'button');
        assert.ok(flat(control.props.style).minHeight >= 48);
        assert.equal(flat(control.props.style).height, undefined);
        const label = control.findByType('Text');
        assert.equal(label.props.numberOfLines, undefined);
        assert.equal(label.props.allowFontScaling, undefined);
        assert.ok(flat(label.props.style).fontSize >= 18);
      }
      const pay100 = pay.find(control => control.findByType('Text').props.children === 'Pay $100');
      assert.ok(pay100);
      await act(() => pay100.props.onPress());
      assert.equal(harness.finance().debts.find(d => d.id === 'personal').balance, 6100);
      await press('Remove Personal Loan');
      assert.ok(!harness.finance().debts.some(d => d.id === 'personal'));
      assert.ok(button('Remove Car Loan'));
    } finally {
      if (renderer) await act(() => renderer.unmount());
    }
  }
});

test('banking demo shares categories, spending, recurring detection and savings while Facebook opens the supplied community', async () => {
  const harness = appHarness({ balance: 87, bills: [], debts: [] });
  let renderer, pending;
  const button = label => renderer.root.findAll(n => ['TouchableOpacity', 'Pressable'].includes(n.type)).find(n => n.props.accessibilityLabel === label);
  const press = async label => { assert.ok(button(label), label); await act(async () => button(label).props.onPress()); };
  const input = async (label, value) => { const field = renderer.root.findAllByType('TextInput').find(n => n.props.accessibilityLabel === label); assert.ok(field, label); await act(() => field.props.onChangeText(value)); };
  const hub = () => renderer.root.find(n => n.type?.name === 'PremiumResilienceHub');
  try {
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    const personal = JSON.stringify(harness.finance());
    await press('Visit Daddy’s House from the map');
    await press('Open Daddy’s laptop to email him');
    assert.ok(button('Open Daddy’s owner inbox'));
    assert.equal(button('Open private Pet Requests'), undefined);
    await press('Open an email draft instead');
    assert.equal(harness.openedURLs.at(-1), 'mailto:annieoaktree@payplace.app?subject=Hello%20Daddy%20%E2%80%94%20PayPlace');
    await press('Close Daddy’s laptop');
    await press('Open Daddy’s suggestion box');
    assert.ok(button('Close beta feedback'));
    await press('Close beta feedback');
    assert.equal(button('Close beta feedback'), undefined);
    await press('Join the Neighborhood on Facebook');
    assert.equal(harness.openedURLs.at(-1), 'https://www.facebook.com/share/1FRdYmPwum/?mibextid=wwXIfr');
    await press('Open Bills & Banking'); await press('Banking & subscriptions'); await press('Open Banking Demo'); await press('Try Bobbie’s banking demo'); await input('Demo username', 'Bobbie'); await input('Demo password', 'litterbox'); await press('Open Bobbie’s banking demo');
    assert.equal(hub().props.finance.bankActivity.source, 'demo');
    const importedIds=hub().props.finance.categorization.transactions.map(t=>t.id);
    assert.ok(button('View connected demo accounts'));
    await press('View connected demo accounts'); await press('Back to Banking Demo');
    await press('View connected demo accounts'); await press('Back to Banking Demo');
    assert.deepEqual(hub().props.finance.categorization.transactions.map(t=>t.id),importedIds,'viewing already loaded demo data never imports it twice');
    const bankingCategories = button('Open purchases and remembered categories')
      .find(node => node.type?.name === 'FittedArtwork');
    assert.equal(bankingCategories.props.source, harness.artworkId('assets/characters/feature-purchase-categories-bobbie.png'));
    await press('Open purchases and remembered categories');
    await press('Change category for Costco, Shopping, Sample checking, $130.00');
    await press('Choose Groceries'); await press('Remember for this account'); await press('Save my choice'); await press('← Back to my neighborhood');
    await press('Open Automatic Money Watch');
    assert.ok(renderer.root.findAllByType('Text').some(n => textContent(n.props.children).includes('Pawtify')));
    await press('Open Subscription Detective'); await press('Review detected CatFlix'); await press('Save this case');
    assert.equal(hub().props.finance.subscriptions.length, 1);
    assert.ok(hub().props.finance.subscriptions[0].detectionKey);
    assert.equal(button('Review detected CatFlix'), undefined, 'accepted clues do not appear twice');
    await press('Close Detective Clubhouse');
    await press('Back to Bills and Banking');
    await press('Banking & subscriptions');
    assert.equal(button('Plaid bank-linking availability'), undefined, 'a fictional plan cannot open bank linking');
    await press('Open Banking Demo'); await press('Open Round Up & Save');
    await press('Turn on sample round-ups'); await press('Simulate next purchase batch');
    const sample = hub().props.finance;
    assert.ok(sample.balance < 320);
    assert.ok(sample.premiumBeta.sampleFund > 100);
    const model = models.get(path.join(root, 'src/merchant-categories.mjs'));
    const costco = sample.categorization.transactions.find(t => t.id === 'demo-costco-1');
    assert.equal(model.purchaseCategory(sample.categorization, costco).category, 'Groceries');
    assert.equal(JSON.stringify(harness.finance()), personal, 'demo data never enters the stored personal plan');
    await press('Return to my personal plan');
    assert.equal(harness.finance().balance, 87);
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('onboarding saves the chosen plan and payoff method with the verified profile', async () => {
  const vault = models.get(path.join(root, 'src/vault-storage.mjs'));
  const harness = appHarness({ bills: [], debts: [{ id: 'larger', balance: 500 }, { id: 'small', balance: 35 }] }, {
    name: 'Dave', email: 'd@example.test', emailVerified: true, completed: false,
    onboardingProgress: { version: 1, stage: 'questions', stepIndex: 7 },
  });
  let renderer, pending;
  const button = label => renderer.root.findAllByType('TouchableOpacity').find(node =>
    node.props.testID === label || node.props.accessibilityLabel === label || textContent(node.props.children) === label);
  const press = async label => { assert.ok(button(label), label); await act(async () => button(label).props.onPress()); };
  try {
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    await press('Mixed. Pay off one small balance, then focus on the highest interest rate.');
    await press('Next');
    await press('onboarding-plan-plus');
    await press('Meet Annie');
    const enter = renderer.root.findAllByType('TouchableOpacity').find(node => textContent(node.props.children).includes('Enter the neighborhood'));
    await act(async () => enter.props.onPress());
    assert.equal(harness.finance().payoffMode, 'mixed');
    assert.equal(harness.finance().mixedQuickWinId, 'small');
    assert.equal(JSON.parse(harness.records.get(vault.PROFILE_KEY)).planPreference, 'plus');
    await press('Open neighborhood menu');
    await press('Open PayPlace subscription plans');
    assert.equal(button('Plus').props.accessibilityState.selected, true);
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('Annie’s illustrated shelves, Daddy story and natural spa reading survive checkout and relaunch', async () => {
  const harness = appHarness({balance:321.45, bills:[], debts:[]});
  let renderer, pending;
  const button = label => renderer.root.findAll(node => ['TouchableOpacity','Pressable'].includes(node.type)).find(node => node.props.accessibilityLabel === label);
  const press = async label => {assert.ok(button(label), label); await act(() => button(label).props.onPress());};
  const unlock = async () => {
    await act(async () => {renderer = create(React.createElement(harness.App));});
    await act(() => {pending = button('Unlock PayPlace').props.onPress();});
    await act(async () => {harness.completeAuthentication({success:true}); await pending;});
  };
  const shelf = () => renderer.root.findByProps({testID:'library-shelf-artwork'}).props.source;
  const slot = () => renderer.root.findByProps({testID:'library-slot-A1'});
  const id = 'before-you-call-me-difficult';
  try {
    await unlock();
    await press('Visit Annie’s House from the map'); await press('Visit Annie’s Neighborhood Library');
    const stocked = shelf(), originalTarget = slot().props.style({pressed:false});
    assert.equal(slot().findAllByType('Image').length, 0, 'hit target is transparent; the shelf is one complete illustration');
    await press('Read Everyone Belongs Here by Daddy');
    assert.ok(renderer.root.findAllByType('Text').some(n => n.props.children === 'Money without shame.'));
    assert.ok(renderer.root.findAllByType('Text').some(n => typeof n.props.children === 'string' && n.props.children.includes('Your balance is a number. It is not a measure of your worth.')));
    await press('Back to the library shelves');
    await press('Take a closer look at the library');
    assert.equal(renderer.root.findAll(node=>node.type==='Pressable'&&node.props.testID==='library-slot-A1').length, 2, 'enlarged shelves retain working book targets');
    await press('Back to Annie’s library');
    await act(() => slot().props.onPress());
    await press('Choose Bobbie as reader');
    const borrow = button('Borrow for Bobbie');
    await act(() => {borrow.props.onPress(); borrow.props.onPress();});
    assert.equal(harness.finance().neighborhoodLibrary.loans[id].reader, 'bobbie');
    assert.equal(harness.finance().neighborhoodLibrary.history.length, 1, 'duplicate tap cannot duplicate loan');
    await press('Back to Annie’s library');
    const away = shelf();
    assert.notEqual(away, stocked, 'checkout selects the painted wooden-gap scene');
    assert.deepEqual(slot().props.style({pressed:false}), originalTarget, 'the book and its gap keep the exact same coordinates');
    await press('Open Home'); await press('Visit Bobbie’s Boutique from the map');
    assert.ok(renderer.root.findAllByType('Text').some(node => node.props.children === 'High maintenance, not high and mighty.'));
    const readingScene = renderer.root.findByProps({testID:'library-reading-scene-bobbie'});
    const paintedBook = readingScene.props.source;
    assert.equal(readingScene.findAllByType('Image').length, 1, 'character and held book are one painted scene');
    await press('Bobbie is reading Before You Call Me Difficult. Open book details');
    await press('View Emma’s book on Amazon');
    assert.equal(harness.openedURLs.at(-1), 'https://a.co/d/09P0VmeL');
    await press('Back to reading');
    await press('Open Home'); await press('Open neighborhood menu'); await press('Open Em’s Pet Spa');
    await press('Open Em’s scrapbook'); await press('Open Spa-day memories'); for (let i=0;i<3;i++) await press('Next spa scene');
    const spaBook = button('Open Emma’s book Bobbie is reading at the spa');
    assert.ok(spaBook, 'Bobbie’s borrowed book stays available in the past-visit scrapbook');
    assert.equal(spaBook.findAllByType('Image').find(n=>n.props.source===paintedBook)?.props.source, paintedBook, 'the spa displays the same naturally held book artwork');
    await press('Open Emma’s book Bobbie is reading at the spa');
    await press('Back to Em’s Pet Spa');
    await act(() => renderer.unmount());
    await unlock();
    assert.equal(harness.finance().neighborhoodLibrary.loans[id].reader, 'bobbie');
    await press('Open neighborhood menu'); await press('Open Em’s Pet Spa');
    await press('Open the library book Bobbie borrowed');
    await press('Return to shelf A1'); await press('Back to Em’s Pet Spa');
    assert.equal(button('Open Emma’s book Bobbie is reading at the spa'), undefined, 'return restores the magazine spa scene');
    await press('Open Home'); await press('Visit Annie’s House from the map'); await press('Visit Annie’s Neighborhood Library');
    assert.equal(shelf(), stocked, 'return restores the same fully stocked shelf');
    assert.deepEqual(slot().props.style({pressed:false}), originalTarget);
    assert.equal(harness.finance().neighborhoodLibrary.history.length, 2);
    assert.equal(harness.finance().balance, 321.45);
  } finally {if (renderer) await act(() => renderer.unmount());}
});


test('an existing Daddy checkout shows the couch reading scene after unlock and relaunch, then returns to A1', async () => {
  const {checkoutBook} = models.get(path.join(root, 'src/neighborhood-library.mjs'));
  const id = 'before-you-call-me-difficult';
  const savedLibrary = checkoutBook(undefined, id, 'daddy');
  const harness = appHarness({balance:88.21,bills:[],debts:[],neighborhoodLibrary:savedLibrary});
  let renderer, pending;
  const button = label => renderer.root.findAll(n => ['TouchableOpacity', 'Pressable'].includes(n.type)).find(n => n.props.accessibilityLabel === label);
  const press = async label => {assert.ok(button(label), label); await act(() => button(label).props.onPress());};
  const openLibrary = async () => {
    await act(async () => {renderer = create(React.createElement(harness.App));});
    await act(() => {pending = button('Unlock PayPlace').props.onPress();});
    await act(async () => {harness.completeAuthentication({success:true}); await pending;});
    await press('Visit Annie’s House from the map'); await press('Visit Annie’s Neighborhood Library');
  };
  try {
    await openLibrary();
    const scene = renderer.root.findByProps({testID:'library-reading-scene-daddy'});
    assert.ok(scene.props.source, 'saved Daddy loans must have actual artwork');
    assert.equal(scene.findAllByType('Image').length, 1, 'the held book and pet pile are one complete scene');
    assert.match(scene.props.accessibilityLabel, /Daddy reclining on Annie’s couch/);
    assert.match(scene.props.accessibilityLabel, /Bobbie, Westley, Tate and Chapo/);
    assertIllustrationFits(scene);
    const away = renderer.root.findByProps({testID:'library-shelf-artwork'}).props.source;
    const target = renderer.root.findByProps({testID:'library-slot-A1'}).props.style({pressed:false});
    await press('Daddy is reading Before You Call Me Difficult. Open book details');
    await press('Back to Annie’s library');
    await act(() => renderer.unmount());
    await openLibrary();
    assert.ok(renderer.root.findByProps({testID:'library-reading-scene-daddy'}));
    assert.equal(harness.finance().neighborhoodLibrary.loans[id].reader, 'daddy');
    await press('Daddy is reading Before You Call Me Difficult. Open book details');
    await press('Return to shelf A1'); await press('Back to Annie’s library');
    assert.equal(renderer.root.findAllByProps({testID:'library-reading-scene-daddy'}).length, 0);
    assert.notEqual(renderer.root.findByProps({testID:'library-shelf-artwork'}).props.source, away);
    assert.deepEqual(renderer.root.findByProps({testID:'library-slot-A1'}).props.style({pressed:false}), target);
    assert.equal(harness.finance().balance, 88.21);
  } finally {if (renderer) await act(() => renderer.unmount());}
});

function assertIllustrationFits(illustration) {
  const image = illustration.findAllByType('Image').find(n=>n.props.style?.width==='100%'&&n.props.style?.height==='100%');
  assert.equal(image.props.resizeMode, 'contain');
  assert.equal(image.props.style.width, '100%');
  assert.equal(image.props.style.height, '100%');
  assert.equal(image.props.style.position, undefined, 'native intrinsic dimensions must not override an absolute-positioned image');
  const frame = illustration.findAllByType('View')[0];
  const style = Object.assign({}, ...frame.props.style);
  assert.equal(style.width, '100%');
  assert.equal(style.overflow, 'hidden');
  assert.ok(style.aspectRatio > 0, 'the enclosing frame has a resolved height');
}

test('Smart Mirror keeps all four panels inside the measured phone viewport after resizing', async () => {
  const harness = appHarness();
  let renderer;
  await act(async () => { renderer = create(React.createElement(harness.Mirror, {
    finance: { balance: 300, bills: [], debts: [] }, onAction: () => true, onBudget: () => {},
  })); });
  const byId = id => renderer.root.findAll(node => node.props.testID === id && typeof node.type === 'string')[0];
  const flatten = style => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
  try {
    await act(() => byId('bobbie-smart-mirror').props.onPress());
    for (const width of [320, 353, 393, 430, 568, 844]) {
      await act(() => byId('smart-mirror-scroll').props.onLayout({ nativeEvent: { layout: { width } } }));
      for (const tab of ['check', 'treat', 'balance', 'looks']) {
        await act(() => byId(`mirror-tab-${tab}`).props.onPress());
        const scroll = byId('smart-mirror-scroll');
        assert.equal(flatten(scroll.props.contentContainerStyle).width, width,
          'vertical scroll content must have the viewport width, rather than an intrinsic image width');
        assert.equal(scroll.props.horizontal, undefined);
        const content = flatten(byId('smart-mirror-content').props.style);
        assert.equal(content.width, '100%');
        assert.ok(content.maxWidth <= 600, 'wide screens keep readable content');
        assert.equal(flatten(byId('smart-mirror-panel').props.style).width, '100%');
        assertIllustrationFits(renderer.root.findAll(n => n.type?.name === 'ContainedIllustration')[0]);
        assert.equal(renderer.root.findAllByType('TouchableOpacity').filter(n => n.props.accessibilityRole === 'tab').length, 4);
        assert.ok(renderer.root.findAllByType('TextInput').every(n => !n.props.style?.width || n.props.style.width === '100%'));
      }
    }
    await act(() => byId('mirror-tab-check').props.onPress());
    const field = label => renderer.root.findAllByType('TextInput').find(n => n.props.accessibilityLabel === label);
    await act(() => field('Full cost, including tax and fees').props.onChangeText('25.00'));
    const ask = renderer.root.findAllByType('TouchableOpacity').find(n => n.findAllByType('Text').some(t => t.props.children === 'Ask the mirror'));
    await act(() => ask.props.onPress());
    assert.ok(renderer.root.findAllByType('Text').some(n => n.props.children === 'There’s room in your current plan.'));
    await act(() => byId('close-smart-mirror').props.onPress());
    assert.equal(renderer.root.findAllByType('ScrollView').length, 0);
  } finally { await act(() => renderer.unmount()); }
});

test('a returning neighbor unlocks, enters Home and opens every Premium panel without a render crash', async () => {
  const harness = appHarness({ balance: 300, nextPaycheck: 500,
    bills: [{ id: 'power', name: 'Power', amount: '120.00', dueDate: '2026-10-01', status: 'Upcoming', category: 'utilities' }], debts: [] });
  let renderer, pending;
  await act(async () => { renderer = create(React.createElement(harness.App)); });
  const button = label => renderer.root.findAll(node => ['TouchableOpacity', 'Pressable'].includes(node.type)).find(node => node.props.accessibilityLabel === label);
  try {
    assert.equal(button('Open Bills & Banking'), undefined, 'finances must stay unmounted before authentication');
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(() => button('Checking device authentication').props.onPress());
    assert.equal(harness.authCalls(), 1);
    await act(async () => { harness.completeAuthentication({ success: false, error: 'user_cancel' }); await pending; });
    assert.equal(button('Open Bills & Banking'), undefined);
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(() => harness.setAppState('background'));
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    assert.equal(button('Open Bills & Banking'), undefined, 'background authentication cannot expose finances');
    await act(() => harness.setAppState('active'));
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(() => harness.setAppState('inactive'));
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    await act(() => harness.setAppState('active'));
    const map = renderer.root.find(node => node.type?.name === 'LivingNeighborhood');
    assert.equal(map.props.showTreehouses, true);
    assert.equal(map.props.mapOnly, true);
    assert.equal(button('Open Home'), undefined, 'the map opens without the tab bar');
    const skipWelcome = button('Skip welcome and explore Home');
    if (skipWelcome) await act(() => skipWelcome.props.onPress());
    assert.ok(button('Visit Wyatt and Tomas’s Lighthouse'), 'the portrait map has a signed lighthouse');
    const shortcut = renderer.root.findAllByType('TouchableOpacity').find(node => node.props.accessibilityLabel?.startsWith('Safe to Spend,'));
    const artwork = shortcut.find(node => node.type === 'View' && node.props.testID === 'map-safe-to-spend-artwork');
    await act(() => artwork.props.onLayout({ nativeEvent: { layout: { width: 128, height: 128 / 1.5 } } }));
    const shortcutImage = shortcut.findByProps({testID:'map-safe-to-spend-artwork-image'});
    assert.equal(shortcut.findAllByProps({testID:'payplace-artwork-mark'}).length,0,'no badge obscures the original artwork');
    assert.equal(shortcutImage.props.resizeMode, 'contain');
    assert.ok(['porch', 'rainy-day'].some(scene => shortcutImage.props.source === harness.artworkId(`assets/characters/safe-to-spend-${scene}.jpg`)));
    assert.equal(shortcutImage.props.style.width, 128);
    assert.equal(shortcutImage.props.style.height, 128 / 1.5);
    await act(() => shortcut.props.onPress());
    const finances = renderer.root.find(node => node.type?.name === 'MyFinancesScreen');
    assert.ok(finances.findByProps({testID:'home-safe-to-spend'}));
    const financesArtwork = () => renderer.root.find(node => node.type?.name === 'FittedArtwork' && node.props.testID === 'home-safe-to-spend-artwork');
    assert.equal(financesArtwork().props.source, harness.artworkId('assets/characters/safe-to-spend-bill-day.jpg'));
    assert.equal(renderer.root.findAllByType('TouchableOpacity').filter(n=>n.props.accessibilityRole==='tab').length,4);
    assert.equal(finances.findAll(node => node.type?.name === 'SeasonalWelcome').length, 0);
    assert.equal(button('Welcome & beta feedback'), undefined);
    assert.equal(finances.findAll(node => node.type?.name === 'TesterFeedback').length, 0);
    const priorDemo=JSON.stringify(harness.finance());
    await act(()=>button('Open Bills & Banking').props.onPress());
    await act(()=>button('Banking & subscriptions').props.onPress());
    await act(()=>button('Open Banking Demo').props.onPress());
    await act(()=>button('Try Bobbie’s banking demo').props.onPress());
    assert.ok(button('Open Bobbie’s banking demo'),'Bills & Banking opens the demo without changing account setup');
    for(const [label,value] of [['Demo username','Bobbie'],['Demo password','litterbox']]) await act(()=>renderer.root.findAllByType('TextInput').find(node=>node.props.accessibilityLabel===label).props.onChangeText(value));
    await act(()=>button('Open Bobbie’s banking demo').props.onPress());
    assert.equal(JSON.stringify(harness.finance()),priorDemo,'starting the Home demo preserves the personal vault');
    await act(()=>button('Return to my personal plan').props.onPress());
    assert.equal(JSON.stringify(harness.finance()),priorDemo);
    await act(()=>button('Open neighborhood menu').props.onPress());
    await act(()=>button('Open My Finances').props.onPress());
    assert.equal(financesArtwork().props.source, harness.artworkId('assets/characters/safe-to-spend-breakfast.jpg'));
    const steps = renderer.root.findAllByType('TouchableOpacity').find(node => node.props.accessibilityLabel === 'Open One small step');
    await act(() => steps.props.onPress());
    assert.ok(button('Open task: Review Power'));
    await act(() => button('Complete task: Review Power').props.onPress());
    assert.ok(harness.finance().smallSteps.done.includes('bill-power'));
    assert.equal(harness.finance().bills[0].status, 'Upcoming', 'completing a review must not mark a bill paid');
    await act(() => button('Open task: Review Power').props.onPress());
    const destinations = models.get(path.join(root, 'src/neighborhood-destinations.mjs')).NEIGHBORHOOD_DESTINATIONS;
    const neighbors=models.get(path.join(root, 'src/neighborhood-destinations.mjs')).NEIGHBOR_DESTINATIONS;
    const openDestination = async (id, label) => {
      if (button('Open neighborhood menu')) await act(() => button('Open neighborhood menu').props.onPress());
      if (neighbors.some(place => place.id === id)) {
        if (!button('Close neighborhood menu')) await act(() => button('Open Home').props.onPress());
        if (button('Open neighborhood menu')) await act(() => button('Open neighborhood menu').props.onPress());
      }
      if (['Billiam', 'BankingDemo', 'Debt'].includes(id)) {
        await act(() => button('Open Bills & Banking').props.onPress());
        const group = id === 'BankingDemo' ? 'Banking & subscriptions' : 'Bill tools, debt & payments';
        const section = button(group);
        if (!section.props.accessibilityState.expanded) await act(() => section.props.onPress());
      }
      const target = {Bills:'Bills & Banking',Billiam:'Billiam’s bill tools',BankingDemo:'Banking Demo',Debt:'My debt plan'}[id] || label;
      await act(() => button(`Open ${target}`).props.onPress());
    };
    for (const { id, label } of destinations) {
      await openDestination(id,label);
      if (id === 'Home') await act(() => button('Open neighborhood menu').props.onPress());
      const selected = button(neighbors.some(place=>place.id===id)?'Open Home':['Bills','Billiam','BankingDemo','Debt'].includes(id)?'Open Bills & Banking':`Open ${label}`);
      assert.equal(selected.props.accessibilityState.selected, true);
      if (id === 'Budget') {
        const budgetCard = renderer.root.findByProps({testID:'budget-safe-to-spend'});
        const budgetArt = budgetCard.find(node => node.type?.name === 'FittedArtwork');
        assert.equal(budgetArt.props.testID, 'budget-safe-to-spend-artwork');
        assert.equal(budgetArt.props.source, harness.artworkId('assets/characters/safe-to-spend-budget-workshop.jpg'));
        assert.equal(budgetArt.props.resizeMode, 'contain');
      }
      if (id === 'Home') assert.equal(renderer.root.findAll(node => node.type?.name === 'BobbieSmartMirror').length, 0, 'Home no longer duplicates the mirror');
      if (id === 'Bobbie') assert.equal(renderer.root.findAll(node => node.type?.name === 'BobbieSmartMirror').length, 1, 'the working mirror lives inside Bobbie’s building');
      if (id === 'Tate') assert.ok(renderer.root.findAllByType('View').some(node => node.props.testID === 'neighbor-room-artwork'));
      await act(() => button(`How ${label} works`).props.onPress());
      assert.ok(renderer.root.findAllByType('Text').some(node => [].concat(node.props.children).join('') === `${label}: a place to start`), 'each building opens its own instructions');
      await act(() => button('Close tab instructions').props.onPress());
    }
    await openDestination('Spa','Em’s Pet Spa');
    assert.ok(button('Back to Neighborhood'),'character visits keep a clear return path');
    const spaScreen = renderer.root.find(node => node.type?.name === 'PetSpa');
    assert.equal(spaScreen.findAllByType('ScrollView').filter(view => view.props.horizontal).length, 0);
    await act(() => button('Pick up Westley and Tate').props.onPress());
    assert.ok(renderer.root.findAllByType('Text').some(node => node.props.children === 'A surprise for Daddy'));
    const giftArt = harness.artworkId('assets/characters/em-wild-turkeys-painting.jpg');
    assert.equal(renderer.root.find(node => node.type?.name === 'ContainedIllustration').props.source, giftArt);
    await act(() => button('Give Daddy the Wild Turkeys').props.onPress());
    assert.ok(renderer.root.findAllByType('Text').some(node => String(node.props.children).includes('Let’s hang it next to your paw-print garden')));
    await act(() => button('See it on Annie’s family wall').props.onPress());
    assert.ok(button('Enlarge Westley and Tate’s paw-print garden with Em'));
    await act(() => button('Enlarge Westley and Tate’s Wild Turkeys').props.onPress());
    const fullGift = renderer.root.findByType('Modal').findAllByType('Image').find(node => node.props.testID === 'wild-turkeys-full');
    assert.equal(fullGift.props.source, giftArt);
    assert.equal(fullGift.props.resizeMode, 'contain');
    await act(() => button('Close picture and return to the family wall').props.onPress());
    await openDestination('Spa','Em’s Pet Spa');
    await act(()=>button('Open current spa stay').props.onPress());
    for (let scene = 0; scene < 7; scene++) {
      if (scene === 4 || scene === 5) {
        const artwork = renderer.root.find(node => node.type?.name === 'ContainedIllustration');
        assert.equal(artwork.props.source, harness.artworkId(`assets/characters/${scene === 4 ? 'spa-turkey-pawprint-art-pink-sign.png' : 'spa-hollywood-pawprint-art.jpg'}`));
        assert.equal(artwork.props.aspectRatio, 1, 'new square paintings retain their full frame');
      }
      assertIllustrationFits(renderer.root.find(node => node.type?.name === 'ContainedIllustration'));
      await act(() => button('Next spa scene').props.onPress());
    }
    await act(()=>button('Back to the spa room').props.onPress());
    await act(()=>button('Open Em’s scrapbook').props.onPress());
    await act(()=>button('Open Spa-day memories').props.onPress());
    const beforeSpa = harness.finance();
    await act(() => button('Next spa scene').props.onPress());
    assert.ok(renderer.root.findAllByType('Text').some(node => node.props.children === 'Westley’s top-secret makeover'));
    await act(() => renderer.root.findAllByType('TouchableOpacity').find(node => node.findAllByType('Text').some(t => t.props.children === 'Keep Westley’s secret')).props.onPress());
    assert.ok(renderer.root.findAllByType('Text').some(node => String(node.props.children).includes('Daddy will never suspect')));
    await act(() => button('Previous spa scene').props.onPress());
    assert.equal(button('Hide neighborhood tabs'), undefined, 'the four primary tabs stay visible');
    assert.ok(button('Open Home'));
    assert.deepEqual(harness.finance(), beforeSpa, 'spa interactions never change money records');
    await openDestination('Annie','Annie’s House');
    await act(()=>button('Open the family wall').props.onPress());
    const portraitTargets=renderer.root.findAllByType('Pressable').filter(node=>node.props.testID?.startsWith('family-portrait-'));
    assert.equal(portraitTargets.length,6);
    for(const portrait of portraitTargets){
      assert.equal(portrait.findAllByType('Image').length,0,'portrait tap regions must never cover a face with button artwork');
      assert.equal(portrait.findAllByType('View').length,0,'portrait tap regions must stay free of decorative button rims');
      for(const pressed of [false,true])assert.equal(Object.assign({}, ...portrait.props.style({pressed}).flat(Infinity).filter(Boolean)).position,'absolute');
    }
    await act(() => renderer.root.findAllByType('Pressable').find(node => node.props.testID === 'family-portrait-westley').props.onPress());
    assert.ok(button('Back to Annie’s House'));
    await act(() => button('Back to Annie’s House').props.onPress());
    await act(() => button('Open Bills & Banking').props.onPress());
    await act(() => button('Banking & subscriptions').props.onPress());
    await act(() => button('Open Banking Demo').props.onPress());
    const hub = () => renderer.root.find(node => node.type?.name === 'PremiumResilienceHub');
    const press = async label => { assert.ok(button(label), label); await act(() => button(label).props.onPress()); };
    const toggle = async (label, value) => {
      const target = renderer.root.findAllByType('Switch').find(node => node.props.accessibilityLabel === label);
      assert.ok(target, label); await act(() => target.props.onValueChange(value));
    };
    const input = async (label, value) => {
      const target = renderer.root.findAllByType('TextInput').find(node => node.props.accessibilityLabel === label);
      assert.ok(target, label); await act(() => target.props.onChangeText(value));
    };
    const nav = async title => {
      if (button('Open neighborhood menu')) await press('Open neighborhood menu');
      const tool = {BankingDemo:'Banking Demo',Billiam:'Billiam’s bill tools',Debt:'My debt plan'}[title];
      if (tool) {
        await press('Open Bills & Banking');
        await press(title === 'BankingDemo' ? 'Banking & subscriptions' : 'Bill tools, debt & payments');
        await press(`Open ${tool}`);
      } else {
        await press(`Open ${title === 'Bills' ? 'Bills & Banking' : destinations.find(item=>item.id===title).label}`);
      }
    };
    assert.equal(hub().props.embedded, true);
    for (const title of ['Round Up & Save', 'Life Happens Fund', 'Bill Shock Mode', 'Help, I’m Falling Behind', 'Automatic Money Watch', 'Credit Center']) {
      await press(`Open ${title}`);
      assert.equal(button('Open Round Up & Save'), undefined, 'feature opens a separate screen');
      await press('Hide instructions');
      assert.ok(button('Show instructions'), 'users can make room for controls after reading the steps');
      await press('Show instructions');
      await press('Back to Banking Demo');
    }
    await press('Demo account settings');
    await press('Connect sample accounts');
    await press('Back to Banking Demo');
    await press('Open Round Up & Save');
    assert.equal(button('Simulate next purchase batch').props.disabled, true);
    await toggle('Enable sample round-ups', true);
    await input('Weekly round-up cap ($)', 'bad');
    await press('Save round-up cap');
    assert.equal(harness.finance().premiumResilience, undefined, 'invalid caps are not saved');
    await input('Weekly round-up cap ($)', '1.50');
    await press('Save round-up cap');
    await press('Round-up multiplier 2 times');
    await press('Simulate next purchase batch');
    assert.equal(harness.finance().premiumBeta.roundUpSaved, 1.5, 'the batch respects the saved cap');
    assert.equal(button('Simulate next purchase batch').props.disabled, true, 'a reached cap has an explicit stop');
    await toggle('Enable sample round-ups', false);
    assert.equal(button('Simulate next purchase batch').props.disabled, true);
    await press('Back to Banking Demo');
    await press('Open Life Happens Fund');
    await input('Life Happens target ($)', '120.00');
    await input('Contribution per payday ($)', '50.00');
    await press('Save fund preferences');
    await toggle('Enable sample payday savings', true);
    await press('Simulate next payday');
    assert.equal(harness.finance().premiumBeta.sampleFund, 120, 'sample savings stop at the goal');
    assert.equal(button('Simulate next payday').props.disabled, true, 'a reached savings goal disables another contribution');
    assert.equal(harness.finance().premiumResilience.lifeHappensBalance, 0, 'sample savings do not change the saved real cushion');
    await press('Back to Banking Demo');
    await press('Open Bill Shock Mode');
    await toggle('Use sample budget for this plan', true);
    await input('Unexpected expense ($)', '300.25');
    await press('Save Gentlest recovery plan');
    assert.deepEqual(harness.finance().premiumBeta.savedRecovery, { choice: 'gentlest', expense: 300.25 });
    await press('Back to Banking Demo');
    await press('Open Credit Center');
    await press('Refresh sample credit score');
    assert.equal(harness.finance().premiumBeta.creditRefreshes, 1);
    await press('Back to Banking Demo');
    await press('Open Automatic Money Watch');
    await press('Refresh sample watch feed');
    await press('Open Subscription Detective');
    assert.equal(renderer.root.find(node => node.type?.name === 'SubscriptionDetective').props.visible, false);
    assert.match(harness.alerts.at(-1)[0], /Pardon our dust/);
    assert.match(harness.alerts.at(-1)[1], /add your subscriptions as bills/);
    await act(() => harness.alerts.at(-1)[2].find(action => action.text === 'Open my bills').onPress());
    assert.ok(button('Add a bill'), 'regular users can manually enter subscription bills');
    await press('Banking & subscriptions');
    await press('Open Banking Demo');
    await press('Demo account settings');
    assert.equal(button('Plaid bank-linking availability'), undefined, 'sample banking does not offer a live connection');
    assert.equal(button('View live bank-linking availability'), undefined, 'the demo account page is sample-only');
    await press('Back to Bills and Banking');
    await press('Banking & subscriptions');
    await press('Plaid bank-linking availability');
    assert.match(harness.alerts.at(-1)[0], /Pardon our dust · Bank linking/);
    assert.equal(renderer.root.find(node => node.type?.name === 'BankConnections').props.visible, false);
    assert.ok(harness.alerts.at(-1)[2].find(action => action.text === 'Open Banking Demo'));
    assert.equal(renderer.root.findAll(node => node.type?.name === 'PremiumResilienceHub').length, 0);
    await nav('Home');
    assert.equal(renderer.root.findAllByType('TouchableOpacity').some(node=>node.props.accessibilityLabel?.startsWith('Credit Score:')),false,'Home no longer duplicates the credit dashboard');
    await nav('BankingDemo');await press('Open Credit Center');
    assert.ok(button('Refresh sample credit score'));
    await input('Current credit score','730');assert.equal(harness.finance().creditScore,730,'credit editing stays with its dashboard');
    await nav('BankingDemo');
    assert.ok(button('Open Round Up & Save'), 'the Banking Demo always opens the feature hub');
    await act(() => renderer.unmount());
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    await nav('BankingDemo');
    assert.equal(hub().props.betaState.sampleFund, 120);
    assert.equal(hub().props.betaState.roundUpEnabled, false);
    assert.equal(hub().props.premiumState.roundUpCap, 1.5);
    assert.equal(hub().props.betaState.creditRefreshes, 1, 'sample activity survives reopening');
    await press('Demo account settings');
    await press('Disconnect sample accounts');
    assert.equal(harness.finance().premiumBeta.fundEnabled, false);
    await press('Reset sample activity');
    assert.equal(harness.finance().premiumBeta.sampleFund, 100);
    assert.equal(harness.finance().premiumResilience.roundUpCap, 1.5, 'reset keeps saved preferences');
    await press('Back to Banking Demo');
    await press('Open Round Up & Save');
    assert.equal(button('Simulate next purchase batch').props.disabled, true);
    assert.ok(renderer.root.findAllByType('Text').some(node => typeof node.props.children === 'string' && node.props.children.includes('First connect sample accounts below')), 'disabled simulation explains its missing setup nearby');
    await press('Connect sample accounts');
    assert.ok(button('Simulate next purchase batch'), 'inline connection stays on the feature screen');
    assert.equal(button('Simulate next purchase batch').props.disabled, true, 'connection does not silently enable round-ups');
    await press('Turn on sample round-ups');
    assert.equal(button('Simulate next purchase batch').props.disabled, false);
    await press('Simulate next purchase batch');
    assert.equal(button('Simulate next purchase batch').props.disabled, true);
    await press('Start a new sample week');
    assert.equal(button('Simulate next purchase batch').props.disabled, false, 'resetting the week resolves the cap blocker');
    await press('Back to Banking Demo');
    await press('Open Help, I’m Falling Behind');
    await press('Review my bills');
    assert.equal(renderer.root.findAll(node => node.type?.name === 'PremiumResilienceHub').length, 0);
    assert.equal(harness.finance().balance, 300, 'all beta flows leave real cash unchanged');
    assert.equal(harness.finance().bills[0].amount, '120.00', 'planning does not pay or change saved bills');
  } finally { await act(() => renderer.unmount()); }
});

test('launch features open, payment corrections persist, sample stays separate and Quiet Mode masks totals', async () => {
  const payday=new Date();payday.setDate(payday.getDate()+8);
  const date=models.get(path.join(root,'src/launch-essentials.mjs')).localDate(payday);
  const harness=appHarness({balance:321.45,nextPaycheckDate:date,firstWinComplete:true,bills:[{id:'p',name:'Power',amount:'20.05',dueDate:date,status:'Upcoming'}],debts:[]});
  let renderer,pending;
  const button=label=>renderer.root.findAll(n=>['TouchableOpacity','Pressable'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
  const press=async label=>{assert.ok(button(label),label);await act(()=>button(label).props.onPress());};
  const input=async(label,text)=>{const n=renderer.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel===label);assert.ok(n,label);await act(()=>n.props.onChangeText(text));};
  try {
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    for (const [tab,group,title] of [
      ['Budget','Paydays & savings','Until next payday'],
      ['Bills & Banking','Bill tools, debt & payments','Undo & payment history'],
      ['My Finances','Payday details & getting started','Your first win with Annie'],
      ['Home','Annie’s porch & quiet tools','Quiet Mode'],
    ]) {
      if (button('Open neighborhood menu')) await press('Open neighborhood menu');
      await press(`Open ${tab}`);
      if (tab === 'Home') await press('Open neighborhood menu');
      await press(group);
      await press(`Open ${title}`);
      await press('Back to neighborhood');
    }
    if (button('Open neighborhood menu')) await press('Open neighborhood menu');
    await press('Open Bills & Banking');
    const paidButton=renderer.root.findAllByType('TouchableOpacity').find(n=>n.findAllByType('Text').some(t=>t.props.children==='Record payment'));
    await act(()=>paidButton.props.onPress());
    assert.equal(harness.finance().paymentHistory[0].kind,'recorded');
    assert.deepEqual(Array.from(harness.finance().quiltMilestones), ['firstBill','paidBill','plannedPayday']);
    await press('Bill tools, debt & payments');await press('Open Undo & payment history');
    await press('Correct amount for Power');await input('Corrected payment amount','15.05');await press('Save payment correction');
    assert.equal(harness.finance().bills[0].amount,'15.05');
    await press('Undo record change for Power');assert.equal(harness.finance().bills[0].amount,'20.05');assert.equal(harness.finance().balance,321.45);
    await press('Back to neighborhood');
    await press('Remove Power');
    const notice = renderer.root.findByProps({testID:'deleted-entry-notice'});
    assert.ok(notice.findAllByType('Text').some(n => n.props.children === 'Deleted bill: Power'));
    assert.equal(notice.findAllByType('Image').length, 0);
    await press('Restore deleted bill');
    assert.equal(harness.finance().bills[0].id, 'p');
    assert.equal(renderer.root.findAllByProps({testID:'deleted-entry-notice'}).length, 0);
    await press('Open My Finances');await press('Payday details & getting started');await press('Open Your first win with Annie');await press('Explore the sample neighborhood');
    assert.equal(harness.finance().balance,321.45);assert.equal(harness.finance().bills[0].id,'p');
    await press('Open neighborhood menu');
    await press('Open Budget');
    await act(()=>renderer.root.find(n=>n.type?.name==='BudgetScreen').props.resetDemoData());
    assert.equal(harness.finance().balance,321.45);assert.equal(harness.finance().bills[0].id,'p');
    await press('Return to my personal plan');await press('Open neighborhood menu');await press('Annie’s porch & quiet tools');await press('Open Quiet Mode');
    await press('Hide dollar amounts');await press('Reduce neighborhood animation');await press('Pause Annie’s weekly and absence check-ins');
    await input('Reminder time (24-hour HH:MM, local time)','02:45');await press('Save reminder time');
    assert.equal(harness.finance().quietMode.hour,2);assert.equal(harness.finance().quietMode.minute,45);
    await press('Back to neighborhood');
    if (button('Open neighborhood menu')) await press('Open neighborhood menu');
    await press('Open Em’s Pet Spa');
    assert.equal(renderer.root.find(node=>node.type?.name==='PetSpa').props.reduceAnimation,true,'spa obeys Quiet Mode animation preference');
    await press('Open My Finances');
    const nativeTexts=renderer.root.findAllByType('Text').map(n=>textContent(n.props.children)).join(' ');
    assert.doesNotMatch(nativeTexts,/\$321\.45|\$20\.05/);assert.match(nativeTexts,/\$•••/);
    await press('Payday details & getting started'); await press('Open Until next payday');
    const balanceInput=renderer.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel==='Current bank balance');assert.equal(balanceInput.props.secureTextEntry,true);
    await press('Back to neighborhood');
    await act(()=>renderer.unmount());
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    assert.equal(harness.finance().quietMode.hideAmounts,true);assert.equal(harness.finance().paymentHistory.length,3);
  }finally{if(renderer)await act(()=>renderer.unmount());}
});

test('the plan picker opens dedicated artwork-free details and Plus tools during the account trial', async () => {
  const harness = appHarness({ balance: 87, quietMode: { hideAmounts: true },
    savingsGoals: [{ id: 'trip', name: 'Weekend trip', savedCents: 2000, targetCents: 10000 }] }, undefined, {}, {
    width: 320, height: 568, fontScale: 1.6,
  });
  let renderer, pending;
  const nodes = (type, predicate) => renderer.root.findAllByType(type).filter(predicate);
  const button = label => renderer.root.findAll(n => ['Pressable', 'TouchableOpacity'].includes(n.type) && n.props.accessibilityLabel === label)[0];
  const press = async label => {
    assert.ok(button(label), label);
    await act(() => button(label).props.onPress());
  };
  const pressCalendarButton = async label => {
    const target = nodes('Pressable', node =>
      node.props.accessibilityRole === 'button' &&
      node.findAllByType('Text').some(text => textContent(text.props.children) === label))[0];
    assert.ok(target, label);
    await act(() => target.props.onPress());
  };
  const texts = () => nodes('Text', () => true).map(node => textContent(node.props.children)).join(' ');
  const calendar = () => renderer.root.find(node => node.type?.name === 'MonthlyPaymentCalendar');

  try {
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    await press('Open neighborhood menu');
    const directory = nodes('ScrollView', node => node.props.testID === 'neighborhood-destinations')[0];
    assert.equal(directory.props.horizontal, true);
    const cabaret = button('Open Bobbie’s Cabaret Show');
    const cabaretArt = cabaret.find(node => node.type?.name === 'FittedArtwork');
    assert.equal(cabaretArt.props.source, harness.artworkId('assets/characters/map-menu-cabaret.jpg'));
    assert.equal(cabaretArt.props.resizeMode, 'contain');
    const spa = button('Open Em’s Pet Spa');
    assert.ok(spa.props.style.flat(Infinity).some(style => style?.width >= 190));
    const tiles = renderer.root.findByProps({testID:'neighborhood-menu-grid'}).findAllByType('TouchableOpacity');
    assert.equal(tiles.length, 8);
    const label = tile => tile.findByType('Text');
    await act(() => label(cabaret).props.onLayout({nativeEvent:{layout:{height:83}}}));
    for (const tile of tiles) {
      assert.equal(Object.assign({}, ...tile.props.style).flexBasis, '100%', 'large type gets the full row');
      assert.equal(tile.find(n => n.type?.name === 'FittedArtwork').props.aspectRatio, 1.15);
      assert.equal(label(tile).props.numberOfLines, undefined);
      assert.ok(tile.findAllByType('View').some(n => Array.isArray(n.props.style) &&
        Object.assign({}, ...n.props.style).minHeight === 95), 'all captions reserve the tallest label height');
    }
    assert.equal(button('Close neighborhood menu').findAllByType('Image').length, 0);
    const artworkFiles = {
      'Open Home': 'home', 'Open My Finances': 'finances', 'Open Budget': 'budget',
      'How Home works': 'help', 'Open PayPlace subscription plans': 'plans', 'Open Security & backup': 'security',
    };
    for (const [label, file] of Object.entries(artworkFiles)) {
      const art = button(label).find(node => node.type?.name === 'FittedArtwork');
      assert.equal(art.props.source, harness.artworkId(`assets/characters/map-menu-${file}.jpg`));
      assert.equal(art.props.resizeMode, 'contain');
      const artFrame = art.findByType('View');
      await act(() => artFrame.props.onLayout({nativeEvent:{layout:{width:150,height:120}}}));
      assert.equal(art.findAllByProps({testID:'payplace-artwork-mark'}).length,0,'no badge obscures the original artwork');
    }
    const billsArt = button('Open Bills & Banking').find(node => node.type?.name === 'FittedArtwork');
    assert.equal(billsArt.props.source, harness.artworkId('assets/characters/billiam-canonical.png'));
    assert.equal(billsArt.props.resizeMode, 'contain');
    assert.ok(button('Open Chapo’s Kitchen').findAllByType('Text').every(node => node.props.numberOfLines === undefined));
    await press('Open Chapo’s Kitchen');
    assert.equal(button('Open Home').props.accessibilityState.selected, true);
    await press('Back to Neighborhood');
    assert.equal(button('Open Chapo’s Kitchen'), undefined, 'returning opens the map');
    await press('Open neighborhood menu');
    await press('Open PayPlace subscription plans');
    for (const [label, scene] of [
      ['Open Home', 'home'], ['Open My Finances', 'finances'], ['Open Budget', 'budget'], ['Open Bills & Banking', 'bills'],
    ]) {
      const tab = button(label);
      assert.equal(tab.props.accessibilityRole, 'tab');
      const art = tab.find(node => node.type?.name === 'FittedArtwork');
      assert.equal(art.props.source, harness.artworkId(`assets/characters/bottom-tab-${scene}.jpg`));
      assert.equal(art.props.resizeMode, 'contain');
      assert.ok(tab.findAllByType('Text').every(text => text.props.numberOfLines === undefined),
        'large text may wrap instead of truncating the destination');
    }
    assert.equal(button('Basic').props.accessibilityState.selected, true);
    for (const [tier, artwork] of [
      ['Basic', 'plan-basic-daddy.png'], ['Plus', 'plan-plus-tate.png'],
      ['Premium', 'plan-premium-queen-bobbie.png'],
    ]) {
      const image = button(tier).findByType('Image');
      assert.equal(image.props.source, harness.artworkId(`assets/characters/${artwork}`));
      assert.ok(image.props.style.some(style => style.width === '100%'));
    }
    assert.equal(button('Try free Banking Demo from Plans'), undefined);
    await press('Basic');
    assert.equal(button('Open Home'), undefined);
    assert.equal(renderer.root.findByProps({testID:'plan-detail-basic'}).findAllByType('Image').length, 0);
    assert.match(texts(), /Start wherever you are. No shame./);
    assert.ok(button('Try free Banking Demo from Plans'));
    assert.match(texts(), /Free/);
    await press('Open Monthly calendar from Plans');
    assert.equal(calendar().props.canPrint, false);
    await pressCalendarButton('Close monthly calendar');

    await press('Back to plans');
    await press('Plus');
    assert.ok(renderer.root.findByProps({testID:'plan-detail-plus'}));
    assert.equal(button('Plus'), undefined);
    assert.match(texts(), /30 days included with your account/);
    assert.match(texts(), /Small bites\. Big wins\./);
    const saved = JSON.stringify(harness.finance());
    await press('Open Micropayments tracker from Plans');
    assert.ok(renderer.root.find(n => n.type?.name === 'Micropayments' && n.props.visible));
    await press('Back to my plan');
    await press('Open Extra Paycheck Calendar from Plans');
    assert.ok(renderer.root.find(n => n.type?.name === 'ExtraPaycheckCalendar' && n.props.visible));
    await press('Close extra paycheck calendar');
    await press('Open Money outlook from Plans');
    const outlook = renderer.root.find(node => node.type?.name === 'MoneyOutlook');
    const outlookText = () => outlook.findAllByType('Text').map(node => textContent(node.props.children)).join(' ');
    assert.match(outlookText(), /Estimated money left at the end of/);
    assert.doesNotMatch(outlookText(), /\$87\.00/);
    assert.match(outlookText(), /\$•••/);
    const month = new Date().toLocaleDateString('en-US', { month: 'long' });
    await press(`Spending in ${month}`);
    assert.match(outlookText(), /No purchases recorded this month/);
    await press('Savings per paycheck');
    await press('8 paychecks');
    assert.equal(button('8 paychecks').props.accessibilityState.selected, true);
    assert.match(outlookText(), /Weekend trip/);
    assert.doesNotMatch(outlookText(), /\$10\.00/);
    assert.equal(JSON.stringify(harness.finance()), saved, 'looking ahead does not write any financial data');
    await press('Close money outlook');
    await press('Open Printable monthly calendar from Plans');
    assert.equal(calendar().props.canPrint, true);
    await pressCalendarButton('Close monthly calendar');
    await press('Open Snowball, Mixed and Avalanche from Plans');
    assert.ok(button('Snowball: Quick wins first'), 'the payoff shortcut opens the strategies immediately');
    assert.equal(button('Open Bills & Banking').props.accessibilityState.selected, true);

    await press('Open PayPlace subscription plans');
    assert.equal(button('Plus').props.accessibilityState.selected, true, 'the previous plan tab is remembered');
    await press('Premium');
    assert.ok(renderer.root.findByProps({testID:'plan-detail-premium'}));
    assert.match(texts(), /In development/);
    assert.match(texts(), /High maintenance, not high and mighty\./);
    assert.match(texts(), /Connected account insights/);
    assert.match(texts(), /Live bank sync and automatic subscription finding are planned/);
    assert.equal(button('Open Plaid bank sync from Plans'), undefined);
    assert.equal(button('Try free Banking Demo from Plans'), undefined);
    assert.equal(button('Try Subscription Detective with sample data from Plans'), undefined);
    const personal = JSON.stringify(harness.finance());
    await press('Back to plans');
    await press('Basic');
    await press('Try free Banking Demo from Plans');
    await press('Open Automatic Money Watch');
    await press('Open Subscription Detective');
    assert.equal(renderer.root.find(node => node.type?.name === 'SubscriptionDetective').props.visible, true);
    await press('Close Detective Clubhouse');
    assert.match(texts(), /SAMPLE NEIGHBORHOOD/);
    assert.equal(JSON.stringify(harness.finance()), personal);
    await press('Return to my personal plan');
    assert.ok(button('Open neighborhood menu'));
  } finally {
    if (renderer) await act(() => renderer.unmount());
  }
});

test('an unverified new neighbor can explore samples and safely return to account setup', async()=>{
 const harness=appHarness({balance:0,bills:[],debts:[]},{name:'',completed:false});let renderer,pending;
 const button=label=>renderer.root.findAll(n=>['TouchableOpacity','Pressable'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
 try{
   await act(async()=>{renderer=create(React.createElement(harness.App));});
   await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
   await act(async()=>{harness.completeAuthentication({success:true});await pending;});
   assert.ok(button('Explore sample neighborhood before setup'));
   await act(()=>button('Explore sample neighborhood before setup').props.onPress());
   await act(()=>button('Open neighborhood menu').props.onPress());
   await act(()=>button('Open My Finances').props.onPress());
   await act(()=>button('Payday details & getting started').props.onPress());assert.ok(button('Open Until next payday'));
   assert.equal(harness.finance().balance,0);assert.deepEqual(harness.finance().bills,[]);
   await act(()=>button('Return to my personal plan').props.onPress());
   assert.ok(button('Explore sample neighborhood before setup'));
   assert.equal(button('Open Until next payday'),undefined,'samples do not bypass personal account verification');
 }finally{if(renderer)await act(()=>renderer.unmount());}
});

test('Bobbie banking demo works without verification or network and leaves personal finances intact', async () => {
 const harness=appHarness({balance:87,bills:[],debts:[]},{name:'',completed:false});let renderer,pending;
 const button=label=>renderer.root.findAll(n=>['TouchableOpacity','Pressable'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
 const press=async label=>{assert.ok(button(label),label);await act(()=>button(label).props.onPress());};
 const input=async(label,value)=>{const field=renderer.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel===label);assert.ok(field,label);await act(()=>field.props.onChangeText(value));};
 const hub=()=>renderer.root.find(n=>n.type?.name==='PremiumResilienceHub');
 try {
  await act(async()=>{renderer=create(React.createElement(harness.App));});
  await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
  await act(async()=>{harness.completeAuthentication({success:true});await pending;});
  const personalBefore=JSON.stringify(harness.finance());
  await press('Try Bobbie’s banking demo before setup');
  await input('Demo username','Bobbie');await input('Demo password','wrong');
  await press('Open Bobbie’s banking demo');
  assert.ok(button('Back to Annie from banking demo'));
  assert.equal(renderer.root.findAll(n=>n.type?.name==='PremiumResilienceHub').length,0);
  await input('Demo username',' Bobbie ');await input('Demo password','litterbox');
  await press('Open Bobbie’s banking demo');
  assert.equal(hub().props.betaState.sampleConnected,true);
  assert.equal(hub().props.betaState.useSamplePlan,true);
  assert.equal(renderer.root.findAllByType('TextInput').some(n=>n.props.value==='litterbox'),false,'demo password is cleared');
  await press('Open Round Up & Save');
  await press('Turn on sample round-ups');await press('Simulate next purchase batch');
  assert.ok(hub().props.betaState.roundUpSaved>0);
  await press('Back to Banking Demo');await press('Open Life Happens Fund');
  await press('Turn on sample payday savings');await press('Simulate next payday');
  assert.ok(hub().props.betaState.sampleFund>100);
  await press('Back to Banking Demo');await press('Open Credit Center');await press('Refresh sample credit score');
  assert.equal(hub().props.betaState.creditRefreshes,1);
  await press('Back to Banking Demo');await press('Open Automatic Money Watch');await press('Refresh sample watch feed');
  assert.equal(hub().props.betaState.watchRefreshes,1);
  await press('Back to Banking Demo');await press('Demo account settings');await press('Disconnect sample accounts');
  assert.equal(hub().props.betaState.sampleConnected,false);
  assert.equal(hub().props.betaState.roundUpEnabled,false);
  await input('Demo username','bobbie');await input('Demo password','litterbox');await press('Open Bobbie’s banking demo');
  assert.equal(hub().props.betaState.sampleConnected,true);
  await press('Reset demo banking data');assert.equal(hub().props.betaState.creditRefreshes,0);
  assert.equal(JSON.stringify(harness.finance()),personalBefore,'all demo operations leave the stored personal plan unchanged');
  await press('Return to my personal plan');
  assert.ok(button('Try Bobbie’s banking demo before setup'));
  assert.equal(renderer.root.findAll(n=>n.type?.name==='PremiumResilienceHub').length,0,'demo login never verifies a real profile');
 } finally {if(renderer)await act(()=>renderer.unmount());}
});

test('privacy links open the public policy and confirmed device deletion does not resurrect the saved profile or finances', async () => {
  const harness = appHarness({ balance: 987, bills: [{ id: 'private-bill', name: 'Secret Bill', amount: '87', status: 'Upcoming' }], debts: [] }, { name: 'Private Neighbor', email: 'private@example.test', emailVerified: true, completed: true });
  let renderer, pending;
  await act(async () => { renderer = create(React.createElement(harness.App)); });
  const button = label => renderer.root.findAll(node => ['TouchableOpacity', 'Pressable'].includes(node.type)).find(node => node.props.accessibilityLabel === label);
  try {
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    await act(() => button('Open neighborhood menu').props.onPress());
    await act(() => button('Open Security & backup').props.onPress());
    await act(async () => button('Privacy Policy').props.onPress());
    assert.equal(harness.openedURLs.at(-1), 'https://payplace-dave.davelabranchejr.chatgpt.site/privacy');
    await act(() => button('Delete this device data only').props.onPress());
    const confirmation = harness.alerts.at(-1)[2].find(action => action.style === 'destructive');
    await act(() => { pending = confirmation.onPress(); });
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
    const saved = [...harness.records.values()].join(' ');
    assert.doesNotMatch(saved, /Secret Bill|Private Neighbor|private@example/);
    assert.ok(button('Open privacy and data deletion'), 'deletion returns to the welcome screen with privacy controls');
    await act(() => harness.setAppState('active'));
    assert.doesNotMatch([...harness.records.values()].join(' '), /Secret Bill|private@example/);
  } finally { await act(() => renderer.unmount()); }
});

test('compact money pages keep entries visible and open forms and neighborhood extras on demand', async () => {
  const weatherRequests = [];
  const harness = appHarness({ balance: 1900, firstWinComplete: true,
    bills: [{ id:'rent', name:'Rent', amount:'500', status:'Upcoming', due:'2026-10-23' }],
    debts: [{ id:'card', name:'Card', balance:600, apr:20, minimum:25 }], quietMode:{reduceAnimation:true} }, undefined, { weatherRequest: async url => {
      weatherRequests.push(url);
      return { ok: false };
    } });
  let renderer, pending;
  const button = label => renderer.root.findAll(node => ['TouchableOpacity', 'Pressable'].includes(node.type)).find(node => node.props.accessibilityLabel === label);
  const press = async label => { assert.ok(button(label), label); await act(() => button(label).props.onPress()); };
  const input = label => renderer.root.findAllByType('TextInput').find(node => node.props.accessibilityLabel === label);
  try {
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({success:true}); await pending; });
    assert.equal(renderer.root.findAll(node => node.type?.name === 'SeasonalWelcome').length, 0);
    await press('Open neighborhood menu');
    await press('Open My Finances');
    const helpArt = button('How My Finances works').find(node => node.type?.name === 'FittedArtwork');
    assert.equal(helpArt.props.source, harness.artworkId('assets/characters/feature-how-home-works-daddy.png'));
    assert.equal(helpArt.props.resizeMode, 'contain');
    for (const [title, file] of [
      ['Review my bills', 'finances-bills-westley.jpg'],
      ['One small step', 'finances-step-tate.jpg'],
      ['Payoff methods', 'finances-payoff-bobbie.jpg'],
      ['Budget', 'finances-budget-chapo.jpg'],
    ]) {
      const expected = harness.artworkId(`assets/characters/${file}`);
      const tile = renderer.root.find(node => node.type === 'View' && node.props.testID === 'home-shortcuts')
        .find(node => node.type === 'TouchableOpacity' && node.props.accessibilityLabel === `Open ${title}`);
      const frame = tile.find(node => node.type === 'View' && typeof node.props.onLayout === 'function');
      await act(() => frame.props.onLayout({ nativeEvent: { layout: { width: 164, height: 164 } } }));
      assert.equal(tile.findByType('Image').props.source, expected);
      assert.equal(tile.findByType('Image').props.style.width, 164);
      assert.equal(renderer.root.findAllByType('Image').filter(image => image.props.source === expected).length, 1);
    }
    await press('Open Home');
    for (const label of ['Bobbie’s Cabaret', 'Daddy’s House', 'Em’s Pet Spa']) {
      const destination = button(`Visit ${label} from the map`);
      assert.equal(destination.findAllByType('Image').length, 0, 'the landmark is painted into the panorama');
    }
    await press('Visit Bobbie’s Cabaret from the map');
    assert.ok(button('Watch the Show — Meowgarita & Money'));
    await press('Back to the neighborhood');
    await press('Open neighborhood menu');
    await press('Open My Finances');
    await press('Open Payoff methods');
    assert.ok(button('Snowball: Quick wins first'));
    assert.ok(button('Mixed: Best of both'));
    assert.ok(button('Avalanche: Save more on interest'));
    await press('Micropayments: small extra payments');
    const tracker = renderer.root.find(node => node.type?.name === 'Micropayments' && node.props.visible);
    assert.equal(tracker.findAllByType('Image').length, 0, 'the logging screen has no full-width decorative hero');
    await press('Back to my plan');
    await press('Back to My Finances');
    assert.equal(button('Open security and backup settings').findAllByType('Image').length, 0);
    await press('Open Bills & Banking');
    assert.ok(renderer.root.find(node => node.type?.name === 'BillRow' && node.props.bill.id === 'rent'));
    assert.equal(button('Open My debt plan'), undefined);
    assert.equal(button('Open Banking Demo'), undefined);
    for (const [label, file] of [
      ['Add a bill', 'bills-add-billiam.jpg'],
      ['Open Monthly payment calendar', 'bills-calendar-billiam.jpg'],
    ]) {
      const tile = button(label);
      const frame = tile.find(node => node.type === 'View' && typeof node.props.onLayout === 'function');
      await act(() => frame.props.onLayout({ nativeEvent: { layout: { width: 164, height: 164 } } }));
      const image = tile.findByType('Image');
      assert.equal(image.props.source, harness.artworkId(`assets/characters/${file}`));
      assert.equal(image.props.style.width, 164);
      assert.equal(image.props.style.height, 164);
    }
    await press('Open Monthly payment calendar');
    const calendar = renderer.root.find(node => node.type?.name === 'MonthlyPaymentCalendar');
    assert.equal(calendar.props.canPrint, true);
    const pressCalendar = label => act(() => calendar.findAllByType('Pressable')
      .find(node => node.findAllByType('Text').some(text => text.props.children === label)).props.onPress());
    await pressCalendar('Add grooming appointment');
    await act(() => input('Pet name').props.onChangeText('Westley'));
    await act(() => input('Date (YYYY-MM-DD)').props.onChangeText('2026-10-05'));
    await pressCalendar('Save appointment');
    assert.equal(harness.finance().groomingAppointments[0].pet, 'Westley');
    const appointmentCell = calendar.findAllByType('View').find(node => node.props.accessibilityLabel?.includes('Grooming appointment'));
    assert.ok(appointmentCell.findAllByType('Image').some(image => image.props.source === harness.artworkId('assets/characters/calendar-grooming-9.png')));
    await pressCalendar('Edit grooming appointment on 2026-10-05');
    await act(() => input('Time (HH:MM, optional)').props.onChangeText('10:30'));
    await pressCalendar('Save appointment');
    assert.equal(harness.finance().groomingAppointments[0].time, '10:30');
    await pressCalendar('Close monthly calendar');
    const micropaymentShortcut = () => button('Micropayments: small extra payments');
    const measureArt = async (tile, width = 280, resizeMode = 'contain') => {
      const frame = tile.find(node => node.type === 'View' && typeof node.props.onLayout === 'function');
      await act(() => frame.props.onLayout({ nativeEvent: { layout: { width, height: width / 1.5 } } }));
      const image = tile.findByType('Image');
      assert.equal(image.props.style.width, width);
      assert.equal(image.props.resizeMode, resizeMode);
      return image.props.source;
    };
    assert.equal(micropaymentShortcut(), undefined);
    await press('Bill tools, debt & payments');
    const billMicro = harness.artworkId('assets/characters/bills-micropayments-billiam.jpg');
    assert.equal(await measureArt(micropaymentShortcut()), billMicro);
    for (const [label, file] of [
      ['Open Billiam’s bill tools', 'billiam-canonical.png'],
      ['Open My debt plan', 'snapshot-debt-plan.png'],
      ['Open Undo & payment history', 'feature-payment-history.png'],
    ]) assert.equal(await measureArt(button(label), 164), harness.artworkId(`assets/characters/${file}`));
    await press('Banking & subscriptions');
    for (const [label, file] of [
      ['Open Banking Demo', 'banking-demo-tile.jpg'],
      ['Open Subscription Detective', 'subscription-detective-banking-tile.jpg'],
    ]) {
      const tile = button(label);
      assert.equal(tile.find(node => node.type?.name === 'FittedArtwork').props.aspectRatio, 3 / 2);
      assert.equal(await measureArt(tile, 320, 'contain'), harness.artworkId(`assets/characters/${file}`));
    }
    await press('Banking & subscriptions');
    assert.equal(input('Bill name'), undefined);
    await press('Add a bill');
    const methodNodes = renderer.root.findAll(node => node.type === 'TouchableOpacity' || node.type?.name === 'BilliamShortcut');
    const scanIndex = methodNodes.findIndex(node => node.type?.name === 'BilliamShortcut');
    const manualIndex = methodNodes.findIndex(node => node.type === 'TouchableOpacity' && node.props.onPress?.name === 'submitBill');
    const westleyIndex = methodNodes.findIndex(node => node.type === 'TouchableOpacity' && node.props.onPress?.name === 'importDemoBills');
    assert.ok(manualIndex < scanIndex && scanIndex < westleyIndex, 'Tate, Billiam, then Westley');
    assert.equal(await measureArt(button('Try sample bill review')),
      harness.artworkId('assets/characters/sample-bills-westley-mailman.png'));
    await act(() => input('Bill name').props.onChangeText('Internet draft'));
    await press('Close add a bill');
    assert.equal(input('Bill name'), undefined);
    await press('Add a bill');
    assert.equal(input('Bill name').props.value, 'Internet draft', 'closing the form keeps the draft');
    await act(() => renderer.root.findByType('Modal').props.onRequestClose());
    assert.equal(input('Bill name'), undefined, 'native dismiss closes the add sheet');
    await press('Open My debt plan');
    assert.equal(button('Back to Bills and Banking').findAllByType('Image').length, 0);
    assert.equal(input('Debt name'), undefined);
    assert.equal(renderer.root.findAll(node => node.type?.name === 'DebtBuddyScene').length, 0);
    await press('Add a debt');
    assert.ok(input('Debt name'));
    await press('Close add a debt');
    await press('Payoff strategy & guidance');
    const debtHelp = harness.artworkId('assets/characters/feature-how-debt-works.png');
    assert.equal(button('How Debt works').find(node => node.type?.name === 'FittedArtwork').props.source, debtHelp);
    const debtMicro = harness.artworkId('assets/characters/feature-micropayments-westley.png');
    assert.equal(await measureArt(micropaymentShortcut()), debtMicro);
    assert.notEqual(debtMicro,billMicro);
    assert.equal(renderer.root.find(node => node.type?.name === 'DebtBuddyScene').findAllByType('Image').length, 0);

    const artworkByMethod = {
      snowball: '857054EA-5272-487D-BDD7-1F4ABE1F9DCA.png',
      mixed: 'debt-mixed-snowplow.png',
      avalanche: 'IMG_3610.png',
    };
    const strategy = method => renderer.root.findAllByType('TouchableOpacity')
      .find(node => node.props.testID === `payoff-method-${method}`);
    for (const [method, artwork] of Object.entries(artworkByMethod)) {
      assert.equal(await measureArt(strategy(method)), harness.artworkId(`assets/characters/${artwork}`));
      await act(() => strategy(method).props.onPress());
      assert.equal(strategy(method).props.accessibilityState.selected, true);
      assert.equal(harness.finance().payoffMode, method);
    }
    await press('Payoff strategy & guidance');
    await press('Open Budget');
    const budgetCategories = button('Open purchases and remembered categories')
      .find(node => node.type?.name === 'FittedArtwork');
    assert.equal(budgetCategories.props.source, harness.artworkId('assets/characters/budget-entry-purchases.jpg'));
    assert.equal(budgetCategories.props.resizeMode, 'contain');
    const editArtwork = button('Edit money info').find(node => node.type?.name === 'FittedArtwork');
    assert.equal(editArtwork.props.source, harness.artworkId('assets/characters/budget-entry-edit.jpg'));
    assert.equal(input('Current bank balance'), undefined);
    await press('Edit money info');
    assert.ok(input('Current bank balance'));
    await press('Edit money info');
    assert.equal(input('Current bank balance'), undefined);
    assert.equal(button('Open Savings Goals'), undefined);
    await press('Paydays & savings');
    await press('Open Money outlook');
    await press('Close money outlook');
    await press('Open Extra Paycheck Calendar');
    await press('Close extra paycheck calendar');
    assert.ok(button('Open Savings Goals'));
    await press('Open Home');
    await press('Open neighborhood menu');
    const directory = renderer.root.findAllByType('ScrollView').find(node => node.props.testID === 'neighborhood-destinations');
    assert.equal(directory.props.horizontal,true);
    const tiles = directory.findAllByType('TouchableOpacity');
    assert.deepEqual(tiles.map(tile => tile.props.accessibilityLabel), [
      'Open Wyatt & Tomas’s Lighthouse',
      'Open Em’s Pet Spa', 'Open Calm Garden', 'Open Annie’s House', 'Open Bobbie’s Boutique',
      'Open Westley’s Den', 'Open Tate’s Hangout', 'Open Chapo’s Kitchen', 'Open Daddy’s House',
    ]);
    const art = tiles.map(tile => tile.find(node => ['CharacterArtwork', 'FittedArtwork'].includes(node.type?.name)).props.source);
    assert.equal(new Set(art.map(source => JSON.stringify(source))).size, tiles.length);
    assert.equal(button('Visit the mascots'), undefined);
    assert.equal(button('Join the Neighborhood on Facebook'), undefined);
    await press('Close neighborhood menu');
    await press('Visit Em’s Pet Spa from the map');
    assert.ok(button('Open grooming appointments'));
    await press('Back to Neighborhood');
    await press('Visit Chapo’s Kitchen from the map');
    assert.ok(renderer.root.find(node => node.type?.name === 'NeighborRoom'));
    await press('Back to Neighborhood');
    await press('Tap the mailbox to visit Billiam');
    assert.equal(button('Open Home').props.accessibilityState.selected,true);
    await press('Back to Neighborhood');
    await press('Open neighborhood menu');
    await press('Open Home');
    await press('Tap the mailbox to visit Billiam');
    assert.ok(renderer.root.find(node => node.type?.name === 'BilliamHome'));
    assert.equal(button('Open Home').props.accessibilityState.selected, true);
    await press('Back to Neighborhood');
    await press('Visit Calm Garden from the map');
    const calm = renderer.root.find(node => node.type?.name === 'CalmScreen');
    await press('Open Annie stories');
    await press('Show me another story');
    const quoteFrame = calm.findByProps({testID:'calm-garden-quote-frame'});
    const caption = calm.findByProps({testID:'calm-garden-quote-caption'});
    assert.match(textContent(caption.findAllByType('Text').map(node => node.props.children)), /Rest is not falling behind/);
    assert.equal(quoteFrame.props.onLayout, undefined, 'the scene no longer reserves space for an overlapping caption');
    assert.ok(caption.props.style.every(style => !style?.marginTop || style.marginTop >= 0), 'the caption stays below the complete illustration at any text size');
    await press('Back to Neighborhood');
    await press('Open neighborhood menu');

    await press('Around town');
    assert.ok(renderer.root.findAllByType('Pressable').some(node => node.props.accessibilityLabel?.startsWith('Billiam, Mail carrier.')));
    await press('Around town');
    await press('Neighborhood weather');
    assert.deepEqual(weatherRequests, [], 'weather stays local until a ZIP is explicitly enabled');
    const weatherInput = input('U.S. ZIP code for neighborhood weather');
    await act(() => weatherInput.props.onChangeText('02108'));
    const weatherButton = title => renderer.root.findAllByType('Pressable')
      .find(node => node.findAllByType('Text').some(text => text.props.children === title));
    await act(async () => weatherButton('Use ZIP for weather').props.onPress());
    assert.deepEqual(weatherRequests, ['https://api.zippopotam.us/us/02108']);
    assert.equal(harness.finance().neighborhoodWeatherZip, '02108');
    assert.ok(renderer.root.findAllByType('Text').some(node => textContent(node.props.children).includes('Local weather unavailable')));
    await act(() => weatherButton('Use seasonal weather').props.onPress());
    assert.equal(harness.finance().neighborhoodWeatherZip, '');
    await press('Neighborhood weather');
    const neighborhoodTab = button('Open Home');
    const neighborhoodTabArt = neighborhoodTab.find(node => node.type?.name === 'FittedArtwork').props.source;
    assert.equal(neighborhoodTabArt, harness.artworkId('assets/characters/map-menu-home.jpg'));
    assert.notEqual(neighborhoodTabArt, harness.artworkId('assets/characters/neighborhood-panorama-day.png'));
    assert.equal(renderer.root.findAll(node => node.type?.name === 'NeighborhoodWelcome').length, 0);
    assert.equal(renderer.root.findAll(node => node.type?.name === 'NeighborCare').length, 0);
    await press('Annie’s porch & quiet tools');
    await press('Annie’s porch & today’s poster');
    assert.ok(renderer.root.find(node => node.type?.name === 'NeighborhoodWelcome'));
    await press('Annie’s porch & today’s poster');
    await press('A little care from Annie');
    assert.ok(renderer.root.find(node => node.type?.name === 'NeighborCare'));
    assert.equal(renderer.root.findByProps({testID:'neighborhood-menu-grid'}).findAllByType('TouchableOpacity').length, 8);
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('Billiam contains the full artwork, reviews before saving and prevents duplicate saves', async () => {
  const harness = appHarness({}, undefined, {scanPhoto:async () => 'City Water\nAmount Due: $25.00\nDue date: 2026-11-20'});
  let renderer;
  const saved = [];
  const button = label => renderer.root.findAll(node => ['TouchableOpacity', 'Pressable'].includes(node.type)).find(node => node.props.accessibilityLabel === label);
  const press = async label => { assert.ok(button(label),label); await act(() => button(label).props.onPress()); };
  try {
    await act(async () => {renderer = create(React.createElement(harness.Scanner, {bills:[], onAdd:bill => {saved.push(bill); return true;}}));});
    const frame = renderer.root.findAllByType('View').find(node => node.props.testID === 'billiam-scanner-artwork');
    for (const width of [248,318,358]) {
      const height = width / 1.5;
      await act(() => frame.props.onLayout({nativeEvent:{layout:{width,height}}}));
      const image = renderer.root.findByProps({testID:'billiam-scanner-artwork-image'});
      assert.equal(image.props.resizeMode,'contain');
      assert.equal(image.props.style.width,width); assert.equal(image.props.style.height,height);
    }
    await press('Billiam’s bill scanning');
    await press('Choose a bill photo');
    assert.equal(saved.length,0,'OCR must not automatically add a bill');
    const amount = renderer.root.findAllByType('TextInput').find(node => node.props.accessibilityLabel === 'Scanned amount');
    await act(() => amount.props.onChangeText('30.50'));
    const save = button('Add reviewed bill');
    await act(() => {save.props.onPress(); save.props.onPress();});
    assert.equal(saved.length,1); assert.equal(saved[0].amount,'30.50');
    await press('Choose a bill photo');
    await press('Cancel bill scan');
    assert.equal(saved.length,1);
  } finally {await act(() => renderer.unmount());}
});

test('Billiam duplicate review requires an explicit separate-bill confirmation', async () => {
  const harness = appHarness({}, undefined, {scanPhoto:async () => 'City Water\nAmount Due: $25.00\nDue date: 2026-11-20'});
  let renderer, saves=0;
  const button = label => renderer.root.findAll(node => ['TouchableOpacity', 'Pressable'].includes(node.type)).find(node => node.props.accessibilityLabel === label);
  const press = async label => {await act(() => button(label).props.onPress());};
  try {
    await act(async () => {renderer=create(React.createElement(harness.Scanner,{bills:[{name:'City Water',amount:25,due:'2026-11-20'}],onAdd:() => {saves++;return true;}}));});
    await press('Billiam’s bill scanning'); await press('Take a bill photo');
    assert.equal(button('Add reviewed bill').props.disabled,true);
    await press('Add reviewed bill'); assert.equal(saves,0);
    await press('This is a separate bill');
    assert.equal(button('Add reviewed bill').props.disabled,false);
    await press('Add reviewed bill'); assert.equal(saves,1);
  } finally {await act(() => renderer.unmount());}
});

test('canceling or leaving a pending Billiam scan never saves the result', async () => {
  let finish;
  const harness = appHarness({},undefined,{scanPhoto:() => new Promise(resolve => {finish=resolve;})});
  let renderer, pending, saves=0;
  const button = label => renderer.root.findAll(node => ['TouchableOpacity', 'Pressable'].includes(node.type)).find(node => node.props.accessibilityLabel === label);
  try {
    await act(async () => {renderer=create(React.createElement(harness.Scanner,{onAdd:() => {saves++;}}));});
    await act(() => button('Billiam’s bill scanning').props.onPress());
    await act(() => {pending=button('Choose a bill photo').props.onPress();});
    await act(() => button('Cancel bill scan').props.onPress());
    await act(async () => {finish('City Water\nAmount Due: $25.00\nDue date: 2026-11-20');await pending;});
    assert.equal(renderer.root.findAllByType('TextInput').length,0); assert.equal(saves,0);
  } finally {await act(() => renderer.unmount());}
});

test('Billiam mailbox opens seven room stations and their original bounded artwork',async()=>{
  const harness=appHarness();let renderer;
  try{
    await act(async()=>{renderer=create(React.createElement(harness.Billiam,{finance:{bills:[]},onAdd:()=>true,onUpdate:()=>true,onTemplates:()=>{},onHousehold:()=>{}}));});
    const tasks=renderer.root.findAllByType('Pressable').filter(n=>n.props.accessibilityLabel?.startsWith('Billiam: ') && n.findAllByType('Text').length > 0);
    const ids=['scan','import','batch','compare','recurring','breakdown','household'];
    assert.equal(tasks.length,ids.length);
    assert.deepEqual(tasks.map(task => task.findByType('Text').props.children),
      ['Scan a bill','Import files','Batch scan','Compare bills','Recurring bills','Bill breakdown','Household plan']);
    for(const [index,id] of ids.entries()){
      await act(()=>tasks[index].props.onPress());
      const artworkId = id === 'scan' ? 'billiam-scanner-artwork' : `billiam-${id}-artwork`;
      const wideArtwork = id === 'scan' || id === 'household';
      const { width, height } = wideArtwork ? {width:330,height:220} : {width:88,height:88};
      const frame=renderer.root.findAllByType('View').find(n=>n.props.testID===artworkId);
      if (id === 'household') {
        const frameStyle = Object.assign({}, ...frame.props.style.flat(Infinity).filter(Boolean));
        assert.equal(frameStyle.width, '100%');
        assert.equal(frameStyle.aspectRatio, 3 / 2);
      }
      await act(()=>frame.props.onLayout({nativeEvent:{layout:{width,height}}}));
      const img=renderer.root.findByProps({testID:`${artworkId}-image`});
      assert.equal(img.props.resizeMode,'contain');
      assert.equal(img.props.style.width,width);
      assert.equal(img.props.style.height,height);
      const sheet=renderer.root.find(n=>n.type?.name==='EntrySheet'&&n.props.visible);
      if (id === 'scan') assert.equal(sheet.findAllByType('Image').filter(node => node.props.source === img.props.source).length,1);
      if (id === 'household') assert.equal(sheet.findByProps({testID:'payplace-artwork-mark'}).props.source,
        harness.artworkId('assets/branding/payplace-artwork-mark.png'));
      await act(()=>sheet.props.onClose());
    }
  }finally{await act(()=>renderer.unmount());}
});

test('Billiam imports a stack with editable per-bill review, skip and no automatic saves',async()=>{
  const harness=appHarness({},undefined,{importBatch:async()=>[
    {label:'Bill 1',draft:{name:'Water',amount:'12.34',due:'2026-12-20',breakdown:{lateFees:'0.00'}}},
    {label:'Bill 2',error:'Unreadable photo'},
    {label:'Bill 3',draft:{name:'Internet',amount:'50.00',due:'2026-12-21',breakdown:{}}}
  ]});let renderer,saved=[];
  const button=label=>renderer.root.findAll(n=>['TouchableOpacity','Pressable'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
  const press=async label=>{assert.ok(button(label),label);await act(()=>button(label).props.onPress());};
  try{
    await act(async()=>{renderer=create(React.createElement(harness.Billiam,{finance:{bills:[]},onAdd:b=>{saved.push(b);return true;},onUpdate:()=>true,onTemplates:()=>{},onHousehold:()=>{}}));});
    await press('Billiam: Review a stack of bills');await press('Choose bill photo stack');
    assert.equal(saved.length,0);
    const amount=renderer.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel==='Scanned amount');
    await act(()=>amount.props.onChangeText('15.00'));
    const save=button('Add reviewed bill');await act(()=>{save.props.onPress();save.props.onPress();});
    assert.equal(saved.length,1);assert.equal(saved[0].amount,'15.00');
    await press('Skip unreadable bill');await press('Skip this bill');assert.equal(saved.length,1);
    assert.ok(button('Choose bill photo stack'));
  }finally{await act(()=>renderer.unmount());}
});

test('Billiam household defaults to private, saves assignments, and previews selected bills only',async()=>{
  const harness=appHarness();let renderer,value,finance={bills:[{id:'water',name:'Water',amount:'50.01',due:'2026-12-20'},{id:'secret',name:'Secret Bill',amount:'40.00',due:'2026-12-22'}]};
  const render=()=>React.createElement(harness.Household,{bills:finance.bills,value,onChange:next=>{value=next;renderer.update(render());}});
  const button=label=>renderer.root.findAll(n=>['TouchableOpacity','Pressable'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
  const input=label=>renderer.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel===label);
  const press=async label=>{assert.ok(button(label),label);await act(()=>button(label).props.onPress());};
  try{
    await act(async()=>{renderer=create(render());});
    assert.equal(button('Share Water with household').props.accessibilityState.checked,false);
    assert.equal(button('Create encrypted household share file').props.disabled,true);
    await press('Save household name');
    await act(()=>input('New household member').props.onChangeText('Roommate'));await press('Add household member');
    await press('Split Water equally');assert.equal(value.assignments.water.split.reduce((sum,p)=>sum+p.cents,0),5001);
    await press('Share Water with household');await press('Preview selected household bills');
    assert.equal(button('Create encrypted household share file').props.disabled,false);
    assert.equal(value.assignments.secret,undefined);
    await press('Share Water with household');
    assert.equal(button('Create encrypted household share file').props.disabled,true,'changing selection invalidates the preview');
  }finally{await act(()=>renderer.unmount());}
});

test('At a Glance opens from Budget, shows details without disclosure taps and leaves saved money unchanged', async () => {
  const harness = appHarness({balance:600, buffer:70, nextPaycheck:1800, nextPaycheckDate:'2026-12-02',
    bills:[{id:'internet',name:'Internet',amount:'62.38',dueDate:'2026-11-23'},{id:'phone',name:'Phone',amount:'80.00',dueDate:'2026-11-27'}],
    debts:[{id:'card',name:'Credit card',balance:1240,minimum:30}],
    savingsGoals:[{id:'fund',name:'Emergency fund',savedCents:15000,targetCents:50000}]});
  let renderer, pending;
  const button = label => renderer.root.findAll(n=>['TouchableOpacity','Pressable'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
  const press = async label => {assert.ok(button(label),label);await act(async()=>button(label).props.onPress());};
  try {
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    await press('Open neighborhood menu');
    await press('Open Budget');
    const checkArtwork = async scope => {
      const frame = scope.findAllByType('View').find(node => node.props.testID === 'glance-workshop-artwork');
      assert.ok(frame);
      assert.equal(Object.assign({}, ...frame.props.style).width, '100%');
      await act(() => frame.props.onLayout({ nativeEvent: { layout: { width: 330, height: 220 } } }));
      const art = frame.findByType('Image');
      assert.equal(art.props.resizeMode, 'contain');
      assert.equal(art.props.style.width, 330);
      assert.equal(art.props.style.height, 220);
    };
    await checkArtwork(button('Open At a Glance, your complete money overview'));
    await press('Open At a Glance, your complete money overview');
    const original = JSON.stringify(harness.finance());
    const overview=renderer.root.findByProps({testID:'at-a-glance-screen'});
    await checkArtwork(overview);
    const copy=overview.findAllByType('Text').map(node=>textContent(node.props.children)).join(' ');
    for(const expected of ['Safe to Spend','$357.62','Internet','Nov 23','Phone','Nov 27','Credit card','Payment $30.00','Emergency fund','$150.00 / $500.00','30% saved','Purchase records do not reduce your balance.'])
      assert.ok(copy.includes(expected),expected);
    assert.equal(overview.findAllByType('TextInput').length,0);
    const tabs=renderer.root.findAllByType('TouchableOpacity').filter(n=>n.props.accessibilityRole==='tab');
    assert.equal(tabs.length,4);
    assert.equal(button('Open Budget').props.accessibilityState.selected,true);
    assert.equal(JSON.stringify(harness.finance()),original);
    await press('Back to Budget');
    assert.ok(button('Open At a Glance, your complete money overview'));
    await press('Open At a Glance, your complete money overview');
    await press('Open My Finances');
    assert.equal(renderer.root.findAllByProps({testID:'at-a-glance-screen'}).length,0);
  } finally {if(renderer)await act(()=>renderer.unmount());}
});

test('At a Glance privacy mode masks net refunds as well as positive balances', async () => {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;
  const model = models.get(path.join(root,'src/merchant-categories.mjs'));
  const categorization = model.mergeCategoryPurchases(undefined,[],[{id:'refund',accountId:'manual-main',merchant:'Refund',amountCents:-1234,date,category:'Shopping'}]);
  const harness=appHarness({balance:123.45,bills:[],debts:[],buffer:0,quietMode:{hideAmounts:true},categorization});
  let renderer,pending;
  const button=label=>renderer.root.findAll(n=>['TouchableOpacity','Pressable'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
  const press=async label=>{assert.ok(button(label),label);await act(async()=>button(label).props.onPress());};
  try {
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    await press('Open neighborhood menu');await press('Open Budget');
    await press('Open At a Glance, your complete money overview');
    const overview=renderer.root.findByProps({testID:'at-a-glance-screen'});
    const copy=overview.findAllByType('Text').map(n=>textContent(n.props.children)).join(' ');
    assert.ok(copy.includes('$•••'));
    assert.ok(!copy.includes('123.45'));
    assert.ok(!copy.includes('12.34'),'refund amounts are private too');
    assert.ok(copy.includes('Shopping'));
  }finally{if(renderer)await act(()=>renderer.unmount());}
});

test('Daddy’s TV opens PayPlacePerView, preserves favorites after relaunch, and contains video artwork', async () => {
  const harness = appHarness({ balance: 127, bills: [], debts: [] });
  let renderer, pending;
  const button = label => renderer.root.findAll(n => ['TouchableOpacity', 'Pressable'].includes(n.type)).find(n => n.props.accessibilityLabel === label);
  const press = async label => { assert.ok(button(label), label); await act(async () => button(label).props.onPress()); };
  async function unlock() {
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({ success: true }); await pending; });
  }
  try {
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await unlock();
    await press('Visit Daddy’s House from the map');
    await press('Open PayPlacePerView on Daddy’s TV');
    assert.ok(renderer.root.findByProps({testID:'payplace-per-view'}));
    await press('Share Daddy · Episode 1 on social media');
    assert.equal(button('I posted a PayPlacePerView video; add my TV quilt square'), undefined, 'opening instructions does not unlock the reward');
    await press('Open sharing options for Daddy · Episode 1');
    assert.equal(harness.videoShares.length, 1);
    assert.equal(harness.finance().quiltMilestones?.includes('sharedPerView') || false, false, 'returning from a share sheet is not proof of a post');
    await press('Close sharing instructions');
    assert.equal(harness.finance().quiltMilestones?.includes('sharedPerView') || false, false, 'cancelling does not award a square');
    await press('Share Daddy · Episode 1 on social media');
    await press('Open sharing options for Daddy · Episode 1');
    await press('I posted a PayPlacePerView video; add my TV quilt square');
    assert.ok(harness.finance().quiltMilestones.includes('sharedPerView'));
    await press('Save Daddy · Episode 1 to My Favorites');
    assert.deepEqual(harness.finance().payPlacePerView.favorites, ['daddy-episode-1']);
    assert.equal(harness.finance().balance, 127);
    await press('Show My Favorites in PayPlacePerView');
    await press('Play Daddy · Episode 1 from My Favorites');
    const player = renderer.root.findByType('VideoView');
    assert.equal(player.props.contentFit, 'contain');
    assert.equal(player.props.nativeControls, true);
    const playing = harness.videoPlayers.at(-1);
    assert.equal(playing.plays, 0, 'loading a source must not race an unready player');
    await act(() => playing.emit('statusChange', {status:'readyToPlay'}));
    assert.equal(playing.plays, 1);
    assert.equal(harness.finance().payPlacePerView.views?.['daddy-episode-1'], undefined, 'opening and loading do not count as watching');
    await act(() => playing.emit('timeUpdate', {currentTime:12}));
    await act(() => playing.emit('statusChange', {status:'readyToPlay'}));
    await act(() => playing.emit('timeUpdate', {currentTime:12}));
    assert.equal(harness.finance().payPlacePerView.views['daddy-episode-1'], 1, 'buffering and repeated time events count once per session');
    assert.equal(harness.finance().payPlacePerView.progress['daddy-episode-1'].seconds, 12);
    await act(() => harness.setAppState('background'));
    assert.ok(playing.pauses > 0, 'backgrounding pauses the video');
    await act(() => harness.setAppState('active'));
    await press('Close video and return to PayPlacePerView');
    await press('Show All in PayPlacePerView');
    assert.ok(button('Play Daddy · Episode 1 from Continue Watching'));
    await press('Play Daddy · Episode 1 from Continue Watching');
    const resumed = harness.videoPlayers.at(-1);
    await act(() => resumed.emit('statusChange', {status:'readyToPlay'}));
    assert.equal(resumed.currentTime, 12, 'resume seeks to the saved position after readiness');
    await act(() => resumed.emit('playToEnd'));
    await press('Close video and return to PayPlacePerView');
    assert.equal(button('Play Daddy · Episode 1 from Continue Watching'), undefined, 'finished videos leave Continue Watching');
    await press('Close PayPlacePerView and return to Daddy’s house');
    assert.ok(button('Open PayPlacePerView on Daddy’s TV'));
    await act(() => renderer.unmount());
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await unlock();
    await press('Visit Daddy’s House from the map');
    await press('Open PayPlacePerView on Daddy’s TV');
    await press('Show My Favorites in PayPlacePerView');
    assert.ok(button('Play Daddy · Episode 1 from My Favorites'));
    await press('Remove Daddy · Episode 1 from My Favorites');
    assert.deepEqual(harness.finance().payPlacePerView.favorites, []);
    await press('Show TV Shows in PayPlacePerView');
    await press('Play Westley’s Modern Life · Episode 1 from TV Shows');
    const westleyPlayer = renderer.root.findByType('VideoView');
    assert.equal(westleyPlayer.props.contentFit, 'contain');
    assert.ok(westleyPlayer.props.accessibilityLabel.includes('Westley’s Modern Life'));
    await press('Close video and return to PayPlacePerView');
    await press('Save Westley’s Modern Life · Episode 1 to My Favorites');
    assert.deepEqual(harness.finance().payPlacePerView.favorites, ['westleys-modern-life-episode-1']);
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('Smart Mirror records an already reflected purchase once without another balance deduction', async () => {
 const harness=appHarness(); const {recordTreat}=models.get(path.join(root,'src/smart-mirror.mjs'));
 let finance={balance:0,bills:[],debts:[],bobbieFunMoney:{limit:100,entries:[]}},calls=0,renderer;
 const render=()=>React.createElement(harness.Mirror,{open:true,finance,onBudget:()=>{},onAction:action=>{
   calls++;finance=recordTreat(finance,action);return true;
 }});
 try {
   await act(()=>{renderer=create(render());});
   const field=renderer.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel==='Full cost, including tax and fees');
   await act(()=>field.props.onChangeText('25.25'));
   await act(()=>renderer.root.findByType('Switch').props.onValueChange(true));
   const button=renderer.root.findAllByType('TouchableOpacity').find(n=>textContent(n.props.children)==='Record this past purchase');
   assert.equal(button.props.disabled,false);
   const press=button.props.onPress;
   await act(()=>{press();press();renderer.update(render());});
   assert.equal(calls,1);assert.equal(finance.balance,0);
   assert.equal(finance.bobbieFunMoney.entries.length,1);
   assert.equal(finance.bobbieFunMoney.entries[0].amount,25.25);
 } finally {if(renderer)await act(()=>renderer.unmount());}
});

test('lighthouse opens from the map, preserves the plan, saves its opt-in and returns home', async () => {
  const harness = appHarness({balance:87,bills:[],debts:[]});
  let renderer,pending;
  const button=label=>renderer.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type)).find(n=>n.props.accessibilityLabel===label || textContent(n.props.children)===label);
  const press=async label=>{assert.ok(button(label),label);await act(async()=>button(label).props.onPress());};
  try {
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    await press('Visit Wyatt and Tomas’s Lighthouse');
    assert.ok(renderer.root.findByProps({testID:'lighthouse-screen'}));
    assert.ok(button('Set my payday in Budget'));
    const art=renderer.root.findAll(n=>n.type?.name==='FittedArtwork');
    assert.ok(art.some(n=>n.props.source===harness.artworkId('assets/characters/lighthouse-wyatt.png')));
    assert.ok(art.some(n=>n.props.source===harness.artworkId('assets/characters/lighthouse-tomas.png')));
    await press('Bill Shock notifications');
    assert.equal(harness.finance().billShock.enabled,true);
    assert.equal(harness.finance().balance,87);
    await press('Bill Shock notifications');
    assert.equal(harness.finance().billShock.enabled,false);
    await press('Back to the neighborhood');
    assert.ok(button('Visit Wyatt and Tomas’s Lighthouse'));
    assert.ok(button('Visit Em’s Pet Spa from the map'));
  } finally {if(renderer)await act(()=>renderer.unmount());}
});

test('a keeper delivery stays unread until the unlocked lighthouse opens, and a later message relights it',async()=>{
  let callbacks, renderer, pending;
  const harness=appHarness({bills:[], debts:[]},undefined,{captureBillReminderCallbacks(args){callbacks=args;}});
  const button=label=>renderer.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type)).find(n=>n.props.accessibilityLabel===label || textContent(n.props.children)===label);
  const hasMessage=()=>!!button('Visit Wyatt and Tomas’s Lighthouse')?.props.accessibilityHint;
  try{
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    await act(()=>callbacks[5](1000));
    assert.ok(hasMessage());
    await act(()=>button('Visit Wyatt and Tomas’s Lighthouse').props.onPress());
    assert.equal(harness.finance().lighthouseInbox.readAt,1000);
    await act(()=>button('Back to the neighborhood').props.onPress());
    await act(()=>callbacks[5](1000));
    assert.equal(hasMessage(),false);
    await act(()=>callbacks[5](2000));
    assert.ok(hasMessage());
  } finally {if(renderer)await act(()=>renderer.unmount());}
});

test('expired membership keeps the lighthouse and Basic calendar available and locks its personal bill alerts', async () => {
  const harness=appHarness({balance:125,bills:[],debts:[]},undefined,{expiredPlus:true});
  let renderer,pending;
  const button=label=>renderer.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type)).find(n=>n.props.accessibilityLabel===label || textContent(n.props.children)===label);
  const press=async label=>{assert.ok(button(label),label);await act(async()=>button(label).props.onPress());};
  try {
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    await press('Visit Wyatt and Tomas’s Lighthouse');
    assert.ok(renderer.root.findByProps({testID:'lighthouse-screen'}));
    assert.equal(button('Bill Shock notifications'),undefined);
    await press('View PayPlace Plus');
    assert.equal(button('Open Micropayments tracker from Plans'), undefined);
    assert.equal(button('Open Extra Paycheck Calendar from Plans'), undefined);
    assert.ok(button('Open Wyatt and Tomas’s Lighthouse from Plans'));
    assert.ok(renderer.root.findAllByType('Text').some(n => textContent(n.props.children).includes('Requires an active Plus trial or subscription.')));
    assert.ok(renderer.root.findAllByType('Text').some(n=>textContent(n.props.children).includes('Your complimentary month has ended')));
    await press('Back to plans');
    await press('Basic');
    await press('Open Monthly calendar from Plans');
    assert.equal(renderer.root.find(n=>n.type?.name==='MonthlyPaymentCalendar').props.canPrint,false);
    assert.equal(harness.finance().balance,125);
  } finally { if(renderer)await act(()=>renderer.unmount()); }
});


test('One small step remains usable with Basic after the Plus trial', async () => {
  const debts = [
    {id:'large', name:'Car loan', balance:1500, minimum:40, apr:8},
    {id:'small', name:'Small loan', balance:120, minimum:10, apr:5},
  ];
  const harness = appHarness({balance:900, bills:[], debts, payoffMode:'snowball'}, undefined, {expiredPlus:true});
  let renderer, pending;
  const button = label => renderer.root.findAll(n => ['Pressable','TouchableOpacity'].includes(n.type))
    .find(n => n.props.accessibilityLabel === label || textContent(n.props.children) === label);
  const press = async label => { assert.ok(button(label), label); await act(async () => button(label).props.onPress()); };
  try {
    await act(async () => { renderer = create(React.createElement(harness.App)); });
    await act(() => { pending = button('Unlock PayPlace').props.onPress(); });
    await act(async () => { harness.completeAuthentication({success:true}); await pending; });
    await press('Open neighborhood menu');
    await press('Open My Finances');
    await press('Open One small step');
    await press('Complete task: Check your current balance');
    assert.ok(harness.finance().smallSteps.done.includes('balance'));
    await press('Open task: Check your current balance');
    await press('Open Bills & Banking');
    await press('Bill tools, debt & payments');
    await press('Open My debt plan');
    const labels = renderer.root.findAllByType('Text').map(n => textContent(n.props.children));
    assert.ok(labels.includes('Car loan') && labels.includes('Small loan'));
    assert.ok(labels.indexOf('Car loan') < labels.indexOf('Small loan'));
    assert.ok(!labels.some(label => label.startsWith('Priority #') || label.trim() === 'Target'));
    await press('Payoff strategy & guidance');
    assert.ok(button('See Plus payoff strategies'));
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('open Plus access expires at the account deadline and paid access continues beyond day 30', async () => {
  const day = 86400000;
  for (const paid of [false, true]) {
    const start = Date.now();
    let now = start, renderer, membership;
    const timers = new Map();
    const end = start + (paid ? 32 : 30) * day;
    const harness = appHarness({}, undefined, {
      plusStatus: () => ({serverTime:start, trialEndsAt:start + 30 * day,
        paidUntil:paid ? end : 0, status:paid ? 'paid' : 'trial'}),
      plusClock: {
        Date: {now:() => now},
        setTimeout(fn, delay) { timers.set(fn, now + delay); return fn; },
        clearTimeout(fn) { timers.delete(fn); },
      },
    });
    async function advance(target) {
      while (timers.size) {
        const [fn, due] = [...timers].sort((a,b) => a[1] - b[1])[0];
        if (due > target) break;
        now = due;
        timers.delete(fn);
        await act(async () => fn());
      }
      now = target;
    }
    function Screen() { membership = harness.usePlus('d@example.test', true); return null; }
    try {
      await act(async () => { renderer = create(React.createElement(Screen)); });
      assert.equal(membership.access, true);
      if (paid) {
        await advance(start + 30 * day);
        assert.equal(membership.access, true);
      }
      await advance(end - 1);
      assert.equal(membership.access, true);
      await advance(end);
      assert.equal(membership.access, false);
    } finally { if (renderer) await act(() => renderer.unmount()); }
  }
});

test('eligible lifetime redemption restores Apple receipt, unlocks Plus, and removes the subscription button', async () => {
  const start = Date.now();
  let signed = false, accepted = false, purchaseCalls = 0, finishCalls = 0, plus, renderer;
  const summary = () => ({
    serverTime:start, trialEndsAt:start - 180000, paidUntil:0, status:accepted?'lifetime':'basic',
    lifetimeAvailable:true, appAccountToken:'fixture-account',
  });
  const harness = appHarness({}, undefined, {
    plusStatus:summary,
    appleStore:{
      environment:async()=> 'Production', price:async()=> '$4.99', receipts:async()=> signed?[{id:'old-monthly-id',signedTransaction:'stale-monthly'}]:[],
      addListener:()=>({remove(){}}), restore:async()=>{signed=true;},
      purchase:async()=>{throw Error('Lifetime must never submit a monthly purchase');},
      lifetimeReceipts:async token=>{assert.equal(token,'fixture-account'); return signed?[{id:'apple-fixture-id',signedTransaction:'apple-fixture-jws'}]:[];},
      finishLifetime:async (id,token)=>{assert.equal(id,'apple-fixture-id'); assert.equal(token,'fixture-account'); assert.equal(accepted,true);finishCalls++;},
    },
    plusPurchase:async input=>{
      if (input.signedTransaction==='stale-monthly') return {ok:false,status:422,json:async()=>({error:'Stale monthly receipt'})};
      purchaseCalls++;
      assert.equal(input.signedTransaction,'apple-fixture-jws');
      assert.equal(input.environment,'Production');
      assert.equal(input.lifetimeVersion,1);
      accepted=true;
      return {ok:true,json:async()=>summary()};
    },
  });
  function Screen() {
    plus=harness.usePlus('d@example.test',true);
    return React.createElement(harness.PlusMembership,{plus,profile:{},sample:false});
  }
  const text = () => renderer.root.findAllByType('Text').map(n=>n.props.children).join(' ');
  const restore = () => renderer.root.findAllByType('Pressable').find(n => n.findAllByType('Text').some(x=>x.props.children==='Restore purchases'));
  try {
    await act(async()=>{renderer=create(React.createElement(Screen));});
    assert.equal(plus.access,false);
    assert.match(text(),/Subscribe for/);
    assert.ok(restore());
    await act(async()=>restore().props.onPress());
    assert.equal(plus.access,true);
    assert.equal(plus.data.status,'lifetime');
    assert.ok(plus.data.validUntil > Date.now());
    assert.equal(purchaseCalls,1);
    assert.equal(finishCalls,1);
    assert.match(text(),/Lifetime PayPlace Plus is active/);
    assert.match(text(),/one-time Apple unlock doesn’t renew/);
    assert.doesNotMatch(text(),/Stale monthly receipt/);
    assert.doesNotMatch(text(),/Subscribe for|Your complimentary month has ended|Paid Plus renews monthly/);
    await act(async()=>plus.refresh('buy'));
    assert.equal(purchaseCalls,1);
  } finally { if(renderer) await act(()=>renderer.unmount()); }
});

test('fee templates work from Bills, keep the selected fees, and do not replace edited drafts', async () => {
  const harness=appHarness({balance:100,bills:[],debts:[]});
  let renderer,pending;
  const button=label=>renderer.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type)).find(n=>n.props.accessibilityLabel===label || textContent(n.props.children)===label);
  const press=async label=>{assert.ok(button(label),label);await act(()=>button(label).props.onPress());};
  const input=label=>renderer.root.find(n=>n.type==='TextInput'&&n.props.accessibilityLabel===label);
  const enter=async (label,value)=>await act(()=>input(label).props.onChangeText(value));
  try {
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    await press('Open neighborhood menu');
    await press('Open Bills & Banking');
    await press('Bill tools, debt & payments');
    await press('Open Fee Refund Request');
    await enter('Bank or credit union','Example Bank');
    await enter('Fee amount ($)','25');
    await press('Add fee');
    await press('Choose fee request template');
    assert.equal(button('General refund').props.accessibilityState.checked,true);
    await press('Unexpected or possible duplicate fee');
    assert.match(input('Editable refund request').props.value,/duplicated or applied in error/);
    await press('Call script');
    assert.match(input('Editable refund request').props.value,/reference number/);
    assert.match(input('Editable refund request').props.value,/Overdraft \| \$25\.00/);
    await enter('Editable refund request','My edited wording');
    assert.equal(button('Choose fee request template').props.disabled,true);
    assert.equal(button('Email').props.disabled,true);
    await press('Restore template');
    assert.match(input('Editable refund request').props.value,/duplicated or applied in error/);
    assert.ok(!(harness.finance().feeRefundRequests||[]).length);
  } finally {if(renderer)await act(()=>renderer.unmount());}
});

test('Plus trial reminder only lists tools opened in the current trial and dismisses across launch', async () => {
  const day=86400000;
  let renderer, auth, remaining=8, mode='trial';
  const identity='reminder-test';
  const deadline=Date.now()+8*day;
  const h=appHarness({},undefined,{plusStatus:()=>({
    serverTime:deadline-remaining*day, trialEndsAt:deadline, paidUntil:0, appAccountToken:identity, status:mode,
  })});
  const button=label=>renderer.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type))
    .find(n=>n.props.accessibilityLabel===label || textContent(n.props.children)===label);
  const press=async label=>{assert.ok(button(label),label);await act(async()=>button(label).props.onPress());};
  const open=async()=>{
    await act(async()=>{renderer=create(React.createElement(h.App));});
    await act(()=>{auth=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{h.completeAuthentication({success:true});await auth;});
    if(button('Skip welcome and explore Home')) await press('Skip welcome and explore Home');
  };
  const body=()=>renderer.root.findAllByType('Text').map(n=>textContent(n.props.children));
  try {
    await open();
    assert.ok(!button('See PayPlace Plus options'));
    await press('Open neighborhood menu');
    await press('Open Bills & Banking');
    await press('Bill tools, debt & payments');
    await press('Open Fee Refund Request');
    assert.ok(body().some(x=>x.includes('Let’s ask for it back.')));
    remaining=6;
    await act(async()=>h.setAppState('active'));
    assert.ok(!button('See PayPlace Plus options'), 'does not interrupt a fee request');
    await press('Back to Bills');
    await press('Open Home');
    if(button('Skip welcome and explore Home')) await press('Skip welcome and explore Home');
    assert.ok(button('See PayPlace Plus options'));
    assert.ok(body().includes('• Fee Refund Request and follow-ups'));
    assert.ok(!body().includes('• Lighthouse Bill Shock alerts'));
    await press('Keep using free Basic');
    assert.ok(!button('See PayPlace Plus options'));
    const saved=[...h.records.values()].find(v=>v.includes('reminder-test'));
    assert.equal(JSON.parse(saved).dismissed,true);
    await act(()=>renderer.unmount());
    renderer=null;
    await open();
    assert.ok(!button('See PayPlace Plus options'));
    assert.ok(!body().includes('Your free Plus access ends soon'));
  } finally { if(renderer) await act(()=>renderer.unmount()); }
});

test('early annual Plus pet form requires a private photo, name, bio and consent before submitting', async () => {
  let renderer,pending,requested=null,accepted=false;
  const now=Date.now();
  const paid={serverTime:now, trialEndsAt:now+86400000, paidUntil:now+100*86400000,
    appAccountToken:'annual-test', status:'paid',earlyUpgrade:true,planInterval:'year'};
  const status=()=>({...paid,annualPetOffer:accepted?'submitted':'open'});
  const h=appHarness({},undefined,{
    plusStatus:status,
    pickPetImage:async()=>({canceled:false,assets:[{uri:'file:///cache/selected.jpg',width:2000,height:1000}]}),
    preparePetImage:async(_,actions,options)=>{assert.equal(actions[0].resize.width,1440);assert.equal(options.format,'jpeg');return {uri:'file:///cache/preview.jpg',base64:'/9j/2Q=='};},
    submitPet:async payload=>{requested=payload;accepted=true;return {ok:true,json:status};},
  });
  const button=label=>renderer.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type))
    .find(n=>n.props.accessibilityLabel===label || textContent(n.props.children)===label);
  const press=async label=>{assert.ok(button(label),label);await act(async()=>button(label).props.onPress());};
  const input=async(label,value)=>act(()=>renderer.root.find(n=>n.type==='TextInput'&&n.props.accessibilityLabel===label).props.onChangeText(value));
  try{
    await act(async()=>{renderer=create(React.createElement(h.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{h.completeAuthentication({success:true});await pending;});
    await press('Open neighborhood menu');
    await press('Open PayPlace subscription plans');
    await press('Plus');
    const form=renderer.root.findByProps({testID:'annual-plus-pet-form'});
    const welcome = form.findAll(n=>n.type?.name==='FittedArtwork' && n.props.testID==='annual-pet-lane-welcome-art')[0];
    assert.equal(welcome.props.source,h.artworkId('assets/characters/annual-pet-lane-welcome.jpg'));
    assert.equal(welcome.props.resizeMode,'contain');
    for(const [scene,asset] of Object.entries({intro:'story',photo:'photo',review:'delivery',lighthouse:'lighthouse'})){
      const art=form.findAll(n=>n.type?.name==='FittedArtwork' && n.props.testID==='annual-pet-scene-art-'+scene)[0];
      assert.equal(art.props.source,h.artworkId('assets/characters/pet-form-'+asset+'-scene.jpg'));
      assert.equal(art.props.resizeMode,'contain');
      assert.equal(art.props.aspectRatio,2);
    }
    assert.ok(button('Send my pet to Dave').props.disabled);
    await input('Pet’s name','Tate');
    await input('Short pet bio','Sleeps in a laundry basket.');
    await press('Choose one pet photo');
    assert.ok(button('Send my pet to Dave').props.disabled);
    await act(()=>renderer.root.find(n=>n.type==='Pressable'&&n.props.accessibilityRole==='checkbox'&&textContent(n.props.children).includes('ChatGPT (OpenAI)')).props.onPress());
    assert.equal(button('Send my pet to Dave').props.disabled,false);
    assert.equal(requested,null);
    await press('Send my pet to Dave');
    assert.deepEqual(requested,{environment:'Production',petName:'Tate',biography:'Sleeps in a laundry basket.',photoJpeg:'/9j/2Q==',characterConsent:true,characterConsentVersion:2,annualPetConsentVersion:2,lifetimeVersion:1,ownerAccessVersion:1});
    assert.ok(!button('Send my pet to Dave'));
    assert.ok(renderer.root.findAllByType('Text').some(n=>textContent(n.props.children).includes('Nothing is posted automatically.')));
  }finally{if(renderer)await act(()=>renderer.unmount());}
});

test('Daddy laptop opens all three private inbox tabs after one owner code', async () => {
  const seen = [];
  const token = 'a'.repeat(64);
  let savedSession = null;
  const harness = appHarness({balance:50,bills:[],debts:[]},undefined,{
    ownerSessionStore:{
      read:async()=>savedSession,
      write:async(token,expiresAt)=>{savedSession={token,expiresAt};},
      clear:async()=>{savedSession=null;},
    },
    ownerRequest: async (route, options) => {
      seen.push(route);
      const replies = {
        'request-code': {challengeId:'one-challenge',resendAfter:60},
        verify: {sessionToken:token,expiresAt:Date.now()+600000},
        'pet-requests-capability': {available:true},
        'pet-requests/list': {requests:[{id:'private-id',petName:'Demo Pet',biography:'Loves blankets.',status:'new'}]},
        'pet-requests/photo': {photoJpeg:'/9j/'},
      };
      if (route === 'verify') assert.deepEqual(JSON.parse(options.body),{challengeId:'one-challenge',code:'ABC234XY'});
      if (route.startsWith('daddy-messages') || route.startsWith('questions') || route.startsWith('pet-requests')) {
        assert.equal(options.headers.Authorization, 'Bearer '+token);
      }
      if (route === 'pet-requests-capability') assert.equal(options.method,'GET');
      if (route === 'pet-requests/photo') assert.deepEqual(JSON.parse(options.body),{id:'private-id'});
      const result = route.startsWith('daddy-messages') ? {messages:[],unread:2,nextOffset:null} :
        route.startsWith('questions') ? {questions:[],counts:{unread:0,total:0},nextOffset:null} : replies[route];
      assert.ok(result,route);
      return {ok:true,json:async()=>result};
    },
  });
  let renderer, pending;
  const button = label => renderer.root.findAll(n => ['TouchableOpacity','Pressable'].includes(n.type) &&
    (n.props.accessibilityLabel === label || (n.type==='Pressable' && textContent(n.props.children) === label)))[0];
  const press = async label => { assert.ok(button(label),label); await act(async()=>button(label).props.onPress()); };
  const input = async (label,value) => {
    const field=renderer.root.findAllByType('TextInput').find(node=>node.props.accessibilityLabel===label);
    assert.ok(field,label); await act(()=>field.props.onChangeText(value));
  };
  const billiam = () => renderer.root.findAll(n => n.props.testID === 'billiam-owner-mail-alert');
  const privatePhoto = () => renderer.root.findAll(n => n.type === 'Image' && n.props.accessibilityLabel === 'Private pet reference photo');
  try {
    await act(async()=>{renderer=create(React.createElement(harness.App));});
    await act(()=>{pending = button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true}); await pending;});
    await press('Visit Daddy’s House from the map');
    await press('Open Daddy’s laptop to email him');
    assert.equal(button('Pet Requests'),undefined);
    assert.equal(billiam().length,0,'the visitor does not get the alert');
    await press('Open Daddy’s owner inbox');
    assert.equal(billiam().length,0,'the alert stays off before owner verification');
    await input('Owner email','test-owner@example.test');
    await press('Send owner sign-in code');
    await act(()=>harness.setAppState('inactive'));
    await act(()=>harness.setAppState('active'));
    await input('Owner security code','ABC234XY');
    await press('Unlock owner inbox');
    assert.equal(billiam().length,1,'Billiam delivers only on Daddy’s authenticated screen');
    await press('Dismiss new mail alert');
    assert.equal(billiam().length,0);
    await press('Bobbie’s questions');
    assert.equal(billiam().length,0,'no alert under Bobbie’s Mailbag');
    await press('Pet Requests');
    await press('Demo Pet · New');
    assert.equal(privatePhoto().length,1);
    await act(()=>harness.setAppState('background'));
    assert.equal(privatePhoto().length,0);
    await act(()=>harness.setAppState('active'));
    await press('Daddy’s messages');
    assert.equal(billiam().length,0,'same unread count does not replay the dismissed alert');
    await press('Pet Requests');
    assert.equal(privatePhoto().length,0,'no old photo on reopening');
    assert.equal(seen.filter(route=>route==='verify').length,1);
    assert.ok(seen.some(route=>route.startsWith('daddy-messages')));
    assert.ok(seen.some(route=>route.startsWith('questions')));
  } finally { if(renderer) await act(()=>renderer.unmount()); }
});

test('main neighborhood swipe stays native without per-frame React updates', async t => {
  const {LivingNeighborhood}=appHarness();
  let renderer, commits=0;
  const host=(testID,type)=>renderer.root.findAll(n=>n.props.testID===testID&&n.type===type)[0];
  try {
    await act(async()=>{renderer=create(React.createElement(React.Profiler,{id:'map',onRender:()=>{commits++;}},
      React.createElement(LivingNeighborhood,{mapOnly:true,reduceAnimation:true,onOpen:()=>{},showTreehouses:true})));});
    await act(()=>host('neighborhood-panorama-viewport','View').props.onLayout({nativeEvent:{layout:{width:375}}}));
    assert.ok(host('neighborhood-panorama-scroll','ScrollView').props.scrollEnabled);
    assert.ok(host('map-pin-Annie','Pressable'));
    const before=commits;
    let callbacks=0;
    for(let offset=6;offset<=240;offset+=6) {
      const scroll=host('neighborhood-panorama-scroll','ScrollView').props.onScroll;
      if(scroll) { callbacks++; await act(()=>scroll({nativeEvent:{contentOffset:{x:offset}}})); }
    }
    t.diagnostic('40 scroll samples: '+callbacks+' JS callbacks, '+(commits-before)+' React commits');
    assert.equal(callbacks,0);
    assert.equal(commits-before,0);
  } finally { if(renderer) await act(()=>renderer.unmount()); }
});

test('compact map still pans from the current offset and only renders at its edges', async t => {
  const {LivingNeighborhood}=appHarness();
  const target=[]; let renderer, commits=0;
  const host=(id,type)=>renderer.root.findAll(n=>n.props.testID===id&&n.type===type)[0];
  const arrow=dir=>renderer.root.find(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Pan neighborhood '+dir);
  const event=async x=>act(()=>host('neighborhood-panorama-scroll','ScrollView').props.onScroll({nativeEvent:{contentOffset:{x}}}));
  try {
    await act(async()=>{renderer=create(React.createElement(React.Profiler,{id:'compact-map',onRender:()=>{commits++;}},
      React.createElement(LivingNeighborhood,{reduceAnimation:true})),{createNodeMock:node=>
        node.props.testID==='neighborhood-panorama-scroll'?{scrollTo:action=>target.push(action)}:null});});
    await act(()=>host('neighborhood-panorama-viewport','View').props.onLayout({nativeEvent:{layout:{width:375}}}));
    assert.equal(arrow('left').props.disabled,true);
    assert.equal(arrow('right').props.disabled,false);
    await event(8);
    assert.equal(arrow('left').props.disabled,false);
    const before=commits;
    for(let offset=12;offset<=240;offset+=6) await event(offset);
    t.diagnostic('interior scrolling React commits: '+(commits-before));
    assert.equal(commits-before,0);
    await act(()=>arrow('right').props.onPress());
    assert.equal(target.at(-1).x,318.75);
    assert.equal(target.at(-1).animated,false);
    await event(318.75);
    assert.equal(arrow('right').props.disabled,true);
    await act(()=>arrow('left').props.onPress());
    assert.ok(Math.abs(target.at(-1).x-112.5)<1e-6);
    await event(0);
    assert.equal(arrow('left').props.disabled,true);
  } finally { if(renderer) await act(()=>renderer.unmount()); }
});


test('the street illustration opens Daddy’s room, Bobbie’s boutique and Calm Garden from their physical targets',async()=>{
  const harness=appHarness({bills:[],debts:[]});let ui,pending;
  const find=id=>ui.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
  const button=label=>ui.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type)).find(n=>n.props.accessibilityLabel===label);
  try{
    await act(async()=>{ui=create(React.createElement(harness.App));});
    await act(()=>{pending=button('Unlock PayPlace').props.onPress();});
    await act(async()=>{harness.completeAuthentication({success:true});await pending;});
    for(const [target,screen,destination] of [['map-pin-Daddy','NeighborRoom','Daddy'],['map-entrance-Bobbie-1','NeighborRoom','Bobbie'],['map-entrance-Calm-1','CalmScreen',null]]){
      await act(()=>find(target).props.onPress());
      const room=ui.root.find(n=>n.type?.name===screen);
      if(destination)assert.equal(room.props.destination,destination);
      const back=ui.root.findAll(n=>['Pressable','TouchableOpacity'].includes(n.type)).find(n=>
        /^Back to (the )?Neighborhood$/i.test(n.props.accessibilityLabel||'') ||
        /^Back to (the )?Neighborhood$/i.test(textContent(n.props.children)||''));
      assert.ok(back,'back to Home from '+screen);
      await act(()=>back.props.onPress());
    }
  }finally{if(ui)await act(()=>ui.unmount());}
});

test('verified owner entitlement unlocks without a trial or purchase and does not follow another profile', async () => {
  let renderer, plus, calls=0;
  const start=Date.now();
  const harness=appHarness({}, undefined, {
    plusStatus:async()=>({status:'owner',serverTime:start,paidUntil:0,trialEndsAt:start-60000,appAccountToken:'fixture'}),
    appleStore:{environment:async()=> 'Production', price:async()=> '$4.99', addListener:()=>({remove(){}}),
      restore:async()=>{calls++}, purchase:async()=>{calls++}, receipts:async()=>{calls++;return []}},
  });
  function Screen({email}) { plus=harness.usePlus(email,true); return React.createElement(harness.PlusMembership,{plus,profile:{email}}); }
  try {
    await act(async()=>{renderer=create(React.createElement(Screen,{email:'d@example.test'}));});
    assert.equal(plus.access,true);
    assert.ok(renderer.root.findAll(n=>n.type==='Text'&&textContent(n.props.children)==='Owner access is active.').length);
    assert.doesNotMatch(renderer.root.findAllByType('Text').map(n=>textContent(n.props.children)).join(' '),/Subscribe for|Restore purchases/);
    await act(()=>plus.refresh('buy'));
    await act(()=>plus.refresh('restore'));
    assert.equal(calls,0);
    await act(async()=>renderer.update(React.createElement(Screen,{email:'another@example.test'})));
    assert.equal(plus.access,false);
  } finally { if(renderer) await act(()=>renderer.unmount()); }
});

test('an early monthly Plus purchase never exposes a new annual-only pet request', async () => {
  let renderer, plus;
  const now=Date.now();
  const harness=appHarness({},undefined,{
    plusStatus:async()=>({status:'paid',serverTime:now,trialEndsAt:now+86400000,paidUntil:now+86400000,earlyUpgrade:true,planInterval:'month',annualPetOffer:'open',appAccountToken:'fixture-month'}),
  });
  function Screen() { plus=harness.usePlus('d@example.test',true);return React.createElement(harness.PlusMembership,{plus,profile:{}}); }
  try {
    await act(async()=>{renderer=create(React.createElement(Screen));});
    assert.equal(plus.access,true);
    const screen=renderer.root.findAllByType('Text').map(n=>textContent(n.props.children)).join(' ');
    assert.doesNotMatch(screen,/Send my character request|Send my pet to Dave|Dave will create a permanent neighborhood character/);
    await act(()=>plus.refresh('neighbor',{animal:'dog',humanName:'Fixture'}));
    assert.match(plus.message,/qualifying annual Plus purchase/);
  } finally { if(renderer)await act(()=>renderer.unmount()); }
});
