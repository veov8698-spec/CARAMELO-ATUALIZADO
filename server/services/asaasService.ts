import { PrismaClient } from '@prisma/client';
import {
  DEFAULT_CUSTOM_COIN_BRL_VALUE,
  DEFAULT_MIN_CUSTOM_COINS,
} from '../../src/data/currencyConfig';

const prisma = new PrismaClient();

function getAsaasEnv(): 'sandbox' | 'production' {
  return process.env.ASAAS_ENV === 'production' ? 'production' : 'sandbox';
}

function getAsaasApiUrl(): string {
  return getAsaasEnv() === 'production'
    ? 'https://www.asaas.com/api/v3'
    : 'https://sandbox.asaas.com/api/v3';
}

function getAsaasApiKey(): string {
  return (process.env.ASAAS_API_KEY || '').trim();
}

function hasValidAsaasKey(key: string): boolean {
  return Boolean(key && key.length > 12 && !key.includes('...'));
}

function buildSandboxTestCpf(seedStr: string): string {
  // Gera um CPF sintaticamente válido (dígitos verificadores mod 11) para testes no Asaas Sandbox
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const baseDigits: number[] = [];
  let acc = hash || 123456789;
  for (let i = 0; i < 9; i++) {
    baseDigits.push((acc + i * 3) % 10);
    acc = Math.floor(acc / 7) + i + 1;
  }
  if (baseDigits.every((d) => d === baseDigits[0])) {
    baseDigits[8] = (baseDigits[8] + 1) % 10;
  }
  const calcCheck = (digits: number[]): number => {
    let sum = 0;
    const weightStart = digits.length + 1;
    for (let i = 0; i < digits.length; i++) {
      sum += digits[i] * (weightStart - i);
    }
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };
  const d1 = calcCheck(baseDigits);
  const d2 = calcCheck([...baseDigits, d1]);
  return [...baseDigits, d1, d2].join('');
}

function sanitizeCpfCnpj(raw?: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 || digits.length === 14) {
    if (/^(\d)\1+$/.test(digits)) return null;
    return digits;
  }
  return null;
}

export interface PixPaymentRequest {
  userId: string;
  amount: number;
  description: string;
  tipoItem: 'SKIN' | 'PACOTE_MOEDAS' | 'PASSE_TEMPORADA';
  itemId?: string;
  cpfCnpj?: string;
}

export class AsaasService {
  private getHeaders() {
    return {
      'Content-Type': 'application/json',
      access_token: getAsaasApiKey(),
    };
  }

