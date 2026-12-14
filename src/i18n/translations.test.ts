import assert from 'node:assert/strict';
import test from 'node:test';
import { TROPHIES_CATALOG, TROPHY_MATERIAL_META, type TrophyMaterialTier } from '../game/trophiesCatalog';
import { POWER_UPS_CATALOG } from '../game/powersCatalog';
import { MOTORCYCLES_CATALOG } from '../game/motosCatalog';
import { CARAMELO_CATALOG } from '../services/carameloModelLoader';
import { MOTOBOYS_CATALOG } from '../services/motoboyModelLoader';
import { RANK_TIERS, buildProgressiveMissionsForRank } from '../services/rankingSystem';
import { INITIAL_SKINS, INITIAL_ACHIEVEMENTS } from '../data/initialData';
import { UI_TRANSLATIONS } from './uiDict';
import {
  CHALLENGE_STAGE_LABELS,
  DEVIL_SPEECH_TRANSLATIONS,
  LANGUAGE_OPTIONS,
  RARITY_LABELS,
  TROPHY_CATEGORY_LABELS,
  TROPHY_MATERIAL_LABELS,
  TROPHY_TIER_LABELS,
  getDevilSpeechBeat,
  getLanguage,
  getLocalizedCaramelo,
  getLocalizedMission,
  getLocalizedMoto,
  getLocalizedMotoboy,
  getLocalizedPower,
  getLocalizedRank,
  getLocalizedStoreSkin,
  getLocalizedTrophy,
  localizeCrashOrEndReason,
  setLanguage,
  tr,
} from './index';

const NON_PT_LANGS = ['en', 'es', 'ja'] as const;

test('LANGUAGE_OPTIONS exposes pt, en, es, ja with flags and native names', () => {
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((o) => o.id),
    ['pt', 'en', 'es', 'ja'],
  );
  for (const opt of LANGUAGE_OPTIONS) {
    assert.ok(opt.flag.length > 0);
    assert.ok(opt.nativeLabel.trim().length > 0);
    assert.ok(opt.htmlLang.trim().length > 0);
  }
});

test('setLanguage updates reactive language state and normalizes unknown values to pt', () => {
  const prev = getLanguage();
  try {
    setLanguage('en');
    assert.equal(getLanguage(), 'en');
    setLanguage('es');
    assert.equal(getLanguage(), 'es');
    setLanguage('ja');
    assert.equal(getLanguage(), 'ja');
    setLanguage('invalid' as any);
    assert.equal(getLanguage(), 'pt');
  } finally {
    setLanguage(prev);
  }
});

test('Devil cutscene speeches (beats 1, 2, 3) have distinct translations in all 4 languages', () => {
  for (const beat of [1, 2, 3] as const) {
    const pt = DEVIL_SPEECH_TRANSLATIONS[beat].pt;
    assert.ok(pt.length > 10);
    for (const lang of NON_PT_LANGS) {
      const translated = getDevilSpeechBeat(beat, lang);
      assert.ok(translated.trim().length > 5, `Beat ${beat} missing for ${lang}`);
      assert.notEqual(translated, pt, `Beat ${beat} unchanged in ${lang}`);
    }
  }
});

test('All 20 trophies and materials/categories have full translations across en, es, ja', () => {
  assert.equal(TROPHIES_CATALOG.length, 20);
  for (const trophy of TROPHIES_CATALOG) {
    for (const lang of NON_PT_LANGS) {
      const loc = getLocalizedTrophy(trophy, lang);
      assert.ok(loc.title.trim().length > 0, `Trophy ${trophy.id} title missing for ${lang}`);
      assert.ok(loc.requirement.trim().length > 0, `Trophy ${trophy.id} req missing for ${lang}`);
      assert.notEqual(loc.requirement, trophy.requirement, `Trophy ${trophy.id} req not translated for ${lang}`);
    }
  }
  for (const mat of Object.keys(TROPHY_MATERIAL_META) as TrophyMaterialTier[]) {
    for (const lang of LANGUAGE_OPTIONS.map((o) => o.id)) {
      assert.ok(TROPHY_MATERIAL_LABELS[mat][lang].trim().length > 0);
    }
  }
  for (const cat of ['all', 'moto', 'caramelo', 'hardcore'] as const) {
    for (const lang of LANGUAGE_OPTIONS.map((o) => o.id)) {
      assert.ok(TROPHY_CATEGORY_LABELS[cat][lang].trim().length > 0);
    }
  }
  for (const tier of ['bronze', 'silver', 'gold', 'champion'] as const) {
    for (const lang of LANGUAGE_OPTIONS.map((o) => o.id)) {
      assert.ok(TROPHY_TIER_LABELS[tier][lang].trim().length > 0);
    }
  }
});

