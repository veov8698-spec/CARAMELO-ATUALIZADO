import { useSyncExternalStore } from 'react';
import {
  applyDocumentLanguage,
  getLanguage,
  getLanguageMeta,
  LANGUAGE_OPTIONS,
  LANGUAGE_STORAGE_KEY,
  setLanguage,
  subscribeLanguage,
  type AppLanguage,
} from './types';
import { translateUiText } from './uiDict';
import {
  CHALLENGE_STAGE_LABELS,
  DEVIL_SPEECH_TRANSLATIONS,
  getLocalizedCaramelo,
  getLocalizedMission,
  getLocalizedMoto,
  getLocalizedMotoboy,
  getLocalizedPower,
  getLocalizedPowerStatusReason,
  getLocalizedRank,
  getLocalizedTrophy,
  localizeCrashOrEndReason,
  RARITY_LABELS,
  TROPHY_CATEGORY_LABELS,
  TROPHY_MATERIAL_LABELS,
  TROPHY_TIER_LABELS,
} from './catalogs';
import type { TrophyCategory } from '../game/trophiesCatalog';
import type { PowerActivationStatus, PowerUpId } from '../game/powersCatalog';
import type { ChallengeStageId } from '../services/rankingSystem';

export {
  applyDocumentLanguage,
  getLanguage,
  getLanguageMeta,
  LANGUAGE_OPTIONS,
  LANGUAGE_STORAGE_KEY,
  setLanguage,
  subscribeLanguage,
  type AppLanguage,
};

export {
  CHALLENGE_STAGE_LABELS,
  DEVIL_SPEECH_TRANSLATIONS,
  getLocalizedCaramelo,
  getLocalizedMission,
  getLocalizedMoto,
  getLocalizedMotoboy,
  getLocalizedPower,
  getLocalizedPowerStatusReason,
  getLocalizedRank,
  getLocalizedTrophy,
  localizeCrashOrEndReason,
  RARITY_LABELS,
  TROPHY_CATEGORY_LABELS,
  TROPHY_MATERIAL_LABELS,
  TROPHY_TIER_LABELS,
};

const SERVER_LANGUAGE_SNAPSHOT: AppLanguage = 'pt';

export function tr(ptText: string, lang: AppLanguage = getLanguage()): string {
  return translateUiText(ptText, lang);
}

export function t(ptText: string, lang: AppLanguage = getLanguage()): string {
  return translateUiText(ptText, lang);
}

export function pickLang<T = string>(
  variants: Record<AppLanguage, T>,
  lang: AppLanguage = getLanguage(),
): T {
  return variants[lang] ?? variants.pt;
}

export function getDevilSpeechBeat(beat: 1 | 2 | 3, lang: AppLanguage = getLanguage()): string {
  return DEVIL_SPEECH_TRANSLATIONS[beat][lang] ?? DEVIL_SPEECH_TRANSLATIONS[beat].pt;
}

export function getTrophyCategoryLabel(category: 'all' | TrophyCategory, lang: AppLanguage = getLanguage()): string {
  return TROPHY_CATEGORY_LABELS[category][lang] ?? TROPHY_CATEGORY_LABELS[category].pt;
}

export function getChallengeStageLabel(stage: ChallengeStageId, lang: AppLanguage = getLanguage()): string {
  return CHALLENGE_STAGE_LABELS[stage][lang] ?? CHALLENGE_STAGE_LABELS[stage].pt;
}

export function getLocalizedPowerEligibilityReason(
  status: PowerActivationStatus,
  fallbackPtReason: string,
  stock: number,
  maxStock: number,
  maxPerGameplay: number,
  powerId: PowerUpId,
  lang: AppLanguage = getLanguage(),
): string {
  return getLocalizedPowerStatusReason(status, stock, maxStock, maxPerGameplay, powerId, lang) ?? fallbackPtReason;
}

export function getLocalizedStoreSkin(
  _id: string,
  nome: string,
  descricao: string,
  lang: AppLanguage = getLanguage(),
): { nome: string; descricao: string } {
  return {
    nome: translateUiText(nome, lang),
    descricao: translateUiText(descricao, lang),
  };
}

export function useI18n(): {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => AppLanguage;
  intlLocale: string;
  tr: (ptText: string) => string;
  t: (ptText: string) => string;
  pick: <T = string>(variants: Record<AppLanguage, T>) => T;
} {
  const lang = useSyncExternalStore(subscribeLanguage, getLanguage, () => SERVER_LANGUAGE_SNAPSHOT);
  const meta = getLanguageMeta(lang);

  return {
    lang,
    setLang: setLanguage,
    intlLocale: meta.intlLocale,
    tr: (ptText: string) => translateUiText(ptText, lang),
    t: (ptText: string) => translateUiText(ptText, lang),
    pick: <T = string>(variants: Record<AppLanguage, T>) => variants[lang] ?? variants.pt,
  };
}