  /**
   * Cria ou busca um cliente no Asaas
   */
  async getOrCreateCustomer(userId: string, name: string, email: string, cpfCnpj?: string): Promise<string> {
    const apiUrl = getAsaasApiUrl();
    const env = getAsaasEnv();
    const apiKey = getAsaasApiKey();
    const cleanCpf = sanitizeCpfCnpj(cpfCnpj);

    if (env === 'production' && !hasValidAsaasKey(apiKey)) {
      throw new Error('ASAAS_API_KEY de produção não configurada no servidor.');
    }

    const effectiveCpf = cleanCpf || (env === 'sandbox' ? buildSandboxTestCpf(userId || email) : null);

    try {
      const searchRes = await fetch(`${apiUrl}/customers?email=${encodeURIComponent(email)}`, {
        method: 'GET',
        headers: this.getHeaders(),
      });

      if (searchRes.ok) {
        const data = await searchRes.json();
        if (data.data && data.data.length > 0) {
          return data.data[0].id;
        }
      }

      if (env === 'production' && !effectiveCpf) {
        throw new Error('CPF ou CNPJ válido é obrigatório para gerar PIX em produção.');
      }

      const createRes = await fetch(`${apiUrl}/customers`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          name: name || 'Jogador Caramelo',
          email: email || `jogador_${Date.now()}@caramelomail.com`,
          ...(effectiveCpf ? { cpfCnpj: effectiveCpf } : {}),
          notificationDisabled: true,
        }),
      });

      if (!createRes.ok) {
        const err = await createRes.json().catch(() => ({}));
        if (env === 'production') {
          throw new Error(err?.errors?.[0]?.description || 'Falha ao cadastrar cliente no Asaas.');
        }
        console.warn('Aviso Asaas Sandbox Customer (fallback local sandbox):', err);
        return `cus_sandbox_mock_${Date.now()}`;
      }

      const newCustomer = await createRes.json();
      return newCustomer.id;
    } catch (error: any) {
      if (env === 'production') {
        throw error;
      }
      console.error('Erro ao conectar com API Asaas Sandbox Customer:', error);
      return `cus_sandbox_mock_${Date.now()}`;
    }
  }

  /**
   * Gera uma cobrança via PIX no Asaas com QR Code e Copia e Cola
   */
  async generatePixCharge(req: PixPaymentRequest) {
    const env = getAsaasEnv();
    const apiUrl = getAsaasApiUrl();
    const apiKey = getAsaasApiKey();

    if (env === 'production' && !hasValidAsaasKey(apiKey)) {
      throw new Error('Gateway Asaas em produção sem ASAAS_API_KEY válida configurada.');
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw new Error('Usuário não encontrado.');
    if (user.status === 'Banido') throw new Error('Conta banida não pode realizar compras.');

    let resolvedAmount = 0;
    let resolvedOssoCoins = 0;
    let resolvedItemId = (req.itemId || '').trim() || null;
    let resolvedDescription = req.description;

    if (req.tipoItem === 'PACOTE_MOEDAS') {
      const cfg = await prisma.economyConfig.findUnique({ where: { id: 'default' } });
      const rate = cfg?.ossoCoinBrlValue ?? DEFAULT_CUSTOM_COIN_BRL_VALUE;
      const minCustom = cfg?.minCustomCoins ?? DEFAULT_MIN_CUSTOM_COINS;

      if (resolvedItemId && resolvedItemId.startsWith('pkg-custom-')) {
        const customQty = parseInt(resolvedItemId.replace('pkg-custom-', ''), 10);
        if (!Number.isFinite(customQty) || customQty < minCustom || customQty > 1_000_000) {
          throw new Error(`Quantidade avulsa inválida (mínimo ${minCustom}, máximo 1.000.000 OssoCoins).`);
        }
        resolvedOssoCoins = customQty;
        resolvedAmount = Number((customQty * rate).toFixed(2));
        resolvedDescription = `Recarga Avulsa: ${customQty.toLocaleString('pt-BR')} OssoCoins`;
      } else if (resolvedItemId) {
        const pkg = await prisma.coinPackage.findUnique({ where: { id: resolvedItemId } });
        if (!pkg || !pkg.ativo) {
          throw new Error('Pacote de OssoCoins não encontrado ou inativo.');
        }
        resolvedOssoCoins = pkg.ossoCoins;
        resolvedAmount = Number(pkg.precoReais);
        resolvedDescription = pkg.titulo;
      } else {
        throw new Error('Identificador do pacote de OssoCoins é obrigatório.');
      }
    } else if (req.tipoItem === 'SKIN') {
      if (!resolvedItemId) {
        throw new Error('ID da skin é obrigatório para pagamento via PIX.');
      }
      const skin = await prisma.skin.findUnique({ where: { id: resolvedItemId } });
      if (!skin || !skin.ativaLoja) {
        throw new Error('Skin não encontrada ou indisponível na loja.');
      }
      if (!skin.precoReais || skin.precoReais <= 0) {
        throw new Error('Esta skin não está configurada para compra em Reais (PIX).');
      }
      let finalBrl = Number(skin.precoReais);
      if (skin.emPromocao && skin.descontoPercentual && skin.descontoPercentual > 0 && skin.descontoPercentual < 100) {
        finalBrl = Number((finalBrl * (1 - skin.descontoPercentual / 100)).toFixed(2));
      }
      resolvedAmount = Math.max(0.5, Number(finalBrl.toFixed(2)));
      resolvedDescription = `Skin: ${skin.nome}`;
    } else if (req.tipoItem === 'PASSE_TEMPORADA') {
      const clientAmt = Number(req.amount);
      if (!Number.isFinite(clientAmt) || clientAmt < 0.5 || clientAmt > 5000) {
        throw new Error('Valor inválido para pagamento PIX.');
      }
      resolvedAmount = Number(clientAmt.toFixed(2));
    } else {
      throw new Error('Tipo de item inválido.');
    }

    if (!Number.isFinite(resolvedAmount) || resolvedAmount < 0.5) {
      throw new Error('Valor mínimo de cobrança PIX é R$ 0,50.');
    }

    const customerId = await this.getOrCreateCustomer(user.id, user.nickname, user.email, req.cpfCnpj);

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 1);

    try {
      const isMockCustomer = customerId.startsWith('cus_sandbox_mock_');
      let chargeResOk = false;
      let chargeData: any = {};

      if (!isMockCustomer && hasValidAsaasKey(apiKey)) {
        const chargeRes = await fetch(`${apiUrl}/payments`, {
          method: 'POST',
          headers: this.getHeaders(),
          body: JSON.stringify({
            customer: customerId,
            billingType: 'PIX',
            value: resolvedAmount,
            dueDate: dueDate.toISOString().split('T')[0],
            description: resolvedDescription,
            externalReference: user.id,
          }),
        });

        if (chargeRes.ok) {
          chargeResOk = true;
          chargeData = await chargeRes.json();
        } else {
          const errBody = await chargeRes.json().catch(() => ({}));
          if (env === 'production') {
            throw new Error(errBody?.errors?.[0]?.description || 'Asaas recusou a geração da cobrança PIX.');
          }
          console.warn('Asaas Sandbox recusou cobrança, usando simulador local de sandbox:', errBody);
        }
      } else if (env === 'production') {
        throw new Error('Cliente ou chave Asaas inválida em produção.');
      }

      if (!chargeResOk) {
        if (env === 'production') {
          throw new Error('Não foi possível criar cobrança PIX no Asaas.');
        }
        chargeData = {
          id: `pay_sandbox_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          status: 'PENDING',
          value: resolvedAmount,
        };
      }

      const paymentId = String(chargeData.id);
      let pixCopyPaste = '';
      let qrCodeImage = '';

      if (chargeResOk) {
        const qrRes = await fetch(`${apiUrl}/payments/${paymentId}/pixQrCode`, {
          method: 'GET',
          headers: this.getHeaders(),
        });

        if (qrRes.ok) {
          const qrData = await qrRes.json();
          pixCopyPaste = qrData.payload || '';
          qrCodeImage = qrData.encodedImage ? `data:image/png;base64,${qrData.encodedImage}` : '';
        } else if (env === 'production') {
          throw new Error('Asaas não retornou o QR Code PIX da cobrança.');
        }
      }

      if (!pixCopyPaste && env === 'sandbox') {
        pixCopyPaste = `00020126580014BR.GOV.BCB.PIX0136123e4567-e89b-12d3-a456-4266141740005204000053039865405${resolvedAmount.toFixed(2)}5802BR5913Caramelo Run6009SAO PAULO62070503***6304E2CA`;
      }

      const transaction = await prisma.transaction.create({
        data: {
          playerId: user.id,
          nickname: user.nickname,
          itemComprado: resolvedDescription,
          tipoItem: req.tipoItem,
          itemId: resolvedItemId,
          valorBrl: resolvedAmount,
          valorOssoCoins: resolvedOssoCoins,
          metodo: 'PIX',
          status: 'Pendente',
          asaasPaymentId: paymentId,
          pixCopiaECola: pixCopyPaste,
          pixQrCodeBase64: qrCodeImage,
        },
      });

      return {
        success: true,
        transactionId: transaction.id,
        asaasPaymentId: paymentId,
        valorBrl: resolvedAmount,
        pixCopiaECola: pixCopyPaste,
        pixQrCodeBase64: qrCodeImage,
        vencimento: dueDate.toISOString(),
        isSandbox: env === 'sandbox',
      };
    } catch (error: any) {
      console.error('Erro na integração Asaas PIX:', error);
      throw new Error(`Falha ao gerar PIX no Asaas: ${error?.message || 'Erro de conexão'}`);
    }
  }

  /**
   * Gera cobrança PIX no Asaas para recarga de crédito de Anunciante (Ads)
   */
  async generateAdCreditPixCharge(req: {
    companyId: string;
    amount: number;
    description: string;
    cpfCnpj?: string;
  }) {
    const env = getAsaasEnv();
    const apiUrl = getAsaasApiUrl();
    const apiKey = getAsaasApiKey();

    if (env === 'production' && !hasValidAsaasKey(apiKey)) {
      throw new Error('Gateway Asaas em produção sem ASAAS_API_KEY válida configurada.');
    }

    const company = await prisma.adCompany.findUnique({ where: { id: req.companyId } });
    if (!company) throw new Error('Empresa anunciante não encontrada.');

    const resolvedAmount = Number(Number(req.amount).toFixed(2));
    if (!Number.isFinite(resolvedAmount) || resolvedAmount < 5 || resolvedAmount > 50000) {
      throw new Error('Valor inválido para recarga de anúncio (mínimo R$ 5,00).');
    }

    const customerId = await this.getOrCreateCustomer(
      company.id,
      company.companyName,
      company.email,
      req.cpfCnpj || company.cnpj,
    );

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 1);

    const isMockCustomer = customerId.startsWith('cus_sandbox_mock_');
    let chargeResOk = false;
    let chargeData: any = {};

    if (!isMockCustomer && hasValidAsaasKey(apiKey)) {
      const chargeRes = await fetch(`${apiUrl}/payments`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          customer: customerId,
          billingType: 'PIX',
          value: resolvedAmount,
          dueDate: dueDate.toISOString().split('T')[0],
          description: req.description || `Crédito Caramelo Ads - ${company.companyName}`,
          externalReference: `ad_${company.id}`,
        }),
      });
      if (chargeRes.ok) {
        chargeResOk = true;
        chargeData = await chargeRes.json();
      } else if (env === 'production') {
        const errBody = await chargeRes.json().catch(() => ({}));
        throw new Error(errBody?.errors?.[0]?.description || 'Asaas recusou cobrança PIX.');
      }
    } else if (env === 'production') {
      throw new Error('Cliente ou chave Asaas inválida em produção.');
    }

    if (!chargeResOk) {
      chargeData = {
        id: `pay_sandbox_ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        status: 'PENDING',
        value: resolvedAmount,
      };
    }

    const paymentId = String(chargeData.id);
    let pixCopyPaste = '';
    let qrCodeImage = '';

    if (chargeResOk) {
      const qrRes = await fetch(`${apiUrl}/payments/${paymentId}/pixQrCode`, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      if (qrRes.ok) {
        const qrData = await qrRes.json();
        pixCopyPaste = qrData.payload || '';
        qrCodeImage = qrData.encodedImage ? `data:image/png;base64,${qrData.encodedImage}` : '';
      }
    }

    if (!pixCopyPaste && env === 'sandbox') {
      pixCopyPaste = `00020126580014BR.GOV.BCB.PIX0136123e4567-e89b-12d3-a456-4266141740005204000053039865405${resolvedAmount.toFixed(2)}5802BR5913Caramelo Ads6009SAO PAULO62070503***6304E2CA`;
    }

    const tx = await prisma.transaction.create({
      data: {
        playerId: company.id,
        nickname: company.companyName,
        itemComprado: req.description || `Crédito Caramelo Ads (R$ ${resolvedAmount.toFixed(2)})`,
        tipoItem: 'AD_CREDIT',
        itemId: company.id,
        valorBrl: resolvedAmount,
        valorOssoCoins: 0,
        metodo: 'PIX',
        status: 'Pendente',
        asaasPaymentId: paymentId,
        pixCopiaECola: pixCopyPaste,
        pixQrCodeBase64: qrCodeImage,
      },
    });

    return {
      success: true,
      transactionId: tx.id,
      asaasPaymentId: paymentId,
      valorBrl: resolvedAmount,
      pixCopiaECola: pixCopyPaste,
      pixQrCodeBase64: qrCodeImage,
      vencimento: dueDate.toISOString(),
      isSandbox: env === 'sandbox',
    };
  }

  async syncPaymentStatusFromAsaas(paymentId: string): Promise<void> {
    if (!paymentId || paymentId.startsWith('pay_sandbox_')) return;
    const apiKey = getAsaasApiKey();
    if (!hasValidAsaasKey(apiKey)) return;
    try {
      const res = await fetch(`${getAsaasApiUrl()}/payments/${encodeURIComponent(paymentId)}`, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.status === 'RECEIVED' || data?.status === 'CONFIRMED') {
        await this.handleWebhookEvent('PAYMENT_RECEIVED', { id: paymentId, value: data.value });
      }
    } catch {
      // Ignora erro de rede no polling
    }
  }

  /**
   * Processa Webhook do Asaas para confirmação automática de pagamento (atômico e idempotente)
   */
  async handleWebhookEvent(event: string, payment: any) {
    console.log(`🔔 Webhook Asaas Recebido [${event}]: PaymentId=${payment?.id}`);

    if (event !== 'PAYMENT_RECEIVED' && event !== 'PAYMENT_CONFIRMED') {
      return;
    }

    const paymentId = payment?.id ? String(payment.id) : '';
    if (!paymentId) return;

    await prisma.$transaction(async (db) => {
      const tx = await db.transaction.findFirst({
        where: { asaasPaymentId: paymentId },
      });

      if (!tx || tx.status === 'Aprovado') {
        return;
      }

      if (payment?.value !== undefined && Number.isFinite(Number(payment.value))) {
        if (Number(payment.value) + 0.01 < Number(tx.valorBrl)) {
          console.warn(`⚠️ Webhook Asaas com valor menor que o esperado (${payment.value} < ${tx.valorBrl}) para ${paymentId}`);
          return;
        }
      }

      // Atualização atômica condicional para impedir crédito duplicado em webhooks simultâneos
      const claimed = await db.transaction.updateMany({
        where: { id: tx.id, status: { not: 'Aprovado' } },
        data: { status: 'Aprovado' },
      });

      if (claimed.count === 0) {
        return;
      }

      if (tx.tipoItem === 'AD_CREDIT') {
        const companyId = tx.itemId || tx.playerId;
        await db.adCompany.updateMany({
          where: { id: companyId },
          data: { creditBalance: { increment: Number(tx.valorBrl) } },
        });
        await db.adCampaign.updateMany({
          where: { companyId, status: { in: ['Pendente', 'Esgotada'] } },
          data: { status: 'Ativa' },
        });
        console.log(`✅ Crédito Ads R$ ${Number(tx.valorBrl).toFixed(2)} liberado para empresa ${companyId}`);
        return;
      }

      const user = await db.user.findUnique({ where: { id: tx.playerId } });
      if (!user) return;

      if (tx.tipoItem === 'PACOTE_MOEDAS' && tx.valorOssoCoins > 0) {
        await db.user.update({
          where: { id: user.id },
          data: { ossoCoins: { increment: tx.valorOssoCoins } },
        });
        console.log(`✅ ${tx.valorOssoCoins} OssoCoins creditados via Asaas PIX para @${user.nickname}!`);
      } else if (tx.tipoItem === 'SKIN') {
        let inventory: string[] = [];
        try {
          const parsed = JSON.parse(user.inventarioSkins);
          inventory = Array.isArray(parsed) ? parsed : ['skin-tradicional'];
        } catch {
          inventory = ['skin-tradicional'];
        }

        let resolvedSkinId = (tx.itemId || '').trim();
        if (!resolvedSkinId) {
          const cleanName = tx.itemComprado.replace(/^[^:]+:\s*/i, '').trim();
          const foundSkin = await db.skin.findFirst({
            where: { OR: [{ id: cleanName }, { nome: cleanName }] },
          });
          resolvedSkinId = foundSkin?.id || cleanName;
        }

        if (resolvedSkinId && !inventory.includes(resolvedSkinId)) {
          inventory.push(resolvedSkinId);
          await db.user.update({
            where: { id: user.id },
            data: { inventarioSkins: JSON.stringify(inventory) },
          });
        }
        console.log(`✅ Skin unlock (${resolvedSkinId}) via Asaas PIX para @${user.nickname}!`);
      }
    });
  }
}

export const asaasService = new AsaasService();
