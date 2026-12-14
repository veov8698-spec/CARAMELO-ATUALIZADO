/**
 * Cotação oficial padrão e estrutura dos pacotes de OssoCoins.
 * 1 OssoCoin = R$ 0,50 (referência base de skins) e cotação avulsa configurável no Admin.
 */
export const OSSO_COIN_BRL_VALUE = 0.002;
export const OSSO_COINS_PER_BRL = 1 / OSSO_COIN_BRL_VALUE;
export const DEFAULT_CUSTOM_COIN_BRL_VALUE = 0.002;
export const DEFAULT_MIN_CUSTOM_COINS = 500;

export interface CoinPackageSpec {
  id: string;
  tag: string;
  titulo: string;
  descricao: string;
  ossoCoins: number;
  precoReais: number;
  imagemUrl: string;
  tagClass: string;
  ordem: number;
  ativo: boolean;
}

export interface EconomySettings {
  ossoCoinBrlValue: number;
  minCustomCoins: number;
  packages: CoinPackageSpec[];
}

export const DEFAULT_COIN_PACKAGES: readonly CoinPackageSpec[] = [
  {
    id: 'pkg-5000',
    tag: 'MAIS POPULAR',
    titulo: 'Pacote 5.000 OssoCoins',
    descricao: 'Ideal para garantir suas primeiras skins estilizadas na loja.',
    ossoCoins: 5000,
    precoReais: 7.9,
    imagemUrl: '/images/coins/coin_stack_10.png',
    tagClass: 'bg-amber-400 text-stone-950',
    ordem: 1,
    ativo: true,
  },
  {
    id: 'pkg-15000',
    tag: 'MELHOR OFERTA',
    titulo: 'Pacote 15.000 OssoCoins',
    descricao: 'Bônus extra para desbloquear modelos raros e equipar na hora!',
    ossoCoins: 15000,
    precoReais: 19.9,
    imagemUrl: '/images/coins/coin_stack_100.png',
    tagClass: 'bg-red-600 text-white',
    ordem: 2,
    ativo: true,
  },
  {
    id: 'pkg-50000',
    tag: 'ECONOMIA TOTAL',
    titulo: 'Pacote 50.000 OssoCoins',
    descricao: 'Pacote definitivo para colecionar até as versões míticas!',
    ossoCoins: 50000,
    precoReais: 49.9,
    imagemUrl: '/images/coins/coin_stack_200.png',
    tagClass: 'bg-purple-600 text-white',
    ordem: 3,
    ativo: true,
  },
];

/** Converte um valor em Reais (BRL) para OssoCoins inteiros. */
export function brlToOssoCoins(amountBrl: number, rateBrl = OSSO_COIN_BRL_VALUE): number {
  if (!Number.isFinite(amountBrl) || amountBrl <= 0 || !Number.isFinite(rateBrl) || rateBrl <= 0) {
    return 0;
  }
  return Math.max(0, Math.round(amountBrl / rateBrl));
}

/** Converte uma quantidade de OssoCoins para seu valor equivalente em Reais (BRL). */
export function ossoCoinsToBrl(coins: number, rateBrl = OSSO_COIN_BRL_VALUE): number {
  if (!Number.isFinite(coins) || coins <= 0 || !Number.isFinite(rateBrl) || rateBrl <= 0) {
    return 0;
  }
  return Number((coins * rateBrl).toFixed(2));
}

/** Formata um valor numérico em Reais (ex.: "R$ 7,90" ou "R$ 0,002"). */
export function formatBrl(amountBrl: number): string {
  const needsThreeDecimals = amountBrl > 0 && amountBrl < 0.05 && Math.round(amountBrl * 100) !== amountBrl * 100;
  return `R$ ${amountBrl.toLocaleString('pt-BR', {
    minimumFractionDigits: needsThreeDecimals ? 3 : 2,
    maximumFractionDigits: needsThreeDecimals ? 3 : 2,
  })}`;
}
