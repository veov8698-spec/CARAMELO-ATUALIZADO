import type { AppLanguage, NonDefaultLanguage } from './types';
import type { TrophyCategory, TrophyId, TrophyMaterialTier, TrophyTier } from '../game/trophiesCatalog';
import type { PowerActivationStatus, PowerUpId } from '../game/powersCatalog';
import type { ChallengeStageId, RankTierId } from '../services/rankingSystem';

export type LocalizedTriple = Record<NonDefaultLanguage, string>;

export const DEVIL_SPEECH_TRANSLATIONS: Record<1 | 2 | 3, Record<AppLanguage, string>> = {
  1: {
    pt: 'VOCÊ NÃO VAI ESCAPAR, EU NÃO VOU DEIXARAAA....',
    en: "YOU WON'T ESCAPE, I WON'T LET YOUUUU....",
    es: 'NO VAS A ESCAPAR, NO TE LO PERMITIRÉÉÉÉ....',
    ja: '逃がさないぞ、絶対に許さないィィィ……！',
  },
  2: {
    pt: 'DEVOLVE MINHAS ALMAS NOVAMENTE!!!!',
    en: 'GIVE ME BACK MY SOULS RIGHT NOW!!!!',
    es: '¡¡¡¡DEVUÉLVEME MIS ALMAS AHORA MISMO!!!!',
    ja: '俺の魂を今すぐ返せェェェ！！！！',
  },
  3: {
    pt: 'PASSAR BEM ZÉ RUELA HAHAHAH.......',
    en: 'HAVE A NICE TRIP FOOL HAHAHAH.......',
    es: 'QUE TE VAYA BIEN TONTO JAJAJAJ.......',
    ja: '地獄へようこそマヌケめハハハハッ……！',
  },
};

export interface TrophyCopyEntry {
  title: LocalizedTriple;
  requirement: LocalizedTriple;
  difficultyLabel: LocalizedTriple;
}

export const TROPHY_TRANSLATIONS: Record<TrophyId, TrophyCopyEntry> = {
  hardcore_best_player: {
    title: {
      en: 'Best of Hardcore',
      es: 'Mejor del Hardcore',
      ja: 'ハードコア覇者',
    },
    requirement: {
      en: 'Complete Hardcore Mode and rescue all 80 souls.',
      es: 'Completa el Modo Hardcore y salva las 80 almas.',
      ja: 'ハードコアモードをクリアし、80個の魂をすべて救出する。',
    },
    difficultyLabel: { en: 'Hardcore', es: 'Hardcore', ja: 'ハードコア' },
  },
  hardcore_immortal: {
    title: {
      en: 'Untouchable in Hell',
      es: 'Intocable en el Infierno',
      ja: '地獄の無傷伝説',
    },
    requirement: {
      en: 'Win Hardcore Mode without losing a single life.',
      es: 'Gana el Modo Hardcore sin perder ninguna vida.',
      ja: '1ライフも失わずにハードコアモードをクリアする。',
    },
    difficultyLabel: { en: 'Hardcore', es: 'Hardcore', ja: 'ハードコア' },
  },
  moto_easy_winner: {
    title: {
      en: 'Rookie Rider',
      es: 'Piloto Recluta',
      ja: 'ルーキーライダー',
    },
    requirement: {
      en: 'Win a Motorcycle delivery run on Easy mode.',
      es: 'Gana una entrega en Moto en modo Fácil.',
      ja: 'イージーモードのバイク配達で勝利する。',
    },
    difficultyLabel: { en: 'Easy', es: 'Fácil', ja: 'イージー' },
  },
  moto_medium_winner: {
    title: {
      en: 'Village Courier',
      es: 'Repartidor del Barrio',
      ja: '下町の配達人',
    },
    requirement: {
      en: 'Win a Motorcycle race on Medium mode.',
      es: 'Gana una carrera en Moto en modo Medio.',
      ja: 'ノーマル（中級）モードのバイクレースで勝利する。',
    },
    difficultyLabel: { en: 'Medium', es: 'Medio', ja: '中級' },
  },
  moto_first_delivery: {
    title: {
      en: 'Lightning Delivery',
      es: 'Entrega Relámpago',
      ja: '電光石火の配達',
    },
    requirement: {
      en: 'Deliver all pizzas and win in Motorcycle Mode.',
      es: 'Entrega todas las pizzas y gana en Modo Moto.',
      ja: 'すべてのピザを配達してバイクモードで勝利する。',
    },
    difficultyLabel: { en: 'Normal', es: 'Normal', ja: 'ノーマル' },
  },
  moto_combo_master: {
    title: {
      en: 'Handlebar Frenzy',
      es: 'Frenesí en el Manillar',
      ja: 'ハンドル・フレンジー',
    },
    requirement: {
      en: 'Reach a x5+ combo and win in Motorcycle Mode (Medium or higher).',
      es: 'Alcanza un combo x5+ y gana en Modo Moto (Medio o superior).',
      ja: 'コンボx5以上を達成し、バイクモード（中級以上）で勝利する。',
    },
    difficultyLabel: { en: 'Medium', es: 'Medio', ja: '中級' },
  },
  moto_hard_winner: {
    title: {
      en: 'Master of Hard',
      es: 'Maestro del Difícil',
      ja: 'ハードマスター',
    },
    requirement: {
      en: 'Complete a Motorcycle delivery on Hard mode.',
      es: 'Completa una entrega en Moto en modo Difícil.',
      ja: 'ハードモードでバイク配達を完了する。',
    },
    difficultyLabel: { en: 'Hard', es: 'Difícil', ja: 'ハード' },
  },
  moto_beach_flawless: {
    title: {
      en: 'King of the Beach',
      es: 'Rey de la Playa',
      ja: 'ビーチの王者',
    },
    requirement: {
      en: 'Win on the Beach map by Motorcycle without losing any life.',
      es: 'Gana en la Playa en Moto sin perder ninguna vida.',
      ja: 'ビーチマップのバイクモードで1ライフも失わずに勝利する。',
    },
    difficultyLabel: { en: 'Beach', es: 'Playa', ja: 'ビーチ' },
  },
  moto_no_life_lost: {
    title: {
      en: 'Flawless Rider',
      es: 'Piloto Perfecto',
      ja: 'パーフェクトライダー',
    },
    requirement: {
      en: 'Win a Motorcycle run without losing a life.',
      es: 'Gana una carrera en Moto sin perder vida.',
      ja: 'ライフを1つも失わずにバイクランで勝利する。',
    },
    difficultyLabel: { en: 'Normal', es: 'Normal', ja: 'ノーマル' },
  },
  moto_hard_flawless: {
    title: {
      en: 'Asphalt Legend',
      es: 'Leyenda del Asfalto',
      ja: 'アスファルトの伝説',
    },
    requirement: {
      en: 'Win by Motorcycle on Hard or Extreme without losing a life.',
      es: 'Gana en Moto en Difícil o Extremo sin perder vida.',
      ja: 'ハードまたはエクストリームのバイクモードで無傷勝利する。',
    },
    difficultyLabel: { en: 'Hard', es: 'Difícil', ja: 'ハード' },
  },
  caramelo_easy_runner: {
    title: {
      en: 'Cardboard Pup',
      es: 'Cachorro de Caja',
      ja: 'ダンボールの子犬',
    },
    requirement: {
      en: 'Catch the Motoboy on Easy mode with Caramelo.',
      es: 'Captura al Motoboy en modo Fácil con Caramelo.',
      ja: 'イージーモードでカラメロを使ってバイク便を捕まえる。',
    },
    difficultyLabel: { en: 'Easy', es: 'Fácil', ja: 'イージー' },
  },
  caramelo_first_catch: {
    title: {
      en: 'Village Hunter',
      es: 'Cazador del Barrio',
      ja: '下町のハンター',
    },
    requirement: {
      en: 'Catch the Motoboy and win in Caramelo Mode.',
      es: 'Captura al Motoboy ganando en Modo Caramelo.',
      ja: 'カラメロモードでバイク便を捕まえて勝利する。',
    },
    difficultyLabel: { en: 'Normal', es: 'Normal', ja: 'ノーマル' },
  },
  caramelo_beach_sprinter: {
    title: {
      en: 'Sand Guardian',
      es: 'Guardián de la Arena',
      ja: '砂浜の守護犬',
    },
    requirement: {
      en: 'Win a chase as Caramelo on the Beach map.',
      es: 'Gana una persecución con Caramelo en el mapa Playa.',
      ja: 'ビーチマップでカラメロの追跡戦に勝利する。',
    },
    difficultyLabel: { en: 'Beach', es: 'Playa', ja: 'ビーチ' },
  },
  caramelo_bone_collector: {
    title: {
      en: 'Bone Nose',
      es: 'Olfato de Hueso',
      ja: 'ボーンハンター',
    },
    requirement: {
      en: 'Collect 15+ bones in one match in Caramelo Mode.',
      es: 'Recoge 15+ huesos en una partida en Modo Caramelo.',
      ja: 'カラメロモード1プレイでホネを15本以上集める。',
    },
    difficultyLabel: { en: 'Normal', es: 'Normal', ja: 'ノーマル' },
  },
  caramelo_pack_hunter: {
    title: {
      en: 'Delivery Terror',
      es: 'Terror de Entregas',
      ja: '配達屋の天敵',
    },
    requirement: {
      en: 'Take down 3 motoboys in one match in Caramelo Mode.',
      es: 'Derriba 3 motoboys en una partida en Modo Caramelo.',
      ja: 'カラメロモード1プレイでバイク便を3人倒す。',
    },
    difficultyLabel: { en: 'Extreme', es: 'Extremo', ja: 'エクストリーム' },
  },
  caramelo_precision_bite: {
    title: {
      en: 'Surgical Bite',
      es: 'Mordida Quirúrgica',
      ja: '精密バイト',
    },
    requirement: {
      en: 'Land 2+ Perfect Bites and win as Caramelo.',
      es: 'Acierta 2+ Mordidas Perfectas y gana con Caramelo.',
      ja: 'パーフェクト噛みつきを2回以上決めてカラメロで勝利する。',
    },
    difficultyLabel: { en: 'Medium', es: 'Medio', ja: '中級' },
  },
  caramelo_medium_no_hit: {
    title: {
      en: 'Emerald Shadow',
      es: 'Sombra Esmeralda',
      ja: 'エメラルドの影',
    },
    requirement: {
      en: 'Win on Medium+ as Caramelo without hitting any vehicles.',
      es: 'Gana en Medio+ con Caramelo sin chocar vehículos.',
      ja: '中級以上のカラメロモードで車にぶつからず勝利する。',
    },
    difficultyLabel: { en: 'Medium', es: 'Medio', ja: '中級' },
  },
  caramelo_no_life_lost: {
    title: {
      en: 'Undefeated Caramelo',
      es: 'Caramelo Invicto',
      ja: '無敗のカラメロ',
    },
    requirement: {
      en: 'Win in Caramelo Mode without losing a single life.',
      es: 'Gana en Modo Caramelo sin perder ninguna vida.',
      ja: '1ライフも失わずにカラメロモードで勝利する。',
    },
    difficultyLabel: { en: 'Normal', es: 'Normal', ja: 'ノーマル' },
  },
  caramelo_marathon_chaser: {
    title: {
      en: 'Relentless Fury',
      es: 'Furia Incansable',
      ja: '不屈の猛追',
    },
    requirement: {
      en: 'Run 1,200m+ in Infinite or Extreme Mode as Caramelo.',
      es: 'Corre 1.200m+ en Modo Infinito o Extremo con Caramelo.',
      ja: '無限またはエクストリームのカラメロで1,200m以上走る。',
    },
    difficultyLabel: { en: 'Extreme', es: 'Extremo', ja: 'エクストリーム' },
  },
  caramelo_hard_inferno: {
    title: {
      en: 'Alpha of Caramelo',
      es: 'Alfa de Caramelo',
      ja: 'カラメロの頂点',
    },
    requirement: {
      en: 'Win on Hard, Extreme, or Hardcore as Caramelo.',
      es: 'Gana en Difícil, Extremo o Hardcore con Caramelo.',
      ja: 'ハード・エクストリーム・ハードコアのいずれかで勝利する。',
    },
    difficultyLabel: { en: 'Hard', es: 'Difícil', ja: 'ハード' },
  },
};

