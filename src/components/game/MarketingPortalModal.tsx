import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Copy,
  X,
  Eye,
  Clock,
  ShieldCheck,
  Upload,
  QrCode,
  CreditCard,
  Lock,
  LogOut,
  PlusCircle,
  Check,
  Power,
  Info,
  Sparkles,
} from 'lucide-react';
import { API_BASE_URL, apiService } from '../../services/apiService';
import { storage } from '../../services/storageService';
import { sound } from '../../services/soundEffects';
import {
  AdBillboardCartoonIcon,
  AdChartCartoonIcon,
  AdCompanyCartoonIcon,
  AdMotoBoxCartoonIcon,
  AdPixWalletCartoonIcon,
  AdRocketPackageCartoonIcon,
  AdTrackBannerCartoonIcon,
  NavMegaphoneCartoonIcon,
} from '../common/BrazilianCartoonIcons';
import { useI18n } from '../../i18n';

export interface CompanyAccount {
  id: string;
  cnpj: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  password?: string;
  creditBalance: number;
  createdAt: string;
}

export interface AdCampaign {
  id: string;
  companyCnpj: string;
  companyName: string;
  title: string;
  imageUrl: string;
  placement: 'outdoors' | 'motoboy_box' | 'track_banners';
  targetImpressions: number;
  currentImpressions: number;
  hoursExposed: number;
  priceReais: number;
  status: 'active' | 'paused' | 'completed' | 'pending_payment';
  asaasPaymentId?: string;
  pixQrCode?: string;
  pixCopiaECola?: string;
  createdAt: string;
}

interface MarketingPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCampaignCreated?: (campaign: AdCampaign) => void;
}

const COMPANIES_KEY = 'caramelo_ads_companies_v2';
const CAMPAIGNS_KEY = 'caramelo_ads_campaigns_v2';
const ACTIVE_COMPANY_KEY = 'caramelo_active_company_v2';

export const getStoredCompanies = (): CompanyAccount[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(COMPANIES_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return [
    {
      id: 'COMP-001',
      cnpj: '12.345.678/0001-90',
      companyName: 'GameFy Brasil Ltda',
      contactName: 'Kelvin Santos',
      email: 'contato@gamefy.net.br',
      phone: '(11) 99999-8888',
      password: '123',
      creditBalance: 250.0,
      createdAt: '01/10/2026',
    },
    {
      id: 'COMP-002',
      cnpj: '98.765.432/0001-10',
      companyName: 'Empresa Teste Anunciante Ltda',
      contactName: 'Anunciante Teste',
      email: 'teste@anunciante.com.br',
      phone: '(11) 98888-7777',
      password: '123',
      creditBalance: 500.0,
      createdAt: '03/10/2026',
    },
  ];
};

export const getActiveCompany = (): CompanyAccount | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_COMPANY_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  const list = getStoredCompanies();
  return list.length > 0 ? list[0] : null;
};

export const setActiveCompanyStorage = (company: CompanyAccount | null) => {
  if (typeof window === 'undefined') return;
  try {
    if (company) {
      localStorage.setItem(ACTIVE_COMPANY_KEY, JSON.stringify(company));
    } else {
      localStorage.removeItem(ACTIVE_COMPANY_KEY);
    }
  } catch (e) {}
};

export const updateCompanyBalance = (companyId: string, amount: number) => {
  const companies = getStoredCompanies();
  let updatedComp: CompanyAccount | null = null;
  const next = companies.map((c) => {
    if (c.id === companyId || c.cnpj === companyId) {
      updatedComp = { ...c, creditBalance: +(c.creditBalance + amount).toFixed(2) };
      return updatedComp;
    }
    return c;
  });
  localStorage.setItem(COMPANIES_KEY, JSON.stringify(next));
  if (updatedComp && getActiveCompany()?.id === companyId) {
    setActiveCompanyStorage(updatedComp);
  }
  return updatedComp;
};

export const getStoredCampaigns = (): AdCampaign[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CAMPAIGNS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return [
    {
      id: 'CAMP-GAMEFY-001',
      companyCnpj: '12.345.678/0001-90',
      companyName: 'GameFy Brasil',
      title: 'Portal Oficial de Jogos GameFy.net.br',
      imageUrl: '/logo.png',
      placement: 'outdoors',
      targetImpressions: 10000,
      currentImpressions: 3420,
      hoursExposed: 14.5,
      priceReais: 89.9,
      status: 'active',
      createdAt: '01/10/2026',
    },
  ];
};

export const saveCampaignsToStorage = (campaigns: AdCampaign[]) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(campaigns));
  } catch (e) {}
};

export const getActiveAd = (placement: 'outdoors' | 'motoboy_box' | 'track_banners'): AdCampaign | null => {
  const campaigns = getStoredCampaigns();
  const active = campaigns.filter((c) => c.status === 'active' && c.placement === placement);
  if (active.length === 0) return null;
  return active[active.length - 1];
};

export const recordAdImpression = (placement: 'outdoors' | 'motoboy_box' | 'track_banners') => {
  const campaigns = getStoredCampaigns();
  let updated = false;

  const next = campaigns.map((c) => {
    if (c.status === 'active' && (c.placement === placement || c.placement === 'outdoors')) {
      updated = true;
      const newImpressions = c.currentImpressions + 1;
      const newHours = +(c.hoursExposed + 0.002).toFixed(2);
      const isDone = newImpressions >= c.targetImpressions;
      return {
        ...c,
        currentImpressions: newImpressions,
        hoursExposed: newHours,
        status: isDone ? ('completed' as const) : c.status,
      };
    }
    return c;
  });

  if (updated) {
    saveCampaignsToStorage(next);
  }
};

