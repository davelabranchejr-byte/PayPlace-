import { artworkDimensions } from './artwork-ratio';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import IllustratedButton from './IllustratedButton';
import { MascotTouchable } from './MascotTouchable';
import FittedArtwork from './FittedArtwork';
import { Text } from './Privacy';
import { payplaceColors } from './brand';
import { NEIGHBORHOOD_DESTINATIONS, PRIMARY_DESTINATIONS, primaryDestination } from './neighborhood-destinations.mjs';

const atlas = require('../assets/characters/neighborhood-building-tabs.jpg');
const bills = require('../assets/characters/nav-post-office.webp');
const debt = require('../assets/characters/nav-debt-climb.webp');
const spa = require('../assets/characters/em-spa-building.webp');
const atlasSize = artworkDimensions(atlas) || {width:1983,height:793};
const cellWidth = atlasSize.width / 5;
const cellHeight = atlasSize.height / 2;
export const spaPorchArtwork = {
  source: atlas, width: atlasSize.width, height: atlasSize.height,
  crop: [cellWidth, 0, cellWidth, cellHeight], label: 'Em’s spa treehouse with a paw sign and a bubble bath',
};

export function buildingArtwork(id) {
  if (id === 'Lighthouse') return require('../assets/characters/lighthouse-wyatt.webp');
  if (id === 'Neighborhood') id = 'Home';
  const place = NEIGHBORHOOD_DESTINATIONS.find(item => item.id === id);
  if (id === 'Billiam') return require('../assets/characters/billiam-mailbox.webp');
  if (id === 'Bills') return bills;
  if (id === 'Debt') return debt;
  if (id === 'Spa') return spa;
  if (!place || place.tile === undefined) return atlas;
  return { source: atlas, width: atlasSize.width, height: atlasSize.height,
    crop: [(place.tile % 5) * cellWidth, Math.floor(place.tile / 5) * cellHeight, cellWidth, cellHeight], label: place.label };
}

const tabArtwork = {
  Home: require('../assets/characters/bottom-tab-home.jpg'),
  Finances: require('../assets/characters/bottom-tab-finances.jpg'),
  Budget: require('../assets/characters/bottom-tab-budget.jpg'),
  Bills: require('../assets/characters/bottom-tab-bills.jpg'),
};
const menuArtwork = {
  Home: require('../assets/characters/map-menu-home.jpg'),
  Finances: require('../assets/characters/map-menu-finances.jpg'),
  Budget: require('../assets/characters/map-menu-budget.jpg'),
  Bills: require('../assets/characters/billiam-canonical.webp'),
};
const tabColors = { Home: payplaceColors.purple, Finances: payplaceColors.coral, Budget: payplaceColors.yellow, Bills: payplaceColors.turquoise };
export function NeighborhoodMenu({ current, switchTab, actions }) {
  const { width, fontScale } = useWindowDimensions();
  const available = width / (fontScale || 1);
  const columns = available >= 720 ? 4 : available >= 300 ? 2 : 1;
  const items = PRIMARY_DESTINATIONS.map(place => ({
    label: place.label, accessibilityLabel: `Open ${place.label}`, artwork: menuArtwork[place.id],
    color: tabColors[place.id], selected: place.id === primaryDestination(current), onPress: () => switchTab(place.id),
  })).concat(actions);
  return <MenuGrid key={`${width}-${fontScale}`} items={items} columns={columns} fontScale={fontScale || 1} />;
}