export const TROPHY_MATERIAL_LABELS: Record<TrophyMaterialTier, Record<AppLanguage, string>> = {
  cardboard: { pt: 'Papelão', en: 'Cardboard', es: 'Cartón', ja: 'ダンボール' },
  wood: { pt: 'Madeira', en: 'Wood', es: 'Madera', ja: 'ウッド' },
  bronze: { pt: 'Bronze', en: 'Bronze', es: 'Bronce', ja: 'ブロンズ' },
  silver: { pt: 'Prata', en: 'Silver', es: 'Plata', ja: 'シルバー' },
  gold: { pt: 'Ouro', en: 'Gold', es: 'Oro', ja: 'ゴールド' },
  emerald: { pt: 'Esmeralda', en: 'Emerald', es: 'Esmeralda', ja: 'エメラルド' },
  ruby: { pt: 'Rubi', en: 'Ruby', es: 'Rubí', ja: 'ルビー' },
  diamond: { pt: 'Diamante', en: 'Diamond', es: 'Diamante', ja: 'ダイヤモンド' },
};

export const TROPHY_CATEGORY_LABELS: Record<'all' | TrophyCategory, Record<AppLanguage, string>> = {
  all: { pt: 'TODOS', en: 'ALL', es: 'TODOS', ja: 'すべて' },
  moto: { pt: 'MOTOBOY', en: 'MOTOBOY', es: 'MOTOBOY', ja: 'バイク便' },
  caramelo: { pt: 'CARAMELO', en: 'CARAMELO', es: 'CARAMELO', ja: 'カラメロ' },
  hardcore: { pt: 'HARDCORE', en: 'HARDCORE', es: 'HARDCORE', ja: 'ハードコア' },
};

export const TROPHY_TIER_LABELS: Record<TrophyTier, Record<AppLanguage, string>> = {
  bronze: { pt: 'Bronze', en: 'Bronze', es: 'Bronce', ja: 'ブロンズ' },
  silver: { pt: 'Prata', en: 'Silver', es: 'Plata', ja: 'シルバー' },
  gold: { pt: 'Ouro', en: 'Gold', es: 'Oro', ja: 'ゴールド' },
  champion: { pt: 'Campeão', en: 'Champion', es: 'Campeón', ja: 'チャンピオン' },
};

export interface PowerCopyEntry {
  name: LocalizedTriple;
  shortLabel: LocalizedTriple;
  badgeText: LocalizedTriple;
  description: LocalizedTriple;
}

export const POWER_TRANSLATIONS: Record<PowerUpId, PowerCopyEntry> = {
  immunity: {
    name: { en: 'Spectral Immunity', es: 'Inmunidad Espectral', ja: 'スペクトル無敵' },
    shortLabel: { en: 'Immune', es: 'Inmune', ja: '無敵' },
    badgeText: { en: '10s • Phantom', es: '10s • Espectro', ja: '10秒 • 霊体' },
    description: {
      en: 'Translucent blue spectral form for 10s: phase through traffic, manholes, and attacks unscathed.',
      es: 'Forma espectral azul translúcida por 10s: atraviesa tráfico, alcantarillas y ataques sin recibir daño.',
      ja: '10秒間半透明の蒼い霊体となり、車・マンホール・攻撃を無傷ですり抜ける。',
    },
  },
  magnet: {
    name: { en: 'Coin Magnet', es: 'Imán de Monedas', ja: 'コインマグネット' },
    shortLabel: { en: 'Magnet 10s', es: 'Imán 10s', ja: '磁石10秒' },
    badgeText: { en: '10s • Pull', es: '10s • Atracción', ja: '10秒 • 吸引' },
    description: {
      en: 'Automatically pulls cash notes and bones flying straight to you for 10 seconds.',
      es: 'Atrae automáticamente billetes y huesos volando directo hacia ti durante 10 segundos.',
      ja: '10秒間、コース上の紙幣とホネを自動的に引き寄せる。',
    },
  },
  helicopter: {
    name: { en: 'Helicopter Rescue', es: 'Rescate en Helicóptero', ja: 'ヘリコプター救助' },
    shortLabel: { en: 'BR Rescue', es: 'Rescate BR', ja: 'BR救助ヘリ' },
    badgeText: { en: '8s • BR Turbo', es: '8s • Turbo BR', ja: '8秒 • ターボ' },
    description: {
      en: 'Brazilian helicopter descends from Christ the Redeemer, granting turbo & auto pizza delivery for 8s (disabled in Hell).',
      es: 'Un helicóptero brasileño baja del Cristo Redentor con turbo y entregas automáticas por 8s (bloqueado en el Infierno).',
      ja: 'コルコバードのキリスト像からブラジルヘリが降下！8秒間ターボ＆自動配達（地獄マップ除く）。',
    },
  },
  revive: {
    name: { en: 'Second Chance', es: 'Segunda Oportunidad', ja: 'セカンドチャンス' },
    shortLabel: { en: 'Revive', es: 'Revivir', ja: '復活' },
    badgeText: { en: 'Auto • Up to 5', es: 'Auto • Hasta 5', ja: '自動 • 最大5' },
    description: {
      en: 'Automatically revives you upon fatal crashes with cars, manholes, or Caramelo! Max stock of 5.',
      es: '¡Renace automáticamente al morir chocando autos, alcantarillas o por Caramelo! Stock máximo de 5.',
      ja: '車やマンホール衝突・カラメロ噛みつきで倒れても自動復活！最大5個まで所持可能。',
    },
  },
};