const PACKAGES = [
  { impressions: 5000, price: 49.9, tag: 'INICIANTE', color: 'border-emerald-400/40' },
  { impressions: 10000, price: 89.9, tag: 'POPULAR', color: 'border-amber-400/70' },
  { impressions: 25000, price: 199.9, tag: 'TURBO', color: 'border-cyan-400/60' },
  { impressions: 50000, price: 349.9, tag: 'ULTRA PRO', color: 'border-yellow-300/80' },
];

const PLACEMENT_OPTIONS: Array<{
  id: 'outdoors' | 'motoboy_box' | 'track_banners';
  label: string;
  spec: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'outdoors',
    label: 'Outdoors 3D na Avenida',
    spec: '1024 × 576 px (16:9)',
    desc: 'Painéis gigantes na orla da praia e favela',
    icon: <AdBillboardCartoonIcon className="w-10 h-10" />,
  },

  {
    id: 'track_banners',
    label: 'Faixas & Muros da Pista',
    spec: '800 × 200 px (4:1)',
    desc: 'Estampa contínua nos muros do circuito',
    icon: <AdTrackBannerCartoonIcon className="w-10 h-10" />,
  },
];

export const MarketingPortalModal: React.FC<MarketingPortalModalProps> = ({
  isOpen,
  onClose,
  onCampaignCreated,
}) => {
  const { intlLocale, tr } = useI18n();
  const [activeTab, setActiveTab] = useState<'auth' | 'manager' | 'add_credit' | 'create_ad'>('auth');
  const [activeCompany, setActiveCompany] = useState<CompanyAccount | null>(null);

  const [isLoginMode, setIsLoginMode] = useState(false);
  const [regCnpj, setRegCnpj] = useState('');
  const [regCompanyName, setRegCompanyName] = useState('');
  const [regContactName, setRegContactName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [acceptedAdPolicy, setAcceptedAdPolicy] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);

  const [creditAmount, setCreditAmount] = useState<number>(100);
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'card'>('pix');
  const [pixPayload, setPixPayload] = useState<string | null>(null);
  const [pixQrCodeImage, setPixQrCodeImage] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const [adTitle, setAdTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [placement, setPlacement] = useState<'outdoors' | 'motoboy_box' | 'track_banners'>('outdoors');
  const [selectedPackage, setSelectedPackage] = useState(PACKAGES[1]);

  const [campaigns, setCampaigns] = useState<AdCampaign[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const company = getActiveCompany();
      setActiveCompany(company);
      const adToken = localStorage.getItem('caramelo_ads_token_v1');
      if (adToken) {
        fetch(`${API_BASE_URL}/ads/me`, {
          headers: { Authorization: `Bearer ${adToken}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (!data?.company) return;
            const mappedCompany: CompanyAccount = {
              id: data.company.id,
              cnpj: formatCnpj(data.company.cnpj || ''),
              companyName: data.company.companyName,
              contactName: data.company.contactName,
              email: data.company.email,
              phone: data.company.phone || '',
              password: '',
              creditBalance: Number(data.company.creditBalance || 0),
              createdAt: new Date(data.company.criadoEm || Date.now()).toLocaleDateString(intlLocale),
            };
            const mappedCampaigns: AdCampaign[] = (data.campaigns || []).map((c: any) => ({
              id: c.id,
              companyCnpj: mappedCompany.cnpj,
              companyName: c.companyName,
              title: c.title,
              imageUrl: c.bannerUrl || '/logo.png',
              placement: (c.targetMode as any) || 'outdoors',
              targetImpressions: Math.max(100, Math.round((c.totalBudget || 100) / 0.02)),
              currentImpressions: Number(c.impressions || 0),
              hoursExposed: Number(((c.impressions || 0) * 0.01).toFixed(1)),
              priceReais: Number(c.totalBudget || 100),
              status: c.status === 'Pausada' ? 'paused' : c.status === 'Esgotada' ? 'completed' : 'active',
              createdAt: new Date(c.criadoEm || Date.now()).toLocaleDateString(intlLocale),
            }));
            setActiveCompany(mappedCompany);
            setActiveCompanyStorage(mappedCompany);
            setCampaigns(mappedCampaigns);
            setActiveTab('manager');
          })
          .catch(() => {});
      }

      if (company) {
        setActiveTab('manager');
      } else {
        setActiveTab('auth');
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const formatCnpj = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 14);
    let formatted = digits;
    if (digits.length > 2) formatted = `${digits.slice(0, 2)}.${digits.slice(2)}`;
    if (digits.length > 5) formatted = `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
    if (digits.length > 8) formatted = `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
    if (digits.length > 12) formatted = `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
    return formatted;
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedAdPolicy) {
      alert(tr('Você precisa aceitar a Política de Anúncios (Ambiente Familiar) para cadastrar sua empresa.'));
      return;
    }
    if (!regCnpj || !regCompanyName || !regEmail || !regPassword) {
      alert(tr('Por favor, preencha todos os campos obrigatórios (CNPJ, Razão Social, E-mail e Senha).'));
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/ads/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cnpj: regCnpj,
          companyName: regCompanyName,
          contactName: regContactName || tr('Responsável'),
          email: regEmail,
          phone: regPhone || '',
          password: regPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || tr('Erro ao cadastrar empresa.'));
        return;
      }
      if (data.token) localStorage.setItem('caramelo_ads_token_v1', data.token);
      const newCompany: CompanyAccount = {
        id: data.company.id,
        cnpj: formatCnpj(data.company.cnpj || regCnpj),
        companyName: data.company.companyName,
        contactName: data.company.contactName,
        email: data.company.email,
        phone: data.company.phone || '',
        password: '',
        creditBalance: Number(data.company.creditBalance || 0),
        createdAt: new Date(data.company.criadoEm || Date.now()).toLocaleDateString(intlLocale),
      };
      setActiveCompany(newCompany);
      setActiveCompanyStorage(newCompany);
      setCampaigns([]);
      setNotification(tr('Conta da empresa {name} criada com sucesso!').replace('{name}', newCompany.companyName));
      setTimeout(() => {
        setNotification(null);
        setActiveTab('manager');
      }, 1000);
    } catch {
      alert(tr('Erro de conexão com o servidor.'));
    }
  };

  const handleLoginCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE_URL}/ads/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cnpj: regCnpj, email: regEmail, password: regPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || tr('CNPJ/E-mail ou senha inválidos.'));
        return;
      }
      if (data.token) localStorage.setItem('caramelo_ads_token_v1', data.token);
      const loggedCompany: CompanyAccount = {
        id: data.company.id,
        cnpj: formatCnpj(data.company.cnpj || ''),
        companyName: data.company.companyName,
        contactName: data.company.contactName,
        email: data.company.email,
        phone: data.company.phone || '',
        password: '',
        creditBalance: Number(data.company.creditBalance || 0),
        createdAt: new Date(data.company.criadoEm || Date.now()).toLocaleDateString(intlLocale),
      };
      const mappedCampaigns: AdCampaign[] = (data.campaigns || []).map((c: any) => ({
        id: c.id,
        companyCnpj: loggedCompany.cnpj,
        companyName: c.companyName,
        title: c.title,
        imageUrl: c.bannerUrl || '/logo.png',
        placement: (c.targetMode as any) || 'outdoors',
        targetImpressions: Math.max(100, Math.round((c.totalBudget || 100) / 0.02)),
        currentImpressions: Number(c.impressions || 0),
        hoursExposed: Number(((c.impressions || 0) * 0.01).toFixed(1)),
        priceReais: Number(c.totalBudget || 100),
        status: c.status === 'Pausada' ? 'paused' : c.status === 'Esgotada' ? 'completed' : 'active',
        createdAt: new Date(c.criadoEm || Date.now()).toLocaleDateString(intlLocale),
      }));
      setActiveCompany(loggedCompany);
      setActiveCompanyStorage(loggedCompany);
      setCampaigns(mappedCampaigns);
      setNotification(`${tr('Bem-vindo ao Ads Manager 3D')}: ${loggedCompany.companyName}!`);
      setTimeout(() => {
        setNotification(null);
        setActiveTab('manager');
      }, 900);
    } catch {
      alert(tr('Erro de conexão com o servidor.'));
    }
  };

  const handleLogout = () => {
    sound.playClick();
    try { localStorage.removeItem('caramelo_ads_token_v1'); } catch {}
    setActiveCompany(null);
    setActiveCompanyStorage(null);
    setActiveTab('auth');
  };

  const handleGenerateCreditPayment = async () => {
    if (!activeCompany) return;
    sound.playClick();

    const adToken = localStorage.getItem('caramelo_ads_token_v1');
    if (!adToken) {
      alert(tr('Sessão expirada. Faça login novamente.'));
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/ads/pix`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adToken}`,
        },
        body: JSON.stringify({ amount: creditAmount }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || tr('Erro ao gerar PIX no Asaas.'));
        return;
      }
      setPixQrCodeImage(data.pixQrCodeBase64 || '');
      setPixPayload(data.pixCopiaECola || '');

      if (data.asaasPaymentId) {
        const poll = window.setInterval(async () => {
          try {
            const stRes = await fetch(`${API_BASE_URL}/payments/asaas/status/${data.asaasPaymentId}`, {
              headers: { Authorization: `Bearer ${adToken}` },
            });
            if (!stRes.ok) return;
            const stData = await stRes.json();
            if (stData?.status === 'Aprovado') {
              window.clearInterval(poll);
              const meRes = await fetch(`${API_BASE_URL}/ads/me`, {
                headers: { Authorization: `Bearer ${adToken}` },
              });
              if (meRes.ok) {
                const me = await meRes.json();
                setActiveCompany((prev) =>
                  prev ? { ...prev, creditBalance: Number(me.company?.creditBalance ?? prev.creditBalance) } : prev,
                );
              }
              setPixPayload(null);
              setPixQrCodeImage(null);
              setNotification(tr('Crédito de R$ {amount} confirmado via PIX!').replace('{amount}', creditAmount.toFixed(2)));
              setTimeout(() => {
                setNotification(null);
                setActiveTab('manager');
              }, 1400);
            }
          } catch {}
        }, 3000);
      }
    } catch {
      alert(tr('Erro de conexão ao gerar PIX.'));
    }
  };

  const handleConfirmCreditDeposit = () => {
    if (!activeCompany) return;
    sound.playClick();
    const updated = updateCompanyBalance(activeCompany.id, creditAmount);
    if (updated) {
      setActiveCompany(updated);
    }
    setPixPayload(null);
    setPixQrCodeImage(null);
    setNotification(tr('Crédito de R$ {amount} adicionado com sucesso!').replace('{amount}', creditAmount.toFixed(2)));
    setTimeout(() => {
      setNotification(null);
      setActiveTab('manager');
    }, 1200);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setImageUrl(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateAdFromCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany) return;

    if (adTitle.length > 45) {
      alert(tr('A frase/slogan deve ter no máximo 45 caracteres.'));
      return;
    }

    const adToken = localStorage.getItem('caramelo_ads_token_v1');
    if (!adToken) {
      alert(tr('Faça login como empresa anunciante primeiro.'));
      return;
    }

    try {
      const isEditing = Boolean(editingCampaignId);
      const url = isEditing
        ? `${API_BASE_URL}/ads/campaigns/${editingCampaignId}`
        : `${API_BASE_URL}/ads/campaigns`;
      const res = await fetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adToken}`,
        },
        body: JSON.stringify({
          title: adTitle || `${tr('Anúncio')} ${activeCompany.companyName}`,
          slogan: adTitle || `${tr('Anúncio')} ${activeCompany.companyName}`,
          bannerUrl: imageUrl || '/logo.png',
          dailyBudget: selectedPackage.price,
          totalBudget: selectedPackage.price,
          targetMode: placement,
        }),
      });
      const created = await res.json();
      if (!res.ok) {
        alert(created?.error || tr('Erro ao salvar campanha.'));
        return;
      }

      const newAd: AdCampaign = {
        id: created.id,
        companyCnpj: activeCompany.cnpj,
        companyName: created.companyName,
        title: created.title,
        imageUrl: created.bannerUrl || '/logo.png',
        placement,
        targetImpressions: selectedPackage.impressions,
        currentImpressions: Number(created.impressions || 0),
        hoursExposed: Number(((created.impressions || 0) * 0.01).toFixed(1)),
        priceReais: selectedPackage.price,
        status: created.status === 'Pausada' ? 'paused' : created.status === 'Esgotada' ? 'completed' : 'active',
        createdAt: new Date(created.criadoEm || Date.now()).toLocaleDateString(intlLocale),
      };

      setCampaigns((prev) =>
        isEditing ? prev.map((c) => (c.id === editingCampaignId ? newAd : c)) : [newAd, ...prev],
      );
      setEditingCampaignId(null);

      if (onCampaignCreated) {
        onCampaignCreated(newAd);
      }

      sound.playClick();
      setNotification(
        isEditing
          ? tr('Campanha "{title}" atualizada com sucesso!').replace('{title}', newAd.title)
          : tr('Campanha "{title}" publicada no banco de dados!').replace('{title}', newAd.title),
      );
      setTimeout(() => {
        setNotification(null);
        setActiveTab('manager');
      }, 1200);
    } catch {
      alert(tr('Erro de conexão ao salvar campanha.'));
    }
  };

  const handleStartEditCampaign = (camp: AdCampaign) => {
    sound.playClick();
    setEditingCampaignId(camp.id);
    setAdTitle(camp.title);
    setImageUrl(camp.imageUrl === '/logo.png' ? '' : camp.imageUrl);
    setActiveTab('create_ad');
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    sound.playClick();
    if (!window.confirm(tr('Tem certeza que deseja excluir esta campanha?'))) return;
    const adToken = localStorage.getItem('caramelo_ads_token_v1');
    if (adToken) {
      const res = await fetch(`${API_BASE_URL}/ads/campaigns/${campaignId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adToken}` },
      }).catch(() => null);
      if (res && !res.ok) return;
    }
    setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
  };

  const toggleCampaignStatus = async (campaignId: string) => {
    sound.playClick();
    const target = campaigns.find((c) => c.id === campaignId);
    if (!target) return;
    const nextLocal = target.status === 'active' ? ('paused' as const) : ('active' as const);
    const nextServer = nextLocal === 'active' ? 'Ativa' : 'Pausada';
    const adToken = localStorage.getItem('caramelo_ads_token_v1');
    if (adToken) {
      await fetch(`${API_BASE_URL}/ads/campaigns/${campaignId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adToken}`,
        },
        body: JSON.stringify({ status: nextServer }),
      }).catch(() => {});
    }
    setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, status: nextLocal } : c)));
  };

  const companyCampaigns = activeCompany
    ? campaigns.filter((c) => c.companyCnpj === activeCompany.cnpj || c.companyName === activeCompany.companyName)
    : campaigns;

  const totalImpressions = companyCampaigns.reduce((acc, c) => acc + c.currentImpressions, 0);
  const activeCount = companyCampaigns.filter((c) => c.status === 'active').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-5 overflow-y-auto animate-fade-in select-none">
      <div className="relative w-full max-w-4xl rio-emerald-board rounded-[28px] p-4 sm:p-6 shadow-2xl text-white my-auto flex flex-col gap-4 max-h-[94vh] overflow-y-auto">
        {/* Top Banner Brasileiro */}
        <div className="rio-emerald-card p-3.5 sm:p-4 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 border-2 border-[#140702] shadow-[0_4px_0_#78350f] flex items-center justify-center flex-shrink-0">
              <NavMegaphoneCartoonIcon className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                  {tr('Brasil Ads 3D')}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-[10px] font-black uppercase tracking-wider text-amber-300">
                  {tr('Ao Vivo no Jogo')}
                </span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tight text-white mt-0.5 flex items-center gap-2 flex-wrap">
                <span>{tr('ANUNCIE NO')}</span>
                <span className="text-amber-300 drop-shadow">CARAMELO RUN!</span>
              </h2>
              <p className="text-xs text-emerald-100/85 font-semibold">
                {tr('Exiba sua marca em Outdoors 3D, Baú do Motoboy e Muros de Copacabana & Morro')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto justify-between md:justify-end">
            {activeCompany && (
              <div className="flex items-center gap-2.5 bg-[#03190c]/90 px-3 py-2 rounded-2xl border border-amber-400/45 shadow-inner">
                <AdCompanyCartoonIcon className="w-7 h-7 flex-shrink-0 hidden sm:block" />
                <div className="text-left leading-tight">
                  <p className="text-xs font-black text-white max-w-[140px] truncate">
                    {activeCompany.companyName}
                  </p>
                  <p className="text-[10px] text-emerald-200/75 font-mono">{activeCompany.cnpj}</p>
                </div>
                <div className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 font-black text-xs whitespace-nowrap">
                  R$ {activeCompany.creditBalance.toFixed(2).replace('.', ',')}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title={tr('Sair da conta empresarial')}
                  className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-red-200 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              aria-label={tr('Fechar portal de anúncios')}
              className="w-10 h-10 rounded-full bg-red-500 hover:bg-red-400 border-2 border-[#140702] shadow-[0_3px_0_#7f1d1d] flex items-center justify-center text-white cursor-pointer flex-shrink-0 transition-transform active:translate-y-0.5"
            >
              <X className="w-5 h-5 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* Toast de Notificação */}
        {notification && (
          <div className="p-3 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 flex items-center gap-2.5 text-emerald-200 font-black text-xs sm:text-sm animate-pulse">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 flex-shrink-0" />
            <span>{notification}</span>
          </div>
        )}

        {/* Barra de Navegação Organizada em 3 Etapas */}
        {activeCompany && (
          <div className="rio-pill-dock p-1.5 rounded-2xl flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setActiveTab('manager');
              }}
              className={`flex-1 min-w-[130px] px-3 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'manager'
                  ? 'rio-cta-gold'
                  : 'text-emerald-100/90 hover:bg-emerald-800/45'
              }`}
            >
              <AdChartCartoonIcon className="w-5 h-5 flex-shrink-0" />
              <span>{tr('1. Painel Geral')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setActiveTab('add_credit');
              }}
              className={`flex-1 min-w-[140px] px-3 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'add_credit'
                  ? 'rio-cta-green'
                  : 'text-emerald-100/90 hover:bg-emerald-800/45'
              }`}
            >
              <AdPixWalletCartoonIcon className="w-5 h-5 flex-shrink-0" />
              <span>{tr('2. Colocar Crédito')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setActiveTab('create_ad');
              }}
              className={`flex-1 min-w-[140px] px-3 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'create_ad'
                  ? 'rio-cta-gold'
                  : 'text-emerald-100/90 hover:bg-emerald-800/45'
              }`}
            >
              <AdRocketPackageCartoonIcon className="w-5 h-5 flex-shrink-0" />
              <span>{tr('3. Criar Anúncio 3D')}</span>
            </button>
          </div>
        )}

        {/* ==================== ABA AUTENTICAÇÃO EMPRESARIAL ==================== */}
        {activeTab === 'auth' && !activeCompany && (
          <div className="rio-emerald-card p-4 sm:p-6 rounded-2xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-amber-300 uppercase">
                  {isLoginMode ? tr('Acessar Conta da Empresa') : tr('Cadastrar Sua Marca no Jogo')}
                </h3>
                <p className="text-xs text-emerald-100/80">
                  {tr('Entre com seu CNPJ ou crie uma conta rápida para gerenciar campanhas em 3D.')}
                </p>
              </div>
              <div className="rio-pill-dock p-1 rounded-xl flex items-center gap-1 self-start">
                <button
                  type="button"
                  onClick={() => setIsLoginMode(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                    !isLoginMode ? 'rio-cta-gold' : 'text-emerald-200/80'
                  }`}
                >
                  {tr('Cadastrar')}
                </button>
                <button
                  type="button"
                  onClick={() => setIsLoginMode(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                    isLoginMode ? 'rio-cta-gold' : 'text-emerald-200/80'
                  }`}
                >
                  {tr('Já tenho conta')}
                </button>
              </div>
            </div>

            {!isLoginMode ? (
              <form onSubmit={handleRegisterCompany} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('CNPJ da Empresa')} *</label>
                    <input
                      type="text"
                      placeholder="00.000.000/0001-00"
                      value={regCnpj}
                      onChange={(e) => setRegCnpj(formatCnpj(e.target.value))}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('Nome / Razão Social')} *</label>
                    <input
                      type="text"
                      placeholder={tr('Ex: Burger da Quebrada Ltda')}
                      value={regCompanyName}
                      onChange={(e) => setRegCompanyName(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('Nome do Responsável')}</label>
                    <input
                      type="text"
                      placeholder={tr('Seu Nome')}
                      value={regContactName}
                      onChange={(e) => setRegContactName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('E-mail Comercial')} *</label>
                    <input
                      type="email"
                      placeholder="contato@empresa.com.br"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('WhatsApp / Telefone')}</label>
                    <input
                      type="text"
                      placeholder="(11) 99999-9999"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('Senha de Acesso')} *</label>
                    <input
                      type="password"
                      placeholder="******"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-950/55 border border-emerald-400/35 text-xs text-emerald-100 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acceptedAdPolicy}
                    onChange={(e) => setAcceptedAdPolicy(e.target.checked)}
                    required
                    className="mt-0.5 w-4 h-4 accent-amber-400 cursor-pointer flex-shrink-0"
                  />
                  <span>
                    {tr('Li e aceito a')}{' '}
                    <strong className="text-amber-300">{tr('Política de Anúncios (Ambiente Familiar)')}</strong>
                    {tr(', comprometendo-me a não anunciar bets/apostas, sex shop, álcool, drogas ou conteúdo impróprio para menores.')}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={!acceptedAdPolicy}
                  className="rio-cta-green w-full py-3 rounded-xl font-black text-sm uppercase tracking-wider cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {tr('Criar Conta e Acessar Painel Ads 3D')}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginCompany} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('CNPJ ou E-mail')}</label>
                    <input
                      type="text"
                      placeholder="12.345.678/0001-90"
                      value={regCnpj || regEmail}
                      onChange={(e) => {
                        setRegCnpj(e.target.value);
                        setRegEmail(e.target.value);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-200 block mb-1">{tr('Senha')}</label>
                    <input
                      type="password"
                      placeholder="123"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-sm outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="rio-cta-gold w-full py-3 rounded-xl font-black text-sm uppercase tracking-wider cursor-pointer"
                >
                  {tr('Entrar no Painel Ads 3D')}
                </button>
              </form>
            )}
            {/* FAQ & Diretrizes de Conteúdo Seguro para Famílias */}
            <div className="mt-4 p-4 rounded-2xl bg-red-950/35 border border-red-400/40 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-black text-amber-300 uppercase tracking-wide">
                <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>{tr('FAQ & Política de Anúncios — Ambiente Familiar')}</span>
              </div>
              <p className="text-emerald-100/90 leading-relaxed">
                {tr(
                  'O Caramelo Run é jogado por famílias, crianças e adolescentes com autorização dos pais. Por isso, todas as campanhas seguem regras rígidas de segurança:'
                )}
              </p>
              <ul className="space-y-1 text-red-100/90 list-disc list-inside">
                <li>
                  <strong>{tr('Proibido:')}</strong>{' '}
                  {tr('casas de apostas / bets, jogos de azar, cassinos e rifas não regulamentadas.')}
                </li>
                <li>
                  <strong>{tr('Proibido:')}</strong>{' '}
                  {tr('sex shop, conteúdo adulto/erótico, nudez ou linguagem imprópria.')}
                </li>
                <li>
                  <strong>{tr('Proibido:')}</strong>{' '}
                  {tr('bebidas alcoólicas, cigarros/vapes, drogas, armas, violência ou golpes financeiros.')}
                </li>
                <li>
                  <strong>{tr('Moderação:')}</strong>{' '}
                  {tr('anúncios fora das diretrizes são removidos sem aviso prévio e a conta pode ser bloqueada.')}
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* ==================== ABA 1: PAINEL GERAL ==================== */}
        {activeTab === 'manager' && activeCompany && (
          <div className="space-y-4">
            {/* Guia Simples em 3 Passos */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="px-3.5 py-2.5 rounded-xl bg-[#052915]/85 border border-emerald-400/30 flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-amber-400 text-[#140702] font-black text-xs flex items-center justify-center flex-shrink-0">1</span>
                <p className="text-xs font-bold text-emerald-100">{tr('Adicione saldo via PIX ou Cartão')}</p>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-[#052915]/85 border border-emerald-400/30 flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-amber-400 text-[#140702] font-black text-xs flex items-center justify-center flex-shrink-0">2</span>
                <p className="text-xs font-bold text-emerald-100">{tr('Escolha Outdoor, Baú ou Muros')}</p>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-[#052915]/85 border border-emerald-400/30 flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-amber-400 text-[#140702] font-black text-xs flex items-center justify-center flex-shrink-0">3</span>
                <p className="text-xs font-bold text-emerald-100">{tr('Sua marca aparece ao vivo no 3D!')}</p>
              </div>
            </div>

            {/* 3 KPI Cards Claros */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rio-emerald-card p-4 rounded-2xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black text-emerald-200/80 uppercase tracking-wider">
                    {tr('Saldo Disponível')}
                  </p>
                  <p className="text-2xl font-black text-emerald-300 mt-1">
                    R$ {activeCompany.creditBalance.toFixed(2).replace('.', ',')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setActiveTab('add_credit');
                  }}
                  className="rio-cta-green px-3 py-2 rounded-xl font-black text-xs uppercase cursor-pointer flex items-center gap-1"
                >
                  <PlusCircle className="w-4 h-4" />
                  {tr('Recarregar')}
                </button>
              </div>

              <div className="rio-emerald-card p-4 rounded-2xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black text-emerald-200/80 uppercase tracking-wider">
                    {tr('Campanhas no Ar')}
                  </p>
                  <p className="text-2xl font-black text-amber-300 mt-1">
                    {activeCount}{' '}
                    <span className="text-sm font-bold text-emerald-100/75">
                      {tr('de')} {companyCampaigns.length}
                    </span>
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/40 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-amber-300" />
                </div>
              </div>

              <div className="rio-emerald-card p-4 rounded-2xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black text-emerald-200/80 uppercase tracking-wider">
                    {tr('Exibições no Jogo 3D')}
                  </p>
                  <p className="text-2xl font-black text-cyan-300 mt-1">
                    {totalImpressions.toLocaleString(intlLocale)}
                  </p>
                </div>
                <AdChartCartoonIcon className="w-11 h-11 flex-shrink-0" />
              </div>
            </div>

            {/* Cabeçalho da Lista de Campanhas */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <AdChartCartoonIcon className="w-6 h-6" />
                <h3 className="text-base sm:text-lg font-black uppercase text-white">
                  {tr('Minhas Campanhas Ativas')}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setActiveTab('create_ad');
                }}
                className="rio-cta-gold px-4 py-2 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wide flex items-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                {tr('Nova Campanha 3D')}
              </button>
            </div>

            {companyCampaigns.length === 0 ? (
              <div className="rio-emerald-card p-8 rounded-2xl text-center space-y-3">
                <p className="text-base font-black text-amber-300">{tr('Você ainda não publicou anúncios')}</p>
                <p className="text-xs text-emerald-100/80">
                  {tr('Clique em "Nova Campanha 3D" e coloque sua marca nos cenários de Copacabana e Morro!')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {companyCampaigns.map((camp) => {
                  const pct = Math.min(100, Math.round((camp.currentImpressions / camp.targetImpressions) * 100));
                  const placeMeta =
                    PLACEMENT_OPTIONS.find((p) => p.id === camp.placement) ?? PLACEMENT_OPTIONS[0];
                  return (
                    <div
                      key={camp.id}
                      className="rio-emerald-card p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <button
                          type="button"
                          onClick={() => toggleCampaignStatus(camp.id)}
                          title={camp.status === 'active' ? tr('Pausar anúncio') : tr('Ativar anúncio')}
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer transition-transform active:scale-95 flex-shrink-0 border-2 ${
                            camp.status === 'active'
                              ? 'bg-emerald-500 border-emerald-200 text-[#052915] shadow-[0_3px_0_#065f46]'
                              : 'bg-slate-700 border-slate-500 text-slate-300'
                          }`}
                        >
                          <Power className="w-5 h-5 stroke-[2.6]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEditCampaign(camp)}
                          className="px-2.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-[11px] font-black cursor-pointer"
                        >
                          {tr('Editar')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCampaign(camp.id)}
                          className="px-2.5 py-2 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-400/50 text-red-200 text-[11px] font-black cursor-pointer"
                        >
                          {tr('Excluir')}
                        </button>

                        <img
                          src={camp.imageUrl}
                          alt={camp.title}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/logo.png';
                          }}
                          className="w-16 h-12 rounded-xl object-cover border-2 border-amber-400/60 bg-black/50 flex-shrink-0"
                        />

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-black text-sm sm:text-base text-white truncate">
                              {camp.title}
                            </h4>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                camp.status === 'active'
                                  ? 'bg-emerald-400/20 border border-emerald-400 text-emerald-300'
                                  : 'bg-amber-400/20 border border-amber-400 text-amber-300'
                              }`}
                            >
                              {camp.status === 'active' ? tr('● No Ar 3D') : tr('Pausada')}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-emerald-200/85 font-semibold mt-0.5">
                            <span className="inline-flex scale-75 origin-left">{placeMeta.icon}</span>
                            <span>{tr(placeMeta.label)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="sm:w-56 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="flex items-center gap-1 text-emerald-200">
                            <Eye className="w-3.5 h-3.5 text-cyan-300" />
                            {tr('Exibições')}
                          </span>
                          <span className="text-amber-300 font-black">
                            {camp.currentImpressions.toLocaleString(intlLocale)} /{' '}
                            {camp.targetImpressions.toLocaleString(intlLocale)}
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#03190c] rounded-full overflow-hidden border border-emerald-500/30">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-400 via-yellow-400 to-amber-400 rounded-full transition-all"
                            style={{ width: `${Math.max(pct, 6)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-emerald-200/75 font-semibold">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {tr('Tempo em tela')}
                          </span>
                          <span className="text-white font-bold">{camp.hoursExposed}h</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== ABA 2: RECARREGAR SALDO ==================== */}
        {activeTab === 'add_credit' && activeCompany && (
          <div className="rio-emerald-card p-4 sm:p-6 rounded-2xl space-y-5">
            <div className="flex items-center gap-3">
              <AdPixWalletCartoonIcon className="w-10 h-10 flex-shrink-0" />
              <div>
                <h3 className="text-lg font-black text-amber-300 uppercase">
                  {tr('Colocar Crédito na Carteira Ads')}
                </h3>
                <p className="text-xs text-emerald-100/80">
                  {tr('Recarregue uma vez e use o saldo para criar várias campanhas quando quiser.')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <label className="text-xs font-black text-amber-200 uppercase block">
                  {tr('1. Escolha o valor da recarga')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[50, 100, 200, 500].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setCreditAmount(val);
                      }}
                      className={`py-2.5 rounded-xl font-black text-sm cursor-pointer transition-all ${
                        creditAmount === val
                          ? 'rio-cta-gold'
                          : 'bg-[#03190c]/85 border border-emerald-500/35 text-emerald-100 hover:border-amber-400'
                      }`}
                    >
                      R$ {val}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="text-[11px] font-bold text-emerald-200/80 block mb-1">
                    {tr('Ou digite outro valor (R$):')}
                  </label>
                  <input
                    type="number"
                    min={10}
                    step={5}
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(Math.max(10, Number(e.target.value)))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white font-black text-base outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-black text-amber-200 uppercase block">
                  {tr('2. Forma de Pagamento')}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('pix')}
                    className={`p-3 rounded-xl flex items-center justify-center gap-2 font-black text-xs cursor-pointer transition-all ${
                      paymentMethod === 'pix'
                        ? 'rio-cta-green'
                        : 'bg-[#03190c]/85 border border-emerald-500/35 text-emerald-100'
                    }`}
                  >
                    <QrCode className="w-5 h-5" />
                    {tr('PIX Instantâneo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-xl flex items-center justify-center gap-2 font-black text-xs cursor-pointer transition-all ${
                      paymentMethod === 'card'
                        ? 'rio-cta-gold'
                        : 'bg-[#03190c]/85 border border-emerald-500/35 text-emerald-100'
                    }`}
                  >
                    <CreditCard className="w-5 h-5" />
                    {tr('Cartão Crédito')}
                  </button>
                </div>

                {!pixPayload ? (
                  <button
                    type="button"
                    onClick={handleGenerateCreditPayment}
                    className="rio-cta-gold w-full py-3 rounded-xl font-black text-sm uppercase tracking-wider cursor-pointer mt-2"
                  >
                    {tr('Gerar Cobrança')} R$ {creditAmount.toFixed(2).replace('.', ',')}
                  </button>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#03190c] border border-emerald-400/60 space-y-2.5">
                    {pixQrCodeImage && (
                      <img
                        src={`data:image/png;base64,${pixQrCodeImage}`}
                        alt="QR Code Pix"
                        className="w-28 h-28 mx-auto rounded-lg bg-white p-1.5"
                      />
                    )}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={pixPayload}
                        className="flex-1 px-2.5 py-2 rounded-lg bg-black/50 text-[11px] font-mono text-emerald-200 border border-emerald-500/30"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(pixPayload);
                          setIsCopied(true);
                          setTimeout(() => setIsCopied(false), 1800);
                        }}
                        className="rio-cta-gold px-3 py-2 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer"
                      >
                        {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {isCopied ? tr('Copiado') : tr('Copiar')}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmCreditDeposit}
                      className="rio-cta-green w-full py-2.5 rounded-xl font-black text-xs uppercase cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Lock className="w-4 h-4" />
                      {tr('Confirmar Recarga de')} R$ {creditAmount.toFixed(2).replace('.', ',')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== ABA 3: CRIAR ANÚNCIO 3D ==================== */}
        {activeTab === 'create_ad' && activeCompany && (
          <form onSubmit={handleCreateAdFromCredit} className="space-y-4 text-left">
            {/* Passo 1: Frase */}
            <div className="rio-emerald-card p-4 rounded-2xl space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs sm:text-sm font-black text-amber-300 uppercase">
                  {tr('Passo 1 • Slogan ou Nome do Anúncio')}
                </label>
                <span className="px-2 py-0.5 rounded-full bg-black/40 text-[11px] font-mono text-emerald-200">
                  {adTitle.length}/45
                </span>
              </div>
              <input
                type="text"
                maxLength={45}
                placeholder={tr('Ex: Açaí 500ml com 20% OFF na Orla!')}
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/45 focus:border-amber-400 text-white text-sm outline-none"
              />
              <p className="text-[11px] text-emerald-200/80 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
                {tr('Dica: Frases curtas (25 a 35 letras) dão leitura perfeita em alta velocidade!')}
              </p>
            </div>

            {/* Passo 2: Onde Exibir */}
            <div className="rio-emerald-card p-4 rounded-2xl space-y-2.5">
              <label className="text-xs sm:text-sm font-black text-amber-300 uppercase block">
                {tr('Passo 2 • Escolha Onde Sua Marca Vai Aparecer no 3D')}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PLACEMENT_OPTIONS.map((opt) => {
                  const selected = placement === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setPlacement(opt.id);
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center sm:flex-col sm:items-start gap-3 ${
                        selected
                          ? 'bg-gradient-to-br from-amber-400/25 via-emerald-700/40 to-emerald-900/80 border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                          : 'bg-[#03190c]/85 border-emerald-500/35 hover:border-emerald-300/70'
                      }`}
                    >
                      <div className="flex-shrink-0">{opt.icon}</div>
                      <div>
                        <div className="font-black text-xs sm:text-sm text-white">{tr(opt.label)}</div>
                        <div className="text-[10px] font-bold text-amber-300 mt-0.5">{opt.spec}</div>
                        <div className="text-[11px] text-emerald-100/75 mt-0.5 leading-snug">{tr(opt.desc)}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Passo 3: Upload + Live Preview */}
            <div className="rio-emerald-card p-4 rounded-2xl space-y-3">
              <label className="text-xs sm:text-sm font-black text-amber-300 uppercase block">
                {tr('Passo 3 • Logo / Imagem da Propaganda')}
              </label>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="rio-cta-gold px-4 py-2 rounded-xl font-black text-xs uppercase cursor-pointer inline-flex items-center gap-1.5">
                      <Upload className="w-4 h-4" />
                      <span>{tr('Enviar Imagem do PC / Celular')}</span>
                      <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                    </label>
                    <span className="text-[11px] text-emerald-200/80">{tr('ou cole o link da imagem abaixo:')}</span>
                  </div>
                  <p className="text-[11px] text-amber-200/85 font-semibold">
                    {tr('📐 Tamanho ideal: 1024 × 512 px (proporção 2:1 horizontal) • PNG, JPG ou WEBP • Máx. 1 MB')}
                  </p>
                  <input
                    type="text"
                    placeholder="https://exemplo.com/sua-arte.png"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#03190c]/90 border border-emerald-500/40 focus:border-amber-400 text-white text-xs outline-none"
                  />
                </div>

                {/* Prévia ao vivo */}
                <div className="w-full md:w-44 p-2 rounded-xl bg-[#03190c] border border-amber-400/50 text-center">
                  <p className="text-[9px] font-black uppercase text-amber-300 mb-1">{tr('Prévia no Outdoor')}</p>
                  <img
                    src={imageUrl || '/logo.png'}
                    alt={tr('Prévia do Anúncio')}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/logo.png';
                    }}
                    className="w-full h-16 object-cover rounded-lg bg-black/50"
                  />
                  <p className="text-[10px] font-bold text-white truncate mt-1">
                    {adTitle || activeCompany.companyName}
                  </p>
                </div>
              </div>
            </div>

            {/* Passo 4: Pacote */}
            <div className="rio-emerald-card p-4 rounded-2xl space-y-2.5">
              <div className="flex justify-between items-center flex-wrap gap-2">
                <label className="text-xs sm:text-sm font-black text-amber-300 uppercase">
                  {tr('Passo 4 • Pacote de Exibições 3D')}
                </label>
                <span className="text-xs font-black text-emerald-300">
                  {tr('Seu Saldo')}: R$ {activeCompany.creditBalance.toFixed(2).replace('.', ',')}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PACKAGES.map((pkg) => {
                  const selected = selectedPackage.impressions === pkg.impressions;
                  const affordable = activeCompany.creditBalance >= pkg.price;
                  return (
                    <button
                      key={pkg.impressions}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSelectedPackage(pkg);
                      }}
                      className={`p-3 rounded-2xl border-2 text-center transition-all cursor-pointer ${
                        selected
                          ? 'rio-cta-gold'
                          : `bg-[#03190c]/90 ${pkg.color} text-white hover:border-amber-300`
                      }`}
                    >
                      <div className="text-[10px] font-black uppercase opacity-80">{tr(pkg.tag)}</div>
                      <div className="text-lg font-black mt-0.5">
                        {pkg.impressions.toLocaleString(intlLocale)}x
                      </div>
                      <div
                        className={`text-xs font-black mt-1 ${
                          selected
                            ? 'text-[#140702]'
                            : affordable
                              ? 'text-emerald-300'
                              : 'text-red-300'
                        }`}
                      >
                        R$ {pkg.price.toFixed(2).replace('.', ',')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="rio-cta-green w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 shadow-xl"
            >
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
              <span>{tr('PUBLICAR E ATIVAR ANÚNCIO NO JOGO 3D')}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
