export const SMORES_COOLDOWN_MS = 45 * 60 * 1000;
export const SMORES_DISPLAY_MS = 7600;

// Only a dry evening gives us one chance. A miss also uses the opportunity;
// re-rendering or re-opening Home shouldn't turn the cameo into a fixture.
export function smoresChance({hour, dry, night, now, lastOpportunity, roll, delayRoll}) {
  if (!night || !dry || hour < 19 || hour >= 23 || now - lastOpportunity < SMORES_COOLDOWN_MS) return null;
  return { at: now, delayMs: roll < 0.15 ? Math.round(8000 + 13000 * delayRoll) : null };
}

export const SANTA_PORTRAITS_DISPLAY_MS = 9000;
export function santaPortraitChance({month, day, hour, dry, night, now, lastOpportunity, roll, delayRoll}) {
  if (month !== 11 || day < 18 || day > 25 || night || !dry || hour < 10 || hour >= 17 ||
      now - lastOpportunity < SMORES_COOLDOWN_MS) return null;
  return { at: now, delayMs: roll < 0.18 ? Math.round(6000 + 13000 * delayRoll) : null };
}

export function frostyChance({month, hour, night, snowy, now, lastOpportunity, roll, delayRoll}) {
  if (![11,0,1].includes(month) || night || !snowy || hour < 9 || hour >= 17 ||
      now - lastOpportunity < SMORES_COOLDOWN_MS) return null;
  return { at: now, delayMs: roll < 0.18 ? Math.round(7000 + 13000 * delayRoll) : null };
}

// One evening opportunity shared by caroling and s’mores. When both fit,
// choose a single scene rather than mounting two at once.
export function eveningCameoChance(input) {
  const {night, dry, month, day, hour, now, lastOpportunity, roll, delayRoll, choiceRoll } = input;
  const canCarol = night && dry && month === 11 && day >= 18 && day <= 25 && hour >= 18 && hour < 21;
  const smores = smoresChance(input);
  if (!canCarol) return smores && {...smores, kind:'smores'};
  if (now - lastOpportunity < SMORES_COOLDOWN_MS) return null;
  if (smores && choiceRoll < .5) return {...smores, kind:'smores'};
  return {at:now, kind:'caroling', delayMs:roll < .15 ? Math.round(8000 + 13000 * delayRoll) : null};
}

export const SNOWMAN_BUILD_DISPLAY_MS = 10000;

// Use one daytime slot, preserving the surprises already in the neighborhood.
export function daytimeCameoChance(input) {
  const { month, day, hour, night, dry, snowy, now, lastOpportunity, roll, delayRoll, choiceRoll } = input;
  const normal = snowy ? frostyChance(input) : santaPortraitChance(input);
  const christmas = month === 11 && day >= 18 && day <= 25 &&
    !night && dry && hour >= 9 && hour < 17 && now - lastOpportunity >= SMORES_COOLDOWN_MS;
  if (!christmas) return normal && {...normal, kind: snowy ? 'frosty' : 'santaPortraits'};
  if (normal && choiceRoll >= (snowy ? 0.72 : 0.45)) return {...normal, kind:snowy ? 'frosty' : 'santaPortraits'};
  return {at:now, kind:'snowmanBuild', delayMs:roll < (snowy ? .24 : .16) ? Math.round(6000 + 12000 * delayRoll) : null};
}