export function getLocalizedPowerStatusReason(
  status: PowerActivationStatus,
  stock: number,
  maxStock: number,
  maxPerGameplay: number,
  powerId: PowerUpId,
  lang: AppLanguage,
): string | null {
  if (lang === 'pt') return null;
  if (status === 'out_of_stock') {
    return lang === 'en'
      ? 'Out of charges — buy in Powers Shop'
      : lang === 'es'
        ? 'Sin cargas — compra en la Tienda de Poderes'
        : 'チャージ切れ — パワーショップで購入';
  }
  if (status === 'passive_auto') {
    return lang === 'en'
      ? `Triggers automatically on fatal hit (${stock}/${maxStock})`
      : lang === 'es'
        ? `Activación automática al sufrir daño fatal (${stock}/${maxStock})`
        : `致命的ダメージ時に自動発動 (${stock}/${maxStock})`;
  }
  if (status === 'cutscene_locked') {
    return lang === 'en'
      ? 'Wait for the run to begin'
      : lang === 'es'
        ? 'Espera a que comience la carrera'
        : 'レース開始までお待ちください';
  }
  if (status === 'inferno_blocked') {
    return lang === 'en'
      ? 'Helicopter disabled in Hell'
      : lang === 'es'
        ? 'Helicóptero desactivado en el Infierno'
        : '地獄マップではヘリ使用不可';
  }
  if (status === 'moto_only_blocked') {
    return lang === 'en'
      ? 'Available only in Motorcycle mode'
      : lang === 'es'
        ? 'Disponible solo en modo Moto'
        : 'バイクモード専用パワー';
  }
  if (status === 'active') {
    return lang === 'en' ? 'Power active right now' : lang === 'es' ? 'Poder activo ahora' : '現在発動中';
  }
  if (status === 'gameplay_limit_reached') {
    return lang === 'en'
      ? `Limit of ${maxPerGameplay} powers per run reached`
      : lang === 'es'
        ? `Límite de ${maxPerGameplay} poderes por partida alcanzado`
        : `1レース最大${maxPerGameplay}回の制限に到達`;
  }
  if (status === 'incompatible_active') {
    if (powerId === 'immunity') {
      return lang === 'en'
        ? 'Incompatible while Air Rescue is active'
        : lang === 'es'
          ? 'Incompatible mientras el Rescate Aéreo esté activo'
          : 'ヘリ救助発動中は併用不可';
    }
    return lang === 'en'
      ? 'Incompatible while Immunity is active'
      : lang === 'es'
        ? 'Incompatible mientras la Inmunidad esté activa'
        : '無敵発動中は併用不可';
  }
  return lang === 'en' ? 'Ready to activate' : lang === 'es' ? 'Listo para activar' : '発動可能';
}

export const RANK_TRANSLATIONS: Record<RankTierId, { name: LocalizedTriple; subtitle: LocalizedTriple }> = {
  iniciante: {
    name: { en: 'Village Recruit', es: 'Recluta del Barrio', ja: '下町のルーキー' },
    subtitle: { en: 'Blued Steel • Starter Sentinel', es: 'Acero Azulado • Centinela Inicial', ja: 'ブルースチール・初陣の番犬' },
  },
  ferro: {
    name: { en: 'Iron Patroller', es: 'Patrullero Hierro', ja: 'アイアンパトロール' },
    subtitle: { en: 'Brushed Iron • Armored Paw', es: 'Hierro Cepillado • Pata Blindada', ja: 'ブラッシュ鉄・装甲の前足' },
  },
  bronze_1: {
    name: { en: 'Bronze I', es: 'Bronce I', ja: 'ブロンズ I' },
    subtitle: { en: 'Forged Bronze • Street Guardian', es: 'Bronce Forjado • Guardián Urbano', ja: '鍛造ブロンズ・通りの守護者' },
  },
  bronze_2: {
    name: { en: 'Bronze II', es: 'Bronce II', ja: 'ブロンズ II' },
    subtitle: { en: 'Imperial Bronze • Twin Wings', es: 'Bronce Imperial • Alas Dobles', ja: 'インペリアルブロンズ・双翼' },
  },
  prata_1: {
    name: { en: 'Silver I', es: 'Plata I', ja: 'シルバー I' },
    subtitle: { en: 'Refined Silver • Agile Blade', es: 'Plata Refinada • Hoja Ágil', ja: '精錬シルバー・疾風の刃' },
  },
  prata_2: {
    name: { en: 'Silver II', es: 'Plata II', ja: 'シルバー II' },
    subtitle: { en: 'Crystal Silver • Blue Sapphire', es: 'Plata Cristalina • Zafiro Azul', ja: 'クリスタルシルバー・蒼サファイア' },
  },
  ouro_1: {
    name: { en: 'Gold I', es: 'Oro I', ja: 'ゴールド I' },
    subtitle: { en: 'Imperial Gold • Classic Crown', es: 'Oro Imperial • Corona Clásica', ja: 'インペリアルゴールド・王冠' },
  },
  ouro_2: {
    name: { en: 'Gold II', es: 'Oro II', ja: 'ゴールド II' },
    subtitle: { en: 'Royal Gold • Emerald Gems', es: 'Oro Real • Gemas Esmeralda', ja: 'ロイヤルゴールド・翠玉' },
  },
  esmeralda_1: {
    name: { en: 'Emerald I', es: 'Esmeralda I', ja: 'エメラルド I' },
    subtitle: { en: 'Keen Jade • Golden Laurels', es: 'Jade Cortante • Laureles Dorados', ja: '翠翡翠・黄金の月桂冠' },
  },
  esmeralda_2: {
    name: { en: 'Emerald II', es: 'Esmeralda II', ja: 'エメラルド II' },
    subtitle: { en: 'Pure Emerald • Solar Warden', es: 'Esmeralda Pura • Guardián Solar', ja: 'ピュアエメラルド・太陽の守護' },
  },
  platina_1: {
    name: { en: 'Platinum I', es: 'Platino I', ja: 'プラチナ I' },
    subtitle: { en: 'Royal Amethyst • Purple Crystal', es: 'Amatista Real • Cristal Púrpura', ja: 'ロイヤルアメジスト・紫水晶' },
  },
  platina_2: {
    name: { en: 'Platinum II', es: 'Platino II', ja: 'プラチナ II' },
    subtitle: { en: 'Cosmic Platinum • Star Sapphire', es: 'Platino Cósmico • Zafiro Estelar', ja: 'コズミックプラチナ・星サファイア' },
  },
  rubi_1: {
    name: { en: 'Ruby I', es: 'Rubí I', ja: 'ルビー I' },
    subtitle: { en: 'Alley Crimson • Ruby Flames', es: 'Carmesí del Callejón • Llamas Rubí', ja: '路地裏の紅蓮・ルビーの炎' },
  },
  rubi_2: {
    name: { en: 'Ruby II', es: 'Rubí II', ja: 'ルビー II' },
    subtitle: { en: 'Obsidian Ruby • Infernal Fury', es: 'Rubí Obsidiana • Furia Infernal', ja: '黒曜ルビー・地獄の猛威' },
  },
  diamante_1: {
    name: { en: 'Diamond I', es: 'Diamante I', ja: 'ダイヤモンド I' },
    subtitle: { en: 'Ice Diamond • Polar Prism', es: 'Diamante Hielo • Prisma Polar', ja: 'アイスダイヤ・極光のプリズム' },
  },
  diamante_2: {
    name: { en: 'Diamond II', es: 'Diamante II', ja: 'ダイヤモンド II' },
    subtitle: { en: 'Celestial Diamond • Glacial Halo', es: 'Diamante Celestial • Halo Glacial', ja: 'セレスティアルダイヤ・氷冠' },
  },
  mestre: {
    name: { en: 'Celestial Master', es: 'Maestro Celestial', ja: 'セレスティアルマスター' },
    subtitle: { en: 'White Gold • Golden Halo', es: 'Oro Blanco • Aureola Dorada', ja: 'ホワイトゴールド・黄金光輪' },
  },
  grao_mestre: {
    name: { en: 'Solar Grandmaster', es: 'Gran Maestro Solar', ja: 'ソーラーグランドマスター' },
    subtitle: { en: 'Imperial Phoenix • Solar Flames', es: 'Fénix Imperial • Llamas Solares', ja: '皇帝鳳凰・太陽の炎' },
  },
  desafiante: {
    name: { en: 'Supreme Challenger', es: 'Retador Supremo', ja: 'スプリームチャレンジャー' },
    subtitle: { en: 'Neon Titan • Lightning Blades', es: 'Titán Neón • Espadas Relámpago', ja: 'ネオンタイタン・稲妻の双剣' },
  },
  lendario: {
    name: { en: 'Eternal Legend', es: 'Leyenda Eterna', ja: 'エターナルレジェンド' },
    subtitle: { en: 'Supreme Prism • Caramelo God', es: 'Prisma Supremo • Dios Caramelo', ja: '至高プリズム・ゴッドカラメロ' },
  },
};

export const CHALLENGE_STAGE_LABELS: Record<ChallengeStageId, Record<AppLanguage, string>> = {
  intro: { pt: 'Inicial', en: 'Starter', es: 'Inicial', ja: '初級' },
  intermediate: { pt: 'Intermediário', en: 'Intermediate', es: 'Intermedio', ja: '中級' },
  advanced: { pt: 'Avançado', en: 'Advanced', es: 'Avanzado', ja: '上級' },
  extreme: { pt: 'Extremo', en: 'Extreme', es: 'Extremo', ja: '極限' },
};

export const RARITY_LABELS: Record<'Comum' | 'Rara' | 'Especial' | 'Lendária' | 'Mítica', Record<AppLanguage, string>> = {
  Comum: { pt: 'Comum', en: 'Common', es: 'Común', ja: 'コモン' },
  Rara: { pt: 'Rara', en: 'Rare', es: 'Rara', ja: 'レア' },
  Especial: { pt: 'Especial', en: 'Special', es: 'Especial', ja: 'スペシャル' },
  Lendária: { pt: 'Lendária', en: 'Legendary', es: 'Legendaria', ja: 'レジェンド' },
  Mítica: { pt: 'Mítica', en: 'Mythic', es: 'Mítica', ja: 'ミシック' },
};