function MenuGrid({ items, columns, fontScale }) {
  const [captionHeight, setCaptionHeight] = useState(Math.ceil(21 * fontScale));
  const basis = columns === 4 ? '22%' : columns === 2 ? '46%' : '100%';
  return <View testID="neighborhood-menu-grid" style={s.menu}>
    {items.map(({ label, accessibilityLabel, artwork, color, onPress, selected }) =>
      <TouchableOpacity key={accessibilityLabel} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
        accessibilityState={selected === undefined ? undefined : { selected }}
        onPress={onPress} style={[s.menuTile, { flexBasis: basis, borderColor: color }]}>
        <FittedArtwork source={artwork} aspectRatio={1.15} resizeMode="contain" accessible={false} />
        <View style={[s.menuCaption, { minHeight: captionHeight + 12 }]}>
          <Text style={s.menuLabel} onLayout={event => {
            const measured = Math.ceil(event.nativeEvent.layout.height);
            setCaptionHeight(previous => Math.max(previous, measured));
          }}>{selected ? '✓ ' : ''}{label}</Text>
        </View>
      </TouchableOpacity>
    )}
  </View>;
}

export default function NeighborhoodNav({ current, switchTab, compact = false }) {
  const { width, height, fontScale } = useWindowDimensions();
  const scrollTabs = width / fontScale < 350;
  const compactTabs = compact || height < 660 || fontScale > 1.25;
  const tabWidth = scrollTabs ? { flex: 0, flexBasis: 'auto', width: Math.min(width * 0.85, 115 * fontScale) } : null;
  const tabs = <View accessibilityRole="tablist" style={s.strip}>
    {PRIMARY_DESTINATIONS.map(place => compactTabs ? <MascotTouchable key={place.id} artworkMode="integrated"
      accessibilityRole="tab" accessibilityLabel={`Open ${place.label}`}
      accessibilityState={{selected:place.id === primaryDestination(current)}} onPress={() => switchTab(place.id)}
      style={[s.compactTab,tabWidth,{borderColor:tabColors[place.id]}]}>
      <FittedArtwork source={tabArtwork[place.id]} resizeMode="contain" style={s.compactArtwork} accessible={false} />
      <Text style={s.compactLabel}>{place.id === primaryDestination(current) ? '✓ ' : ''}{place.label}</Text>
    </MascotTouchable> : <IllustratedButton key={place.id} artwork={tabArtwork[place.id]}
      label={place.label} accessibilityRole="tab" accessibilityLabel={`Open ${place.label}`}
      selected={place.id === primaryDestination(current)} onPress={() => switchTab(place.id)}
      labelStyle={s.tabLabel} style={[s.tab, tabWidth, { borderColor: tabColors[place.id] }]} />)}
  </View>;
  return <View style={s.wrap}>{scrollTabs ? <ScrollView horizontal showsHorizontalScrollIndicator>{tabs}</ScrollView> : tabs}</View>;
}
const s=StyleSheet.create({
  // Keep the footer in normal flow, with a scrollable row when labels need more width.
  wrap:{alignSelf:'stretch',flexGrow:0,flexShrink:0,backgroundColor:'#FFFDF8',borderTopWidth:1,borderColor:'#E6DEEA',paddingBottom:4},
  strip:{flexDirection:'row',alignItems:'stretch',paddingHorizontal:6,paddingTop:4,gap:5},
  tab:{flex:1,flexBasis:0,minWidth:0,minHeight:0,borderRadius:16},
  tabLabel:{fontSize:14,lineHeight:19,paddingHorizontal:2,minHeight:48},
  compactTab:{flex:1,flexBasis:0,minWidth:0,minHeight:62,borderRadius:12,borderWidth:1,backgroundColor:payplaceColors.ink,alignItems:'center',justifyContent:'center',padding:3},
  compactArtwork:{width:32,height:32},
  compactLabel:{alignSelf:'stretch',minWidth:0,flexShrink:0,fontSize:11,lineHeight:14,fontWeight:'800',color:'#FFFFFF',textAlign:'center'},
  menu:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:8},
  menuTile:{ flexGrow:1, minWidth:0, borderWidth:2, borderRadius:18, overflow:'hidden', backgroundColor:payplaceColors.ink },
  menuCaption:{ paddingHorizontal:6, paddingVertical:6, justifyContent:'center' },
  menuLabel:{ textAlign:'center', color:'#FFFFFF', fontSize:16, lineHeight:21, fontWeight:'800' },
});
