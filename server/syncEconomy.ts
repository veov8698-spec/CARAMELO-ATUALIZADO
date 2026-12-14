import type { PrismaClient } from '@prisma/client';
import {
  DEFAULT_COIN_PACKAGES,
  DEFAULT_CUSTOM_COIN_BRL_VALUE,
  DEFAULT_MIN_CUSTOM_COINS,
} from '../src/data/currencyConfig';

/**
 * Garante que a tabela de configuração econômica e os pacotes iniciais de OssoCoins existam no banco
 * sem sobrescrever edições feitas pelo administrador Root.
 */
export async function ensureEconomyDefaults(prisma: PrismaClient): Promise<void> {
  const existingConfig = await prisma.economyConfig.findUnique({ where: { id: 'default' } });
  if (!existingConfig) {
    await prisma.economyConfig.create({
      data: {
        id: 'default',
        ossoCoinBrlValue: DEFAULT_CUSTOM_COIN_BRL_VALUE,
        minCustomCoins: DEFAULT_MIN_CUSTOM_COINS,
      },
    });
  }

  const pkgCount = await prisma.coinPackage.count();
  if (pkgCount === 0) {
    for (const pkg of DEFAULT_COIN_PACKAGES) {
      await prisma.coinPackage.create({
        data: {
          id: pkg.id,
          tag: pkg.tag,
          titulo: pkg.titulo,
          descricao: pkg.descricao,
          ossoCoins: pkg.ossoCoins,
          precoReais: pkg.precoReais,
          imagemUrl: pkg.imagemUrl,
          tagClass: pkg.tagClass,
          ordem: pkg.ordem,
          ativo: pkg.ativo,
        },
      });
    }
  }
}