export interface MissionLocalizationInput {
  id: string;
  title: string;
  description: string;
  target: number;
  challengeStage?: ChallengeStageId;
  requiredMinHp?: number;
}

export function getLocalizedMission(
  mission: MissionLocalizationInput,
  lang: AppLanguage,
): { title: string; description: string } {
  if (lang === 'pt') {
    return { title: mission.title, description: mission.description };
  }
  const intlLocale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'ja-JP';
  const targetStr = mission.target.toLocaleString(intlLocale);
  const minHp = mission.requiredMinHp ?? 2;
  const stage = mission.challengeStage ?? 'intro';

  if (mission.id.startsWith('moto_daily_pizzas_')) {
    const title =
      stage === 'intro'
        ? { en: 'First Deliveries', es: 'Primeras Entregas', ja: 'はじめての配達' }[lang]
        : stage === 'extreme'
          ? { en: 'No-Delay Turbo Route', es: 'Ruta Turbo Sin Demoras', ja: '遅延ゼロの爆速ルート' }[lang]
          : { en: 'Hood Express', es: 'Expreso del Barrio', ja: '下町エクスプレス' }[lang];
    const description =
      lang === 'en'
        ? `Deliver ${targetStr} hot pizzas to customers on the sidewalk.`
        : lang === 'es'
          ? `Entrega ${targetStr} pizzas calientes a los clientes en la acera.`
          : `歩道のお客さんに焼きたてのピザを${targetStr}枚配達する。`;
    return { title, description };
  }

  if (mission.id.startsWith('moto_daily_streak_')) {
    const title =
      stage === 'extreme'
        ? { en: 'Surgical Rider', es: 'Piloto Quirúrgico', ja: '精密ライダー' }[lang]
        : { en: 'Flawless Delivery', es: 'Entrega Impecable', ja: '完璧な配達' }[lang];
    const description =
      stage === 'extreme'
        ? lang === 'en'
          ? `Deliver ${targetStr} pizzas in one run keeping at least ${minHp} hearts without losing pace.`
          : lang === 'es'
            ? `Entrega ${targetStr} pizzas en una carrera manteniendo al menos ${minHp} corazones sin perder el ritmo.`
            : `ハート${minHp}個以上を保ったまま1レースでピザを${targetStr}枚配達する。`
        : lang === 'en'
          ? `Complete ${targetStr} pizza deliveries in one run with at least ${minHp} hearts.`
          : lang === 'es'
            ? `Realiza ${targetStr} entregas de pizza en la misma carrera con al menos ${minHp} corazones.`
            : `1レース中にハート${minHp}個以上でピザを${targetStr}回配達する。`;
    return { title, description };
  }

  if (mission.id.startsWith('moto_daily_dodge_')) {
    const title =
      stage === 'advanced' || stage === 'extreme'
        ? { en: 'Counter-Lane Reflex', es: 'Reflejo en Contramano', ja: '逆走スレスレ回避' }[lang]
        : { en: 'Matador Dodge', es: 'Regate a Caramelo', ja: 'カラメロかわし' }[lang];
    const description =
      lang === 'en'
        ? `Dodge ${targetStr} red-lane Caramelo lunges without getting bitten.`
        : lang === 'es'
          ? `Esquiva ${targetStr} embestidas de Caramelo sin sufrir mordidas.`
          : `赤レーンからのカラメロの飛びつきを噛まれずに${targetStr}回かわす。`;
    return { title, description };
  }

  if (mission.id.startsWith('moto_weekly_combo_')) {
    return {
      title: { en: 'Magnetic Cash Combo', es: 'Combo Magnético de Billetes', ja: 'キャッシュ連続コンボ' }[lang],
      description:
        lang === 'en'
          ? `Reach a ${targetStr}x cash combo multiplier by collecting bills in sequence.`
          : lang === 'es'
            ? `Alcanza un multiplicador de combo de dinero de ${targetStr}x recogiendo billetes seguidos.`
            : `連続で紙幣を集めて賞金コンボ${targetStr}倍を達成する。`,
    };
  }

  if (mission.id.startsWith('moto_weekly_cash_')) {
    const isDist = stage === 'intermediate' || stage === 'advanced';
    const title = isDist
      ? { en: 'Street Marathon', es: 'Maratón Callejero', ja: 'ストリートマラソン' }[lang]
      : { en: 'Wheelie Vault', es: 'Caja Fuerte del Caballito', ja: 'ウィリー金庫' }[lang];
    const description = isDist
      ? lang === 'en'
        ? `Ride ${targetStr}m by Motorcycle dodging traffic without losing control.`
        : lang === 'es'
          ? `Recorre ${targetStr}m en Moto esquivando el tráfico sin perder el control.`
          : `交通をかわしながらバイクで${targetStr}m走行する。`
      : lang === 'en'
        ? `Collect ${targetStr} in street cash bills across runs.`
        : lang === 'es'
          ? `Acumula ${targetStr} en billetes recogidos por las calles.`
          : `路上の紙幣を合計${targetStr}分集める。`;
    return { title, description };
  }

  if (mission.id.startsWith('moto_season_fast_')) {
    const title =
      stage === 'extreme'
        ? { en: 'Supreme Wheelie Master', es: 'Maestro Supremo del Caballito', ja: '至高のウィリーマスター' }[lang]
        : { en: 'On-Time Delivery Legend', es: 'Leyenda de Entregas a Tiempo', ja: '時間厳守の配達伝説' }[lang];
    const description =
      lang === 'en'
        ? `Complete ${targetStr} pizza deliveries with full riding mastery.`
        : lang === 'es'
          ? `Completa ${targetStr} entregas de pizza con dominio total del pilotaje.`
          : `華麗なライディングでピザ配達を${targetStr}回完了する。`;
    return { title, description };
  }

  if (mission.id.startsWith('dog_daily_bones_')) {
    const title =
      stage === 'intro'
        ? { en: 'Puppy Scent', es: 'Olfato de Cachorro', ja: '子犬の嗅覚' }[lang]
        : { en: 'Bone Feast', es: 'Banquete de Huesos', ja: 'ホネの祝宴' }[lang];
    const description =
      lang === 'en'
        ? `Collect ${targetStr} white bones while chasing the motoboy.`
        : lang === 'es'
          ? `Recoge ${targetStr} huesos blancos durante la persecución al motoboy.`
          : `バイク便を追いかけながら白いホネを${targetStr}本集める。`;
    return { title, description };
  }

  if (mission.id.startsWith('dog_daily_bites_')) {
    const title =
      stage === 'extreme'
        ? { en: 'Perfect Strike Streak', es: 'Ataque Perfecto en Serie', ja: '完璧な連続アタック' }[lang]
        : { en: 'Bullseye Bite', es: 'Mordida Certera', ja: '必殺の噛みつき' }[lang];
    const description =
      stage === 'extreme'
        ? lang === 'en'
          ? `Land ${targetStr} precision bites keeping high speed and accuracy.`
          : lang === 'es'
            ? `Acierta ${targetStr} mordidas precisas manteniendo alta velocidad y precisión.`
            : `ハイスピードを保ったまま精密噛みつきを${targetStr}回命中させる。`
        : lang === 'en'
          ? `Land ${targetStr} successful precision-bar attacks on the motoboy.`
          : lang === 'es'
            ? `Acierta ${targetStr} ataques exitosos al motoboy en la barra de precisión.`
            : `タイミングバーでバイク便への噛みつき攻撃を${targetStr}回成功させる。`;
    return { title, description };
  }

  if (mission.id.startsWith('dog_weekly_combo_')) {
    return {
      title: { en: 'Relentless Scent (Combo)', es: 'Olfato Implacable (Combo)', ja: '執念の嗅覚（コンボ）' }[lang],
      description:
        lang === 'en'
          ? `Reach a ${targetStr}x consecutive bone combo without dropping the streak.`
          : lang === 'es'
            ? `Alcanza un combo secuencial de huesos de ${targetStr}x sin romperlo.`
            : `途切れさせずにホネを連続で集めて${targetStr}倍コンボを達成する。`,
    };
  }

  if (mission.id.startsWith('dog_weekly_pursuit_')) {
    return {
      title: { en: 'Relentless Chase', es: 'Persecución Incansable', ja: 'エンドレスチェイス' }[lang],
      description:
        lang === 'en'
          ? `Sprint ${targetStr}m chasing the motoboy at top speed in Caramelo Mode.`
          : lang === 'es'
            ? `Recorre ${targetStr}m persiguiendo al motoboy a toda velocidad en Modo Caramelo.`
            : `カラメロモードで最高速のままバイク便を追って${targetStr}m疾走する。`,
    };
  }

  if (mission.id.startsWith('dog_season_capture_')) {
    const title =
      stage === 'extreme'
        ? { en: 'Village Legend Hunter', es: 'Cazador Legendario del Barrio', ja: '下町伝説のハンター' }[lang]
        : { en: 'Motoboy Terror', es: 'Terror de los Motoboys', ja: '配達屋の悪夢' }[lang];
    const description =
      lang === 'en'
        ? `Catch and defeat ${targetStr} motoboy(s) by draining all their lives in the chase.`
        : lang === 'es'
          ? `Captura y derrota a ${targetStr} motoboy(s) agotando todas sus vidas en la persecución.`
          : `追跡戦でバイク便のライフを削り切り${targetStr}人を撃破する。`;
    return { title, description };
  }

  return { title: mission.title, description: mission.description };
}

