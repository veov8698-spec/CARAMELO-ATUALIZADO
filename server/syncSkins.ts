import { PrismaClient } from '@prisma/client';
import { INITIAL_SKINS } from '../src/data/initialData';

/**
 * Sincroniza (insere ou atualiza) as skins oficiais e seus preços em OssoCoins/R$ no banco via Prisma.
 */
export async function syncInitialSkins(prisma: PrismaClient): Promise<number> {
  for (const skin of INITIAL_SKINS) {
    const data = {
      nome: skin.nome,
      raridade: skin.tipo,
      precoMoedas: skin.precoMoedas,
      precoReais: skin.precoReais,
      isRealMoneyOnly: skin.isRealMoneyOnly,
      emPromocao: skin.emPromocao || false,
      descontoPercentual: skin.descontoPercentual ?? null,
      imagemUrl: skin.imagem,
      ativaLoja: skin.ativaLoja ?? true,
    };

    await prisma.skin.upsert({
      where: { id: skin.id },
      update: data,
      create: {
        id: skin.id,
        ...data,
      },
    });
  }
  return INITIAL_SKINS.length;
}
