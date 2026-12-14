import React, { useState } from 'react';
import { RARITY_LABELS, getLocalizedStoreSkin, useI18n } from '../../i18n';
import { Edit, Plus, Sparkles, ShoppingBag, Tag, Check, X, Coins, DollarSign } from 'lucide-react';
import { storage } from '../../services/storageService';
import { sound } from '../../services/soundEffects';
import { API_BASE_URL, apiService } from '../../services/apiService';
import { Skin, SkinRarity } from '../../types';
import { CarameloAvatar } from '../common/CarameloAvatar';
import {
  brlToOssoCoins,
  formatBrl,
  OSSO_COIN_BRL_VALUE,
  type CoinPackageSpec,
  type EconomySettings,
} from '../../data/currencyConfig';

export const EconomyTab: React.FC = () => {
  const { lang, intlLocale, tr } = useI18n();
  const [editingSkin, setEditingSkin] = useState<Skin | null>(null);
  const [showNewSkinModal, setShowNewSkinModal] = useState(false);
  const [skins, setSkins] = useState<Skin[]>([]);
  const [economy, setEconomy] = useState<EconomySettings>(() => storage.getEconomySettings());
  const [rateInput, setRateInput] = useState<string>(() =>
    String(storage.getEconomySettings().ossoCoinBrlValue),
  );
  const [minCustomInput, setMinCustomInput] = useState<number>(() =>
    storage.getEconomySettings().minCustomCoins,
  );
  const [pkgNotice, setPkgNotice] = useState<string | null>(null);
  const [editingPkg, setEditingPkg] = useState<CoinPackageSpec | null>(null);
  const [pkgTag, setPkgTag] = useState('');
  const [pkgTitulo, setPkgTitulo] = useState('');
  const [pkgDescricao, setPkgDescricao] = useState('');
  const [pkgCoins, setPkgCoins] = useState(5000);
  const [pkgPrice, setPkgPrice] = useState(9.9);
  const [pkgAtivo, setPkgAtivo] = useState(true);

  React.useEffect(() => {
    apiService.fetchWithAuth(`${API_BASE_URL}/admin/skins`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => { if (Array.isArray(data)) setSkins(data); })
      .catch(err => console.error(err));

    storage.syncEconomySettingsFromServer().then((synced) => {
      if (synced) {
        setEconomy(synced);
        setRateInput(String(synced.ossoCoinBrlValue));
        setMinCustomInput(synced.minCustomCoins);
      }
    });
  }, []);

  const flashPkgNotice = (msg: string) => {
    setPkgNotice(msg);
    setTimeout(() => setPkgNotice(null), 3500);
  };

  const openEditPackageModal = (pkg: CoinPackageSpec) => {
    sound.playClick();
    setEditingPkg(pkg);
    setPkgTag(pkg.tag);
    setPkgTitulo(pkg.titulo);
    setPkgDescricao(pkg.descricao);
    setPkgCoins(pkg.ossoCoins);
    setPkgPrice(pkg.precoReais);
    setPkgAtivo(pkg.ativo);
  };

  const saveCustomRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRate = Number(String(rateInput).replace(',', '.'));
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) return;
    try {
      const res = await apiService.fetchWithAuth(`${API_BASE_URL}/admin/economy/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ossoCoinBrlValue: parsedRate,
          minCustomCoins: Number(minCustomInput) || 100,
        }),
      });
      if (!res.ok) return;
      const updated = await res.json();
      const nextEco: EconomySettings = {
        ...economy,
        ossoCoinBrlValue: updated.ossoCoinBrlValue,
        minCustomCoins: updated.minCustomCoins,
      };
      setEconomy(nextEco);
      storage.updateEconomySettingsLocal(nextEco);
      sound.playWin();
      flashPkgNotice('✅ Cotação da compra avulsa atualizada na Loja!');
    } catch (err) {
      console.error(err);
    }
  };

  const savePackageChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkg) return;
    try {
      const res = await apiService.fetchWithAuth(
        `${API_BASE_URL}/admin/economy/packages/${editingPkg.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tag: pkgTag,
            titulo: pkgTitulo,
            descricao: pkgDescricao,
            ossoCoins: Number(pkgCoins),
            precoReais: Number(pkgPrice),
            ativo: pkgAtivo,
          }),
        },
      );
      if (!res.ok) return;
      const updatedPkg: CoinPackageSpec = await res.json();
      const nextPackages = economy.packages.map((p) =>
        p.id === updatedPkg.id ? updatedPkg : p,
      );
      setEconomy((prev) => ({ ...prev, packages: nextPackages }));
      storage.updateEconomySettingsLocal({ packages: nextPackages });
      setEditingPkg(null);
      sound.playWin();
      flashPkgNotice(`✅ ${updatedPkg.titulo} salvo e publicado na Loja!`);
    } catch (err) {
      console.error(err);
    }
  };

  // Edit form state
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<SkinRarity>('Comum');
  const [precoMoedas, setPrecoMoedas] = useState(0);
  const [precoReais, setPrecoReais] = useState(0);
  const [isRealMoneyOnly, setIsRealMoneyOnly] = useState(false);
  const [ativaLoja, setAtivaLoja] = useState(true);
  const [emPromocao, setEmPromocao] = useState(false);
  const [descontoPercentual, setDescontoPercentual] = useState(0);

  const openEditModal = (skin: Skin) => {
    sound.playClick();
    setEditingSkin(skin);
    setNome(skin.nome);
    setTipo(skin.tipo);
    setPrecoMoedas(skin.precoMoedas);
    setPrecoReais(skin.precoReais);
    setIsRealMoneyOnly(skin.isRealMoneyOnly);
    setAtivaLoja(skin.ativaLoja ?? true);
    setEmPromocao(!!skin.emPromocao);
    setDescontoPercentual(skin.descontoPercentual || 0);
  };

  const saveSkinChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSkin) return;

    sound.playWin();
    
    const updatedSkin = {
      ...editingSkin,
      nome,
      tipo,
      precoMoedas: Number(precoMoedas),
      precoReais: Number(precoReais),
      isRealMoneyOnly,
      ativaLoja,
      emPromocao,
      descontoPercentual: Number(descontoPercentual),
    };

    try {
      const res = await apiService.fetchWithAuth(`${API_BASE_URL}/admin/skins/${editingSkin.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedSkin)
      });
      if (!res.ok) return;
      
      setSkins(prev => prev.map(s => s.id === editingSkin.id ? updatedSkin : s));
      setEditingSkin(null);
      void storage.syncSkinsFromServer();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateNewSkin = async () => {
    sound.playWin();
    const newId = `skin-custom-${Date.now()}`;
    const newSkin: Skin = {
      id: newId,
      nome: tr('Caramelo Chave da Quebrada'),
      tipo: 'Especial',
      descricao: tr('Nova skin criada via LiveOps Control Panel.'),
      precoMoedas: brlToOssoCoins(2.50),
      precoReais: 2.50,
      isRealMoneyOnly: false,
      imagem: '🐾🐕',
      corPrimaria: '#7C2D12',
      corSecundaria: '#F59E0B',
      acessorios: {
        oculos: true,
        tipoOculos: 'juliete',
        chapeu: 'bone',
        coleira: 'dourada',
        brilho: true,
      },
      ativaLoja: true,
      emPromocao: true,
      descontoPercentual: 10,
    };
    storage.addSkin(newSkin);
    setSkins(prev => [...prev, newSkin]);
    try {
      await apiService.fetchWithAuth(`${API_BASE_URL}/admin/skins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSkin),
      });
      void storage.syncSkinsFromServer();
    } catch (err) {
      console.error(err);
    }
    setShowNewSkinModal(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Top Banner — Pacotes de OssoCoins & Cotação PIX */}
      <div className="bg-stone-900 border border-emerald-700/50 p-5 rounded-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-stone-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-emerald-400 font-fun flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-400" /> {tr('PACOTES DE OSSOCOINS & COTAÇÃO PIX')}
            </h3>
            <p className="text-xs text-stone-400 mt-1">
              {tr('Edite os valores em R$, quantidades de OssoCoins e a cotação da compra avulsa exibidos na Loja.')}
            </p>
          </div>
          {pkgNotice && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-500/60 text-emerald-300 text-xs font-bold">
              {pkgNotice}
            </span>
          )}
        </div>

        {/* Editor da Cotação Avulsa */}
        <form
          onSubmit={saveCustomRate}
          className="bg-stone-950/70 border border-stone-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-bold text-stone-300 mb-1">
                {tr('Valor de 1 OssoCoin na Compra Avulsa (R$)')}
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono font-bold"
              />
              <span className="text-[10px] text-stone-400 mt-1 block">
                1.000 OssoCoins = {formatBrl((Number(rateInput) || 0) * 1000)}
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-300 mb-1">
                {tr('Quantidade mínima avulsa (OssoCoins)')}
              </label>
              <input
                type="number"
                min="1"
                value={minCustomInput}
                onChange={(e) => setMinCustomInput(Number(e.target.value))}
                className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono font-bold"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer font-fun"
          >
            <DollarSign className="w-4 h-4" /> {tr('Salvar Cotação')}
          </button>
        </form>

        {/* Grid dos Pacotes Editáveis */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {economy.packages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-stone-950/80 border border-stone-800 rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-[10px] font-black text-amber-300 uppercase">
                    {pkg.tag}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      pkg.ativo
                        ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700'
                        : 'bg-stone-800 text-stone-400 border border-stone-700'
                    }`}
                  >
                    {pkg.ativo ? tr('Ativo') : tr('Oculto')}
                  </span>
                </div>
                <div className="text-base font-black text-amber-300 font-mono">
                  {pkg.ossoCoins.toLocaleString(intlLocale)} OssoCoins
                </div>
                <div className="text-xs text-stone-400 line-clamp-2">{pkg.descricao}</div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-stone-800">
                <div>
                  <span className="text-sm font-black text-emerald-400 font-mono block">
                    {formatBrl(pkg.precoReais)}
                  </span>
                  <span className="text-[10px] text-stone-500 font-mono">
                    {pkg.id}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openEditPackageModal(pkg)}
                  className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5" /> {tr('Editar')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Banner — Skins */}
      <div className="bg-stone-900 border border-stone-800 p-5 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-amber-400 font-fun flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-amber-500" /> {tr('ECONOMIA DO GAME (LIVE OPS)')}
          </h3>
          <p className="text-xs text-stone-400 mt-1">
            {tr('Altere dinamicamente os valores das skins do Caramelo em Moedas virtuais (OssoCoins) e Reais (R$).')}
          </p>
        </div>

        <button
          onClick={() => setShowNewSkinModal(true)}
          className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg cursor-pointer transition-all active:scale-95 font-fun"
        >
          <Plus className="w-4 h-4" /> {tr('CRIAR NOVA SKIN')}
        </button>
      </div>

      {/* Skins Catalog Table */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs md:text-sm">
            <thead>
              <tr className="bg-stone-950/80 border-b border-stone-800 text-stone-400 uppercase tracking-wider text-[11px] font-bold">
                <th className="py-3.5 px-4">{tr('Avatar / Skin')}</th>
                <th className="py-3.5 px-4">{tr('Raridade')}</th>
                <th className="py-3.5 px-4">{tr('Preço OssoCoins')}</th>
                <th className="py-3.5 px-4">{tr('Preço Reais (R$)')}</th>
                <th className="py-3.5 px-4">{tr('Status Loja')}</th>
                <th className="py-3.5 px-4 text-right">{tr('Ação')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 text-stone-300">
              {skins.map((skin) => {
                const localizedSkin = getLocalizedStoreSkin(skin.id, skin.nome, skin.descricao, lang);
                return (
                <tr key={skin.id} className="hover:bg-stone-800/40 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="p-1 bg-stone-800/80 rounded-xl border border-stone-700/60">
                        <CarameloAvatar skin={skin} size="sm" isAnimated={false} />
                      </div>
                      <div>
                        <div className="font-bold text-stone-100 flex items-center gap-2">
                          <span>{localizedSkin.nome}</span>
                          {skin.emPromocao && (
                            <span className="text-[10px] bg-red-950 text-red-300 border border-red-800 px-1.5 py-0.5 rounded-full font-bold flex items-center gap-0.5">
                              <Tag className="w-2.5 h-2.5" /> -{skin.descontoPercentual}%
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-400 line-clamp-1">{localizedSkin.descricao}</div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border inline-block ${
                        skin.tipo === 'Lendária'
                          ? 'bg-amber-950/60 border-amber-800 text-amber-300'
                          : skin.tipo === 'Especial'
                          ? 'bg-purple-950/60 border-purple-800 text-purple-300'
                          : skin.tipo === 'Rara'
                          ? 'bg-blue-950/60 border-blue-800 text-blue-300'
                          : 'bg-stone-800 border-stone-700 text-stone-300'
                      }`}
                    >
                      {RARITY_LABELS[skin.tipo]?.[lang] ?? tr(skin.tipo)}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    {skin.isRealMoneyOnly ? (
                      <span className="text-xs text-stone-500 font-mono italic">{tr('Apenas Dinheiro Real')}</span>
                    ) : (
                      <div className="font-mono font-bold text-yellow-400 flex items-center gap-1">
                        <span>🦴</span>
                        <span>{skin.precoMoedas === 0 ? tr('Grátis (Inicial)') : `${skin.precoMoedas.toLocaleString(intlLocale)} OssoCoins`}</span>
                      </div>
                    )}
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="font-mono font-bold text-emerald-400">
                      {skin.precoReais === 0 ? 'R$ 0,00' : `R$ ${skin.precoReais.toFixed(2)}`}
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        skin.ativaLoja
                          ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800'
                          : 'bg-stone-800 text-stone-500 border border-stone-700'
                      }`}
                    >
                      {skin.ativaLoja ? tr('À Venda') : tr('Oculta')}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => openEditModal(skin)}
                      className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ml-auto cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5" /> ✏️ {tr('Alterar Valor')}
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Skin Modal */}
      {editingSkin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-stone-900 border-2 border-amber-500/60 rounded-3xl p-6 max-w-lg w-full shadow-2xl text-stone-100 animate-in fade-in">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-bold font-fun text-amber-400 flex items-center gap-2">
                <Edit className="w-5 h-5" /> {tr('Configurar Economia LiveOps')}: {getLocalizedStoreSkin(editingSkin.id, editingSkin.nome, editingSkin.descricao, lang).nome}
              </h4>
              <button
                onClick={() => setEditingSkin(null)}
                className="p-1 text-stone-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveSkinChanges} className="space-y-4">
              <div className="flex items-center gap-4 p-3 bg-stone-800/80 rounded-2xl border border-stone-700">
                <CarameloAvatar skin={editingSkin} size="sm" isAnimated={false} />
                <div>
                  <span className="text-xs text-stone-400 block">{tr('Identificador do Banco')}</span>
                  <span className="font-mono text-xs text-amber-300 font-bold">{editingSkin.id}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">{tr('Nome da Skin')}</label>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">{tr('Raridade')}</label>
                  <select
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value as SkinRarity)}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="Comum">{RARITY_LABELS.Comum?.[lang] ?? tr('Comum')}</option>
                    <option value="Rara">{RARITY_LABELS.Rara?.[lang] ?? tr('Rara')}</option>
                    <option value="Especial">{RARITY_LABELS.Especial?.[lang] ?? tr('Especial')}</option>
                    <option value="Lendária">{RARITY_LABELS['Lendária']?.[lang] ?? tr('Lendária')}</option>
                    <option value="Mítica">{RARITY_LABELS['Mítica']?.[lang] ?? tr('Mítica')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">{tr('Exclusivo em Reais?')}</label>
                  <select
                    value={isRealMoneyOnly ? 'true' : 'false'}
                    onChange={(e) => setIsRealMoneyOnly(e.target.value === 'true')}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="false">{tr('Não (Aceita Moedas)')}</option>
                    <option value="true">{tr('Sim (Apenas R$)')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">{tr('Preço em OssoCoins')}</label>
                  <input
                    type="number"
                    value={precoMoedas}
                    onChange={(e) => setPrecoMoedas(Number(e.target.value))}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-yellow-400 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">{tr('Preço em Reais (R$)')}</label>
                  <input
                    type="number"
                    step="0.10"
                    value={precoReais}
                    onChange={(e) => {
                      const nextBrl = Number(e.target.value);
                      setPrecoReais(nextBrl);
                      setPrecoMoedas(brlToOssoCoins(nextBrl, economy.ossoCoinBrlValue));
                    }}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono font-bold"
                  />
                </div>
              </div>
              <p className="text-[11px] text-amber-300/80">
                1 OssoCoin = {formatBrl(economy.ossoCoinBrlValue)}
              </p>

              <div className="grid grid-cols-2 gap-3 p-3 bg-stone-800/50 rounded-xl border border-stone-700/60">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-stone-300">
                  <input
                    type="checkbox"
                    checked={emPromocao}
                    onChange={(e) => setEmPromocao(e.target.checked)}
                    className="rounded text-amber-500 focus:ring-0"
                  />
                  <span>{tr('Tag Promoção Ativa')}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-xs text-stone-300">
                  <input
                    type="checkbox"
                    checked={ativaLoja}
                    onChange={(e) => setAtivaLoja(e.target.checked)}
                    className="rounded text-emerald-500 focus:ring-0"
                  />
                  <span>{tr('Ativa na Loja')}</span>
                </label>

                {emPromocao && (
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-0.5">{tr('% Desconto')}</label>
                    <input
                      type="number"
                      value={descontoPercentual}
                      onChange={(e) => setDescontoPercentual(Number(e.target.value))}
                      className="w-full bg-stone-800 border border-stone-700 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSkin(null)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold"
                >
                  {tr('Cancelar')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md font-fun"
                >
                  <Check className="w-4 h-4" /> {tr('Salvar na Economia')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Editar Pacote de OssoCoins */}
      {editingPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-stone-900 border-2 border-emerald-500/60 rounded-3xl p-6 max-w-lg w-full shadow-2xl text-stone-100 animate-in fade-in">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-bold font-fun text-emerald-400 flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400" /> {tr('Editar Pacote')}: {editingPkg.id}
              </h4>
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                className="p-1 text-stone-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={savePackageChanges} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    {tr('Selo / Tag')}
                  </label>
                  <input
                    type="text"
                    value={pkgTag}
                    onChange={(e) => setPkgTag(e.target.value)}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    {tr('Título na Transação')}
                  </label>
                  <input
                    type="text"
                    value={pkgTitulo}
                    onChange={(e) => setPkgTitulo(e.target.value)}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  {tr('Descrição na Loja')}
                </label>
                <input
                  type="text"
                  value={pkgDescricao}
                  onChange={(e) => setPkgDescricao(e.target.value)}
                  className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    {tr('Quantidade de OssoCoins')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={pkgCoins}
                    onChange={(e) => setPkgCoins(Number(e.target.value))}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    {tr('Preço no PIX (R$)')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.50"
                    value={pkgPrice}
                    onChange={(e) => setPkgPrice(Number(e.target.value))}
                    className="w-full bg-stone-800 border border-stone-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-stone-800/50 rounded-xl border border-stone-700/60 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-stone-200">
                  <input
                    type="checkbox"
                    checked={pkgAtivo}
                    onChange={(e) => setPkgAtivo(e.target.checked)}
                    className="rounded text-emerald-500 focus:ring-0"
                  />
                  <span>{tr('Pacote visível na Loja')}</span>
                </label>
                <span className="text-stone-400 font-mono">
                  {pkgCoins > 0 ? `${formatBrl(pkgPrice / pkgCoins)} / OssoCoin` : ''}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPkg(null)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold"
                >
                  {tr('Cancelar')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md font-fun"
                >
                  <Check className="w-4 h-4" /> {tr('Salvar Pacote')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Skin Prompt Modal */}
      {showNewSkinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-stone-900 border-2 border-amber-500 rounded-3xl p-6 max-w-md w-full shadow-2xl text-stone-100">
            <h4 className="text-lg font-bold font-fun text-amber-400 mb-2">
              {tr('✨ Criar Skin Personalizada')}
            </h4>
            <p className="text-xs text-stone-300 mb-4">
              {tr('Isto adicionará uma nova skin ao catálogo LiveOps com óculos Juliete, boné de cria e coleira dourada pronta para a loja.')}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowNewSkinModal(false)}
                className="px-4 py-2 bg-stone-800 text-stone-300 rounded-xl text-xs font-semibold"
              >
                {tr('Cancelar')}
              </button>
              <button
                onClick={handleCreateNewSkin}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs font-fun"
              >
                {tr('Criar Skin Agora')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