export const MOTO_TRANSLATIONS: Record<string, { category: LocalizedTriple; colorName: LocalizedTriple; description: LocalizedTriple }> = {
  cg160_titan: {
    category: { en: 'Urban Street 160cc', es: 'Urbana Street 160cc', ja: 'アーバンストリート 160cc' },
    colorName: { en: 'Marrakesh Metallic Red', es: 'Rojo Metálico Marrakesh', ja: 'マラケシュ・メタリックレッド' },
    description: {
      en: 'The undisputed queen of Brazilian asphalt. Nimble, economical, and unbeatable in city traffic.',
      es: 'La reina absoluta del asfalto brasileño. Ágil, económica e imbatible en el tráfico urbano.',
      ja: 'ブラジルの街角を制する絶対女王。機敏で低燃費、渋滞のすり抜けで無敵を誇る。',
    },
  },
  mottu_sport110: {
    category: { en: 'Urban Utility 110cc', es: 'Urbana Utility 110cc', ja: 'アーバンユーティリティ 110cc' },
    colorName: { en: 'Black & Mottu Green', es: 'Negro y Verde Mottu', ja: 'ブラック＆モットゥグリーン' },
    description: {
      en: 'The trusty delivery warrior. Built tough for any pothole with zero maintenance stress.',
      es: 'La guerrera de los repartidores. Resistente a cualquier bache y sin estrés de mantenimiento.',
      ja: 'デリバリー戦士の相棒。どんな悪路や穴ボコも物ともしないタフな一台。',
    },
  },
  factor150_ed: {
    category: { en: 'Urban Street 150cc', es: 'Urbana Street 150cc', ja: 'アーバンストリート 150cc' },
    colorName: { en: 'Pearl Sports White', es: 'Blanco Deportivo Perlado', ja: 'パールスポーツホワイト' },
    description: {
      en: 'Comfortable Blueflex engine with a crisp 100% digital eco-shift dashboard.',
      es: 'Cómoda, con motor Blueflex y tablero 100% digital con indicador de marcha eco.',
      ja: 'Blueflexエンジン搭載の快適マシン。フルデジタルメーターで街乗りも軽快。',
    },
  },
  pop110i_es: {
    category: { en: 'Urban Cub 110cc', es: 'Cub Urbana 110cc', ja: 'アーバンカブ 110cc' },
    colorName: { en: 'Ross White & Red Seat', es: 'Blanco Ross y Asiento Rojo', ja: 'ロスホワイト＆レッドシート' },
    description: {
      en: 'Featherlight and super fun to ride. Threads through heavy gridlock effortlessly.',
      es: 'Ligera como una pluma y divertida de conducir. Esquiva cualquier atasco con facilidad.',
      ja: '羽のように軽く操って楽しい一台。どんな大渋滞もスイスイ抜ける。',
    },
  },
  nxr160_bros: {
    category: { en: 'Dual-Sport Trail 160cc', es: 'Trail Multiuso 160cc', ja: 'マルチトレイル 160cc' },
    colorName: { en: 'Fighting Red & Black', es: 'Rojo Fighting y Negro', ja: 'ファイティングレッド＆ブラック' },
    description: {
      en: 'Long-travel suspension tuned for speed bumps, cobblestones, and steep favela hills.',
      es: 'Suspensión de largo recorrido perfecta para badenes, adoquines y cuestas empinadas.',
      ja: 'ロングストロークサス搭載。石畳や急坂も力強く駆け上がる。',
    },
  },
  xre190_adv: {
    category: { en: 'Adventure Trail 190cc', es: 'Adventure Trail 190cc', ja: 'アドベンチャートレイル 190cc' },
    colorName: { en: 'Matte Black & Satin Silver', es: 'Negro Mate y Plata Satinado', ja: 'マットブラック＆サテンシルバー' },
    description: {
      en: 'Rugged adventure styling with front ABS and punchy low-end torque.',
      es: 'Diseño aventurero con freno ABS delantero y excelente par a bajas revoluciones.',
      ja: 'フロントABS装備のタフな冒険仕様。低回転から力強いトルクを発揮。',
    },
  },
  xtz250_lander: {
    category: { en: 'On-Off Road 250cc', es: 'On-Off Road 250cc', ja: 'オンオフロード 250cc' },
    colorName: { en: 'Solar Red & Matte Black', es: 'Solar Red y Negro Mate', ja: 'ソーラーレッド＆マットブラック' },
    description: {
      en: 'Tough, aggressive, and Dakar-inspired. Conquers dirt, tarmac, and any jump.',
      es: 'Robusta, agresiva e inspirada en el rally Dakar. Domina tierra, asfalto y cualquier salto.',
      ja: 'ダカールラリー譲りのタフな走り。ダートも舗装路もジャンプも思いのまま。',
    },
  },
  fz25_fazer: {
    category: { en: 'Naked Sport 250cc', es: 'Naked Sport 250cc', ja: 'ネイキッドスポーツ 250cc' },
    colorName: { en: 'Titanium Grey & Racing Blue', es: 'Gris Titanio y Racing Blue', ja: 'チタングレー＆レーシングブルー' },
    description: {
      en: 'LED projector headlight, muscular tank, and sharp sporty cornering.',
      es: 'Faro proyector LED, estética musculosa y respuesta deportiva dinámica en curvas.',
      ja: 'LEDプロジェクター灯と筋肉質なフォルム。コーナーでの切れ味が鋭い。',
    },
  },
  cb300f_twister: {
    category: { en: 'Naked Sport 300cc', es: 'Naked Sport 300cc', ja: 'ネイキッドスポーツ 300cc' },
    colorName: { en: 'Matte Metallic Gold', es: 'Dorado Metálico Mate', ja: 'マットメタリックゴールド' },
    description: {
      en: 'Assist slipper clutch, full LED lighting, and instant throttle snap.',
      es: 'Embrague antirrebote asistido, iluminación full LED y respuesta inmediata.',
      ja: 'スリッパークラッチとフルLED装備。アクセルオンで瞬時に加速する。',
    },
  },
  cbx250_twister_classic: {
    category: { en: 'Classic Street 250cc', es: 'Clásica Street 250cc', ja: 'クラシックストリート 250cc' },
    colorName: { en: 'Classic 2008 Canary Yellow', es: 'Amarillo Canario Clásico 2008', ja: '2008クラシックカナリアイエロー' },
    description: {
      en: 'The unmistakable 2000s exhaust roar that defined every Brazilian avenue.',
      es: 'El rugido inconfundible de los 2000 que marcó época en cada avenida del país.',
      ja: '2000年代の大通りを象徴する伝説の排気音。走り屋憧れのクラシックモデル。',
    },
  },
  cg125_bolinha_cartoon: {
    category: { en: 'Retro Classic 125cc', es: 'Clásica Retro 125cc', ja: 'レトロクラシック 125cc' },
    colorName: { en: 'Vibrant 1979 Retro Orange', es: 'Naranja Vibrante Retro 1979', ja: '1979レトロビビッドオレンジ' },
    description: {
      en: 'Round headlight, chrome tank, and pure heritage. Where Brazilian moto legends began.',
      es: 'Faro redondo, tanque cromado y pura historia. El inicio de la leyenda sobre dos ruedas.',
      ja: '丸目ライトとメッキタンク。ブラジル・バイク伝説の原点となった名車。',
    },
  },
  xre300_sahara: {
    category: { en: 'Adventure Rally 300cc', es: 'Adventure Rally 300cc', ja: 'アドベンチャーラリー 300cc' },
    colorName: { en: 'Sahara Rally Beige & Black', es: 'Beige Rally Sahara y Negro', ja: 'サハララリーベージュ＆ブラック' },
    description: {
      en: 'Return of the mythical Sahara badge. Tall windscreen, crash bars, ready for any expedition.',
      es: 'El regreso del mítico nombre Sahara. Parabrisas alto, defensas y lista para cualquier expedición.',
      ja: '伝説のサハラの名が復活。大型スクリーン＆エンジンガードで悪路を走破。',
    },
  },
  dominar400: {
    category: { en: 'Sport Touring 400cc', es: 'Sport Touring 400cc', ja: 'スポーツツアラー 400cc' },
    colorName: { en: 'Metallic Aurora Green', es: 'Verde Aurora Metálico', ja: 'メタリックオーロラグリーン' },
    description: {
      en: 'Factory-equipped with GPS mount, tall visor, engine guard, and inverted front forks.',
      es: 'Equipada de fábrica con soporte GPS, parabrisas alto, defensas y horquilla invertida.',
      ja: '倒立フォークやロングスクリーンを標準装備した長距離ツアラー。',
    },
  },
  mt03_abs: {
    category: { en: 'Hyper Naked 321cc', es: 'Hyper Naked 321cc', ja: 'ハイパーネイキッド 321cc' },
    colorName: { en: 'Storm Fluo & Cyan', es: 'Storm Fluo y Cian', ja: 'ストームフルオ＆シアン' },
    description: {
      en: 'Aggressive twin-cylinder predator twin eyes. Brutal launches and deep exhaust note.',
      es: 'Bicilíndrica agresiva con doble óptica depredadora. Aceleración brutal y sonido profundo.',
      ja: '二眼フェイスが睨みを利かせる二気筒マシン。怒涛の加速と迫力のサウンド。',
    },
  },
  rd350_viuva_negra: {
    category: { en: 'Classic 2-Stroke 350cc', es: 'Clásica 2T 350cc', ja: 'クラシック2スト 350cc' },
    colorName: { en: 'Pearl White & Red Speedblock', es: 'Blanco Perla y Speedblock Rojo', ja: 'パールホワイト＆レッドブロック' },
    description: {
      en: 'YPVS two-stroke rocket. The legendary street icon blasting 0–100 in under 5 seconds.',
      es: 'Motor dos tiempos con válvula YPVS. El cohete legendario que hace 0 a 100 en menos de 5s.',
      ja: 'YPVS搭載の2スト伝説「ブラックウィドウ」。5秒未満で100km/hへ到達する怪物。',
    },
  },
  cb650r_neo: {
    category: { en: 'Neo Sports 650cc', es: 'Neo Sports 650cc', ja: 'ネオスポーツ 650cc' },
    colorName: { en: 'Pearl Red & Nickel Bronze', es: 'Rojo Perlado y Bronce Níquel', ja: 'パールレッド＆ニッケルブロンズ' },
    description: {
      en: 'Inline-four engine with harp-shaped exhaust headers. Pure mechanical symphony on every rev.',
      es: 'Cuatro cilindros en línea con escape en forma de arpa. Sinfonía mecánica pura al acelerar.',
      ja: '直列4気筒が奏でる官能的な排気音。見た目も走りも芸術的なカフェレーサー。',
    },
  },
  custom_cromada_imperador: {
    category: { en: 'Chrome Custom 1000cc', es: 'Custom Cromada 1000cc', ja: 'フルクロームカスタム 1000cc' },
    colorName: { en: 'Pure Mirror Chrome & Sapphire', es: 'Cromo Espejo Puro y Zafiro', ja: 'ミラークローム＆サファイア' },
    description: {
      en: '100% mirror-chrome finish with handcrafted luxury details and unmatched street presence.',
      es: '100% bañada en cromo espejo con acabados artesanales de lujo y presencia incomparable.',
      ja: '全身鏡面クローム仕上げの至高の1000ccカスタム。圧倒的な存在感を放つ皇帝機。',
    },
  },
  custom_motoqueiro_fantasma: {
    category: { en: 'Hellfire Custom 666cc', es: 'Custom Fuego 666cc', ja: 'ヘルファイアカスタム 666cc' },
    colorName: { en: 'Hellfire Flames & Obsidian', es: 'Llamas del Infierno y Obsidiana', ja: '地獄の業火＆オブシディアン' },
    description: {
      en: 'Blazing wheels, infernal chassis chains, and pure fire roaring out of dual pipes.',
      es: 'Ruedas en llamas, cadena infernal en el chasis y fuego puro saliendo de los escapes.',
      ja: '燃え盛る車輪と地獄の鎖を纏い、マフラーから業火を噴くゴーストバイク。',
    },
  },
  custom_cyber_neon_br: {
    category: { en: 'Cyber Custom 500cc', es: 'Custom Cyber 500cc', ja: 'サイバーカスタム 500cc' },
    colorName: { en: 'Cyberpunk Hot Pink & Neon Cyan', es: 'Rosa Neón Cyberpunk y Cian', ja: 'サイバーピンク＆ネオンシアン' },
    description: {
      en: 'HD holographic dashboard, pulsing neon strips, and futuristic aero bodywork.',
      es: 'Tablero holográfico HD, tiras de neón vibrantes y aerodinámica futurista.',
      ja: 'ホログラムメーターと光るネオンラインを備えた未来型ターボバイク。',
    },
  },
  custom_grau_ouro_24k: {
    category: { en: 'Gold Custom 300cc', es: 'Custom Oro 300cc', ja: '24Kゴールドカスタム 300cc' },
    colorName: { en: 'Mirror 24K Gold & Royal Chrome', es: 'Oro 24K Espejo y Cromo Real', ja: '純金24K＆ロイヤルクローム' },
    description: {
      en: '24-karat gold-plated frame and custom polished pipe built for royal wheelies.',
      es: 'Chasis bañado en oro de 24 quilates y escape pulido para tirar caballitos con estilo real.',
      ja: '24金メッキフレームと特注マフラー。王者の品格でウィリーを決めろ。',
    },
  },
};