test('All Power-Ups, Ranks, Dynamic Missions, Motos, Caramelos, and Motoboys have full translations', () => {
  for (const power of POWER_UPS_CATALOG) {
    for (const lang of NON_PT_LANGS) {
      const loc = getLocalizedPower(power, lang);
      assert.ok(loc.name.trim().length > 0);
      assert.ok(loc.description.trim().length > 0);
      assert.notEqual(loc.description, power.description);
    }
  }

  assert.equal(RANK_TIERS.length, 20);
  for (const rank of RANK_TIERS) {
    for (const lang of NON_PT_LANGS) {
      const loc = getLocalizedRank(rank, lang);
      assert.ok(loc.name.trim().length > 0);
      assert.ok(loc.subtitle.trim().length > 0);
      assert.notEqual(loc.subtitle, rank.subtitle);
    }
    const missions = buildProgressiveMissionsForRank(rank.index);
    for (const mission of missions) {
      for (const lang of NON_PT_LANGS) {
        const locM = getLocalizedMission(mission, lang);
        assert.ok(locM.title.trim().length > 0);
        assert.ok(locM.description.trim().length > 0);
        assert.notEqual(locM.description, mission.description);
      }
    }
  }

  for (const moto of MOTORCYCLES_CATALOG) {
    for (const lang of NON_PT_LANGS) {
      const loc = getLocalizedMoto(moto, lang);
      assert.ok(loc.category.trim().length > 0);
      assert.ok(loc.description.trim().length > 0);
      assert.notEqual(loc.description, moto.description);
    }
  }

  for (const dog of CARAMELO_CATALOG) {
    for (const lang of NON_PT_LANGS) {
      const loc = getLocalizedCaramelo(dog, lang);
      assert.ok(loc.name.trim().length > 0);
      assert.ok(loc.description.trim().length > 0);
      assert.notEqual(loc.description, dog.description);
    }
  }

  for (const pilot of MOTOBOYS_CATALOG) {
    for (const lang of NON_PT_LANGS) {
      const loc = getLocalizedMotoboy(pilot, lang);
      assert.ok(loc.name.trim().length > 0);
      assert.ok(loc.description.trim().length > 0);
      assert.notEqual(loc.description, pilot.description);
    }
  }
});

test('UI_TRANSLATIONS, store skins, achievements, stages, rarities, and crash reasons are complete across all languages', () => {
  const keys = Object.keys(UI_TRANSLATIONS);
  assert.ok(keys.length >= 1400, `Expected >= 1400 UI keys, got ${keys.length}`);
  for (const key of keys) {
    const placeholders = key.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
    for (const lang of NON_PT_LANGS) {
      const val = UI_TRANSLATIONS[key][lang];
      assert.ok(typeof val === 'string' && val.trim().length > 0, `UI key "${key}" empty for ${lang}`);
      assert.equal(tr(key, lang), val);
      for (const ph of placeholders) {
        assert.ok(val.includes(ph), `Placeholder ${ph} missing in "${key}" -> [${lang}] "${val}"`);
      }
    }
  }
  for (const skin of INITIAL_SKINS) {
    for (const lang of NON_PT_LANGS) {
      const loc = getLocalizedStoreSkin(skin.id, skin.nome, skin.descricao, lang);
      assert.ok(loc.nome.trim().length > 0);
      assert.ok(loc.descricao.trim().length > 0);
      assert.notEqual(loc.descricao, skin.descricao);
    }
  }
  for (const ach of INITIAL_ACHIEVEMENTS) {
    for (const lang of NON_PT_LANGS) {
      assert.notEqual(tr(ach.titulo, lang), ach.titulo, `Achievement title missing for ${lang}: ${ach.titulo}`);
      assert.notEqual(tr(ach.descricao, lang), ach.descricao, `Achievement desc missing for ${lang}: ${ach.descricao}`);
    }
  }
  for (const st of ['intro', 'intermediate', 'advanced', 'extreme'] as const) {
    for (const lang of NON_PT_LANGS) {
      assert.ok(CHALLENGE_STAGE_LABELS[st][lang].trim().length > 0);
    }
  }
  for (const rar of ['Comum', 'Rara', 'Especial', 'Lendária', 'Mítica'] as const) {
    for (const lang of NON_PT_LANGS) {
      assert.ok(RARITY_LABELS[rar][lang].trim().length > 0);
    }
  }
  assert.notEqual(localizeCrashOrEndReason('Bueiro Estourado na Pista', 'en'), 'Bueiro Estourado na Pista');
  assert.notEqual(localizeCrashOrEndReason('Mordida do Caramelo nas Costas!', 'ja'), 'Mordida do Caramelo nas Costas!');
  assert.equal(tr('TROFÉUS • 3/20', 'en'), 'TROPHIES • 3/20');
  assert.equal(tr('TROFÉUS • 3/20', 'ja'), 'トロフィー • 3/20');
});