export const CARAMELO_TRANSLATIONS: Record<
  string,
  { name: LocalizedTriple; subtitle: LocalizedTriple; description: LocalizedTriple }
> = {
  caramelo_default: {
    name: { en: 'OG Caramelo', es: 'Caramelo Raíz', ja: '元祖カラメロ' },
    subtitle: { en: 'Hood Classic', es: 'Clásico del Barrio', ja: '下町の定番' },
    description: {
      en: 'Brazil’s beloved street legend! Chases down any motorcycle without ever getting tired.',
      es: '¡El patrimonio brasileño de las aceras! Persigue cualquier moto sin cansarse jamás.',
      ja: 'ブラジル中で愛される伝説の野良犬！どんなバイクも疲れ知らずで追い詰める。',
    },
  },
  caramelo_style: {
    name: { en: 'Swagger Caramelo', es: 'Caramelo Facha', ja: 'イケてるカラメロ' },
    subtitle: { en: 'Shades & Drip', es: 'Estilo y Gafas', ja: 'サングラス＆キメ顔' },
    description: {
      en: 'Fresh out of Tropical Village barber shop! Dodges buses in pure street style.',
      es: '¡Con el corte perfecto de Villa Tropical! Esquiva autobuses con puro estilo.',
      ja: 'キメキメのグラサン姿でバスも鮮やかにかわすお洒落ドッグ！',
    },
  },
  caramelo_praia: {
    name: { en: 'Beach Caramelo', es: 'Caramelo Playero', ja: 'ビーチ・カラメロ' },
    subtitle: { en: 'Sun & Boardwalk', es: 'Sol y Paseo Marítimo', ja: '太陽と海岸通り' },
    description: {
      en: 'Straight off Rio’s coastline! Light stride, blazing speed, and ocean breeze energy.',
      es: '¡Directo de la costa carioca! Paso ligero, veloz y lleno de ritmo.',
      ja: 'リオの海岸から駆けつけた軽快スプリンター！',
    },
  },
  caramelo_skin1: {
    name: { en: 'Golden Caramelo', es: 'Caramelo Dorado', ja: 'ゴールデン・カラメロ' },
    subtitle: { en: 'Golden Coat', es: 'Pelaje Dorado', ja: '黄金の毛並み' },
    description: {
      en: 'Dazzling golden sheen on the asphalt! A natural magnet for cash on the avenue.',
      es: '¡Brillo dorado reluciente en el asfalto! Imán natural de billetes en la avenida.',
      ja: 'アスファルトに眩しく輝く黄金の毛並み！お宝も引き寄せるスター犬。',
    },
  },
  caramelo_samurai: {
    name: { en: 'Samurai Caramelo', es: 'Caramelo Samurái', ja: 'サムライ・カラメロ' },
    subtitle: { en: 'Ninja Reflexes', es: 'Reflejos Ninja', ja: '忍者の反射神経' },
    description: {
      en: 'Laser-sharp forward focus! Slices through dense traffic with surgical precision.',
      es: '¡Concentración total hacia adelante! Corta el tráfico pesado con precisión quirúrgica.',
      ja: '研ぎ澄まされた集中力で大混雑の車列を切り裂く剣豪犬！',
    },
  },
  caramelo_novo1: {
    name: { en: 'Armored Beast Caramelo', es: 'Caramelo Bestia Blindada', ja: '重装甲ビースト・カラメロ' },
    subtitle: { en: 'Armor & Brutal Bite', es: 'Armadura y Mordida Brutal', ja: '重装甲＆強烈バイト' },
    description: {
      en: 'Heavy armor forged in local hood garages! Pure unstoppable power across all 3 lanes.',
      es: '¡Armadura pesada forjada en los talleres del barrio! Fuerza pura en los 3 carriles.',
      ja: '下町工房で鍛えた重装甲を纏い、全レーンをパワーで突破！',
    },
  },
  caramelo_cyber: {
    name: { en: 'Cyber Robo Caramelo', es: 'Caramelo Cyber Robot', ja: 'サイバーロボ・カラメロ' },
    subtitle: { en: 'Night Turbo & Drones', es: 'Turbo Nocturno y Drones', ja: '夜間ターボ＆ドローン' },
    description: {
      en: 'Built to shine beneath the stars and aurora lights in Tropical Village!',
      es: '¡Diseñado para brillar bajo las estrellas y la aurora boreal de Villa Tropical!',
      ja: 'オーロラの夜空にネオンが映える未来型サイバードッグ！',
    },
  },
  caramelo_skin2: {
    name: { en: 'Supreme Alpha Caramelo', es: 'Caramelo Alfa Supremo', ja: 'スプリームアルファ・カラメロ' },
    subtitle: { en: 'Village Legend', es: 'Leyenda del Barrio', ja: '下町の伝説リーダー' },
    description: {
      en: 'The undisputed pack leader! Explosive acceleration across all 3 tracks.',
      es: '¡El líder absoluto de la manada! Arranque explosivo en los 3 carriles.',
      ja: '群れを率いる絶対的アルファ！圧倒的加速で逃走を許さない。',
    },
  },
  caramelo_diabo: {
    name: { en: 'Devil Caramelo', es: 'Caramelo Demoníaco', ja: 'デビル・カラメロ' },
    subtitle: { en: 'Flame Guardian', es: 'Guardián de las Llamas', ja: '炎の守護魔' },
    description: {
      en: 'Caramelo’s fiery Extreme form! Crimson wings, horns, and top speed on the track.',
      es: '¡La forma flamígera de Caramelo en Modo Extremo! Cuernos, alas escarlatas y máxima velocidad.',
      ja: '炎の翼と角を持つ地獄の番犬形態！最高速でトラックを焼き尽くす。',
    },
  },
  caramelo_novo2: {
    name: { en: 'Mystic Phoenix Caramelo', es: 'Caramelo Fénix Místico', ja: 'ミスティックフェニックス' },
    subtitle: { en: 'Fire Wings Legend', es: 'Leyenda de Alas de Fuego', ja: '伝説の炎翼' },
    description: {
      en: 'Mythic spirit guarding Tropical Village nights! Lightning speed through every turn.',
      es: '¡Espíritu legendario que protege las noches de Villa Tropical! Velocidad de rayo en curvas.',
      ja: '街の夜を守る神秘の不死鳥スピリット。稲妻の如きスピード！',
    },
  },
  caramelo_super: {
    name: { en: 'Super Caramelo', es: 'Súper Caramelo', ja: 'スーパー・カラメロ' },
    subtitle: { en: 'Laser Vision & Cape', es: 'Visión Láser y Capa', ja: 'レーザーアイ＆マント' },
    description: {
      en: 'The ultimate hero of the Village! Doesn’t lunge on bite — blasts red eye lasers straight at targets!',
      es: '¡El héroe máximo del barrio! Dispara rayos láser rojos por los ojos directo al objetivo!',
      ja: '街の究極ヒーロー！噛みつきの代わりに目から赤いレーザービームを放つ！',
    },
  },
  caramelo_diabo_abissal: {
    name: { en: 'Abyssal Ember Caramelo', es: 'Caramelo Brasa Negra', ja: 'アビサルエンバー・カラメロ' },
    subtitle: { en: 'Obsidian & Dark Ash', es: 'Obsidiana y Ceniza Negra', ja: '黒曜石と闇の灰' },
    description: {
      en: 'Volcanic obsidian edition of Devil Caramelo, cloaked in dark ash particles and crimson fire.',
      es: 'Edición oscura en obsidiana volcánica envuelta en partículas negras de hollín y fuego carmesí.',
      ja: '火山黒曜石を纏った闇のデビル限定形態。紅蓮の炎と闇の粒子を放つ。',
    },
  },
};

export const MOTOBOY_TRANSLATIONS: Record<
  string,
  { name: LocalizedTriple; nickname: LocalizedTriple; badge: LocalizedTriple; description: LocalizedTriple }
> = {
  motoboy_1: {
    name: { en: 'Classic Rider', es: 'Piloto Clásico', ja: 'クラシックライダー' },
    nickname: { en: 'Delivery OG', es: 'Veterano de Entregas', ja: '下町のベテラン便' },
    badge: { en: 'CLASSIC', es: 'CLÁSICO', ja: 'クラシック' },
    description: {
      en: 'Steady posture and quick reflexes to carve through heavy Tropical Village traffic.',
      es: 'Postura firme y ágil para atravesar el tráfico pesado de Villa Tropical.',
      ja: '安定したライディングで下町の渋滞を素早く切り抜ける王道ライダー。',
    },
  },
  motoboy_2: {
    name: { en: 'Upbeat Rider', es: 'Piloto Buena Vibra', ja: 'ハイテンションライダー' },
    nickname: { en: 'King of Wheelies', es: 'Rey del Caballito', ja: 'ウィリーキング' },
    badge: { en: 'GOOD VIBES', es: 'BUENA ONDA', ja: '陽気' },
    description: {
      en: 'Pops wheelies down the avenue with a grin while grabbing every cash bill on the road.',
      es: 'Tira caballitos sonriendo por la avenida mientras recoge todos los billetes de la pista.',
      ja: '笑顔でウィリーを決めながら路上の紙幣を根こそぎ回収する陽気なライダー！',
    },
  },
  motoboy_3: {
    name: { en: 'Tactical Rider', es: 'Piloto Táctico', ja: 'タクティカルライダー' },
    nickname: { en: 'Lane Splitter', es: 'Maestro del Carril', ja: 'すり抜けマスター' },
    badge: { en: 'TACTICAL', es: 'TÁCTICO', ja: 'タクティカル' },
    description: {
      en: 'Surgical reflexes through tight corners and last-second traffic dodges.',
      es: 'Reflejos quirúrgicos en curvas cerradas y esquives de último segundo.',
      ja: '神業的な反射神経でギリギリのコーナーと車を華麗にかわす。',
    },
  },
  motoboy_4: {
    name: { en: 'Mandrake RJ', es: 'Mandrake RJ', ja: 'マンドレイクRJ' },
    nickname: { en: 'Wheelie Swag', es: 'Mandrake del Caballito', ja: 'ウィリーの風雲児' },
    badge: { en: 'MANDRAKE RJ', es: 'MANDRAKE RJ', ja: 'マンドレイク' },
    description: {
      en: 'Rio native tearing up the asphalt at full throttle with unmistakable street swagger!',
      es: '¡Nativo de Río acelerando fuerte por la pista con todo el estilo callejero!',
      ja: 'リオ生まれのストリートスタイルでアクセル全開の韋駄天ライダー！',
    },
  },
  motoboy_5: {
    name: { en: 'Hood Alien ET', es: 'Alien del Barrio', ja: '下町のエイリアン' },
    nickname: { en: 'UFO Wheelie Rider', es: 'OVNI del Caballito', ja: 'UFO随伴ライダー' },
    badge: { en: 'HOOD ALIEN', es: 'ALIEN BARRIO', ja: 'エイリアン' },
    description: {
      en: 'Streetwise alien popping wheelies with a mini UFO escorting right beside the bike!',
      es: '¡Extraterrestre del barrio tirando caballito escoltado por un mini OVNI!',
      ja: 'ミニUFOを従えてウィリーを決める宇宙からの最強デリバリー！',
    },
  },
  motoboy_6: {
    name: { en: 'Street Queen Rider', es: 'Pilota del Barrio', ja: 'ストリートクイーン' },
    nickname: { en: 'Fearless Wheelie', es: 'Brava del Caballito', ja: '無敵の女豹' },
    badge: { en: 'QUEEN', es: 'PILOTA', ja: 'クイーン' },
    description: {
      en: 'Stylish and fearless rider commanding the streets with pinpoint turns and pure flair!',
      es: '¡Pilota con estilo e intrépida dominando las calles con curvas precisas!',
      ja: '華麗で恐れ知らずの走りで街を制するスタイル抜群の女性ライダー！',
    },
  },
  motoboy_7: {
    name: { en: 'Catolino', es: 'Gatolino', ja: 'ガトリーノ' },
    nickname: { en: 'Catolino Wheelie', es: 'Gatolino del Caballito', ja: 'ウィリーキャット' },
    badge: { en: 'CATOLINO', es: 'GATOLINO', ja: 'ガトリーノ' },
    description: {
      en: 'Cool feline rider with an articulated tail swaying in the wind over the bike seat!',
      es: '¡Gatolino con cola articulada que ondea al viento sobre el asiento de la moto!',
      ja: '風に揺れる尻尾がキュート！猫耳ヘルメットで駆け抜ける看板ライダー。',
    },
  },
};

export function getLocalizedTrophy(
  trophy: { id: TrophyId; title: string; requirement: string; difficultyLabel: string; material: TrophyMaterialTier; category: TrophyCategory; tier: TrophyTier },
  lang: AppLanguage,
): { title: string; requirement: string; difficultyLabel: string; materialLabel: string; categoryLabel: string; tierLabel: string } {
  const trEntry = TROPHY_TRANSLATIONS[trophy.id];
  return {
    title: lang === 'pt' ? trophy.title : trEntry?.title[lang] ?? trophy.title,
    requirement: lang === 'pt' ? trophy.requirement : trEntry?.requirement[lang] ?? trophy.requirement,
    difficultyLabel: lang === 'pt' ? trophy.difficultyLabel : trEntry?.difficultyLabel[lang] ?? trophy.difficultyLabel,
    materialLabel: TROPHY_MATERIAL_LABELS[trophy.material][lang],
    categoryLabel: TROPHY_CATEGORY_LABELS[trophy.category][lang],
    tierLabel: TROPHY_TIER_LABELS[trophy.tier][lang],
  };
}

export function getLocalizedPower(
  power: { id: PowerUpId; name: string; shortLabel: string; badgeText: string; description: string },
  lang: AppLanguage,
): { name: string; shortLabel: string; badgeText: string; description: string } {
  if (lang === 'pt') {
    return { name: power.name, shortLabel: power.shortLabel, badgeText: power.badgeText, description: power.description };
  }
  const entry = POWER_TRANSLATIONS[power.id];
  return {
    name: entry?.name[lang] ?? power.name,
    shortLabel: entry?.shortLabel[lang] ?? power.shortLabel,
    badgeText: entry?.badgeText[lang] ?? power.badgeText,
    description: entry?.description[lang] ?? power.description,
  };
}

export function getLocalizedRank(
  rank: { id: RankTierId; name: string; subtitle: string },
  lang: AppLanguage,
): { name: string; subtitle: string } {
  if (lang === 'pt') return { name: rank.name, subtitle: rank.subtitle };
  const entry = RANK_TRANSLATIONS[rank.id];
  return {
    name: entry?.name[lang] ?? rank.name,
    subtitle: entry?.subtitle[lang] ?? rank.subtitle,
  };
}

export function getLocalizedMoto(
  moto: { id: string; category: string; colorName: string; description: string; rarity: 'Comum' | 'Rara' | 'Especial' | 'Lendária' | 'Mítica' },
  lang: AppLanguage,
): { category: string; colorName: string; description: string; rarityLabel: string } {
  if (lang === 'pt') {
    return { category: moto.category, colorName: moto.colorName, description: moto.description, rarityLabel: moto.rarity };
  }
  const entry = MOTO_TRANSLATIONS[moto.id];
  return {
    category: entry?.category[lang] ?? moto.category,
    colorName: entry?.colorName[lang] ?? moto.colorName,
    description: entry?.description[lang] ?? moto.description,
    rarityLabel: RARITY_LABELS[moto.rarity][lang],
  };
}

export function getLocalizedCaramelo(
  skin: { id: string; name: string; subtitle: string; description: string; rarity: 'Comum' | 'Especial' | 'Lendária' | 'Mítica' },
  lang: AppLanguage,
): { name: string; subtitle: string; description: string; rarityLabel: string } {
  if (lang === 'pt') {
    return { name: skin.name, subtitle: skin.subtitle, description: skin.description, rarityLabel: skin.rarity };
  }
  const entry = CARAMELO_TRANSLATIONS[skin.id];
  return {
    name: entry?.name[lang] ?? skin.name,
    subtitle: entry?.subtitle[lang] ?? skin.subtitle,
    description: entry?.description[lang] ?? skin.description,
    rarityLabel: RARITY_LABELS[skin.rarity][lang],
  };
}

export function getLocalizedMotoboy(
  char: { id: string; name: string; nickname: string; badge: string; description: string; rarity: 'Comum' | 'Especial' | 'Lendária' | 'Mítica' },
  lang: AppLanguage,
): { name: string; nickname: string; badge: string; description: string; rarityLabel: string } {
  if (lang === 'pt') {
    return { name: char.name, nickname: char.nickname, badge: char.badge, description: char.description, rarityLabel: char.rarity };
  }
  const entry = MOTOBOY_TRANSLATIONS[char.id];
  return {
    name: entry?.name[lang] ?? char.name,
    nickname: entry?.nickname[lang] ?? char.nickname,
    badge: entry?.badge[lang] ?? char.badge,
    description: entry?.description[lang] ?? char.description,
    rarityLabel: RARITY_LABELS[char.rarity][lang],
  };
}

const CRASH_REASON_EXACT_MAP: Record<string, LocalizedTriple> = {
  'MISSÃO CONCLUÍDA! PORTAL DO INFERNO FECHADO & ALMAS LIBERTADAS!': {
    en: 'MISSION COMPLETE! HELL PORTAL SEALED & SOULS FREED!',
    es: '¡MISIÓN CUMPLIDA! ¡PORTAL DEL INFIERNO CERRADO Y ALMAS LIBERADAS!',
    ja: 'ミッション完了！地獄のポータル封印＆魂を解放！',
  },
  'MISSÃO CONCLUÍDA! Todas as Pizzas Entregues!': {
    en: 'MISSION COMPLETE! All Pizzas Delivered!',
    es: '¡MISIÓN CUMPLIDA! ¡Todas las Pizzas Entregadas!',
    ja: 'ミッション完了！すべてのピザを配達した！',
  },
  'Atingido pela Erupção de Lava Infernal!': {
    en: 'Hit by Infernal Lava Eruption!',
    es: '¡Golpeado por la Erupción de Lava Infernal!',
    ja: '地獄の溶岩噴火に直撃した！',
  },
  'Bueiro Estourado na Pista': {
    en: 'Burst Manhole Water Jet on Track',
    es: 'Alcantarilla Reventada en la Pista',
    ja: '路上のマンホール水柱に直撃',
  },
  'Atingido pelo Raio Laser do Super Caramelo!': {
    en: 'Hit by Super Caramelo Laser Vision!',
    es: '¡Alcanzado por el Rayo Láser de Súper Caramelo!',
    ja: 'スーパー・カラメロのレーザー光線を受けた！',
  },
  'Atingido pela Baforada de Fogo do Caramelo do Mau!': {
    en: 'Hit by Devil Caramelo Fire Breath!',
    es: '¡Alcanzado por el Aliento de Fuego de Caramelo Demoníaco!',
    ja: 'デビル・カラメロの炎のブレスを受けた！',
  },
  'Mordida do Caramelo nas Costas!': {
    en: 'Bitten from behind by Caramelo!',
    es: '¡Mordida de Caramelo por la Espalda!',
    ja: '背後からカラメロに噛みつかれた！',
  },
  'DERROTA! O Motoboy cruzou a bandeira final e escapou!': {
    en: 'DEFEAT! The Motoboy crossed the finish flag and escaped!',
    es: '¡DERROTA! ¡El Motoboy cruzó la bandera final y escapó!',
    ja: '敗北！バイク便がゴール旗を越えて逃走した！',
  },
  'Mordida fatal! Caramelo derrubou o Motoboy!': {
    en: 'Final Bite! Caramelo caught the Motoboy!',
    es: '¡Mordida final! ¡Caramelo atrapó al Motoboy!',
    ja: 'とどめの一撃！カラメロがバイク便を捕獲！',
  },
  'VITÓRIA NO MODO INFINITO! Todos os Corações Mordidos!': {
    en: 'ENDLESS MODE VICTORY! All Hearts Bitten!',
    es: '¡VICTORIA EN MODO INFINITO! ¡Todos los Corazones Mordidos!',
    ja: 'エンドレスモード勝利！全ハート噛みつき達成！',
  },
  'VITÓRIA! Motoboy Capturado pelo Caramelo!': {
    en: 'VICTORY! Motoboy Captured by Caramelo!',
    es: '¡VICTORIA! ¡Motoboy Capturado por Caramelo!',
    ja: '勝利！カラメロがバイク便を捕獲した！',
  },
  'Fiat Uno Mille c/ Escada': {
    en: 'Fiat Uno w/ Roof Ladder',
    es: 'Fiat Uno c/ Escalera',
    ja: '梯子付きフィアット・ウノ',
  },
  'VW Fusca 1600 Clássico': {
    en: 'Classic VW Beetle 1600',
    es: 'VW Escarabajo 1600 Clásico',
    ja: 'クラシック VW ビートル 1600',
  },
  'VW Gol GTI Quadrado': {
    en: 'Boxy VW Gol GTI',
    es: 'VW Gol GTI Cuadrado',
    ja: 'スクエア VW ゴル GTI',
  },
  'Camaro Amarelo SS V8': {
    en: 'Yellow Camaro SS V8',
    es: 'Camaro Amarillo SS V8',
    ja: 'イエロー・カマロ SS V8',
  },
  'Fiat Strada Paredão': {
    en: 'Fiat Strada Sound Pickup',
    es: 'Fiat Strada Paredón',
    ja: 'フィアット・ストラーダ 爆音カー',
  },
  'Ônibus Urbano SPTrans': {
    en: 'City Transit Bus',
    es: 'Autobús Urbano',
    ja: '路線バス',
  },
  'Ônibus Escolar Amarelinho': {
    en: 'Yellow School Bus',
    es: 'Autobús Escolar Amarillo',
    ja: 'イエロー・スクールバス',
  },
  'Ônibus Double Decker Azul & Preto': {
    en: 'Blue & Black Double-Decker Bus',
    es: 'Autobús Doble Piso Azul y Negro',
    ja: '青黒2階建てバス',
  },
  'Ônibus Double Decker Expresso Vermelho': {
    en: 'Red Express Double-Decker Bus',
    es: 'Autobús Doble Piso Expreso Rojo',
    ja: 'レッドエクスプレス2階建てバス',
  },
  'Ônibus Executivo Rodoviário Ouro': {
    en: 'Gold Executive Coach Bus',
    es: 'Autobús Ejecutivo Dorado',
    ja: 'ゴールド大型高速バス',
  },
};

export function localizeCrashOrEndReason(rawReason: string | undefined | null, lang: AppLanguage): string {
  if (!rawReason) return '';
  if (lang === 'pt') return rawReason;
  const trimmed = rawReason.trim();
  const exact = CRASH_REASON_EXACT_MAP[trimmed];
  if (exact) return exact[lang];
  if (trimmed.includes('PORTAL DO INFERNO')) {
    return CRASH_REASON_EXACT_MAP['MISSÃO CONCLUÍDA! PORTAL DO INFERNO FECHADO & ALMAS LIBERTADAS!'][lang];
  }
  if (trimmed.includes('MISSÃO CONCLUÍDA')) {
    return CRASH_REASON_EXACT_MAP['MISSÃO CONCLUÍDA! Todas as Pizzas Entregues!'][lang];
  }
  return rawReason;
}
