import React, { useState, useEffect, useMemo } from 'react';
import { X, Check, Camera } from 'lucide-react';
import { sound } from '../../services/soundEffects';
import { PROFILE_PHOTO_POOL } from '../../data/initialData';
import { useI18n } from '../../i18n';

interface ProfilePhotoSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPhotoUrl?: string;
  onSelectPhoto: (photoUrl: string) => void;
  extraPhotos?: string[];
}

type AvatarCategory = 'all' | '3d' | 'caricature' | 'flags';

const BUILTIN_PROFILE_PHOTOS: string[] = [...PROFILE_PHOTO_POOL];

const FLAG_LABELS: Record<string, string> = {
  bandeira_brasil: 'Brasil',
  bandeira_espanha: 'Espanha',
  bandeira_eua: 'EUA',
  bandeira_japao: 'Japão',
  bandeira_china: 'China',
  bandeira_portugal: 'Portugal',
  bandeira_argentina: 'Argentina',
  bandeira_franca: 'França',
  bandeira_italia: 'Itália',
  bandeira_alemanha: 'Alemanha',
  bandeira_reino_unido: 'Reino Unido',
  bandeira_coreia: 'Coreia do Sul',
  bandeira_mexico: 'México',
  bandeira_canada: 'Canadá',
};

const AVATAR_LABELS: Record<string, string> = {
  'image_20261007_113048': 'Motoboy 3D',
  'image_20261007_113046 - Copia': 'Caramelo 3D Turquesa',
  'image_20261007_113054 - Copia': 'Caramelo 3D Limão',
  'image_20261007_113135 - Copia': 'Caramelo 3D Azul',
  'image_20261007_113144': 'Caramelo 3D Rubro',
  'image_20261007_113225_1 - Copia': 'Caramelo Zueira',
  'image_20261007_113226_1 - Copia': 'Caramelo Sorriso',
  'image_20261007_113235': 'Caramelo Punk',
  avatar_3d_caramelo_brasa_negra: 'Brasa Negra 3D',
  avatar_3d_caramelo_cyber: 'Cyber Dog 3D',
  avatar_3d_caramelo_fantasia_br: 'Rei Dourado 3D',
  avatar_3d_caramelo_fofo_br: 'Touca Fofa 3D',
  avatar_3d_caramelo_juliete: 'Juliete 3D',
  avatar_3d_caramelo_praia: 'Turista Praia 3D',
  avatar_3d_caramelo_samurai: 'Samurai 3D',
  avatar_3d_caramelo_super: 'Super Cão 3D',
  avatar_3d_motoboy_entregador: 'Piloto 99 3D',
  avatar_3d_motoboy_lenda: 'Motoboy Roxo 3D',
  caricatura_br_barba: 'Barba da Quebrada',
  caricatura_br_cabeludo: 'Cabeludo BR',
  caricatura_br_gamer: 'DJ Headset BR',
  caricatura_caramelo_zoeiro: 'Caramelo Zoeiro',
  caricatura_caramelo_rei_br: 'Rei do Rio',
  caricatura_caramelo_paz: 'Selfie da Paz',
  caricatura_caramelo_posto: 'Selfie do Posto',
  caricatura_motoboy_grau_br: 'Grau na Favela',
  caricatura_caramelo_rio_ouro: 'Lenda do Cristo',
  caricatura_caramelo_favela: 'Corre na Vila',
  caricatura_caramelo_salto_br: 'Salto no Cone',
  caricatura_caramelo_ferias_rio: 'Férias na Praia',
  caricatura_caramelo_samurai: 'Samurai Lunar',
  caricatura_caramelo_cyber: 'Cyborg Neon',
  caricatura_rio_pipas_br: 'Pipas no Morro',
  caricatura_caramelo_diabo: 'Caramelo do Mau',
  ...FLAG_LABELS,
};

function getAvatarKey(url: string): string {
  const base = url.split('/').pop() || url;
  return base.replace(/\.(jpg|jpeg|png|webp)$/i, '');
}

function getAvatarCategory(url: string): Exclude<AvatarCategory, 'all'> {
  const key = getAvatarKey(url);
  if (key.startsWith('bandeira_')) return 'flags';
  if (key.startsWith('caricatura_')) return 'caricature';
  return '3d';
}

function getAvatarLabel(url: string, idx: number): string {
  const key = getAvatarKey(url);
  return AVATAR_LABELS[key] || `#${idx + 1}`;
}

export const ProfilePhotoSelectorModal: React.FC<ProfilePhotoSelectorModalProps> = ({
  isOpen,
  onClose,
  currentPhotoUrl,
  onSelectPhoto,
  extraPhotos = [],
}) => {
  const { tr } = useI18n();
  const [photos, setPhotos] = useState<string[]>(BUILTIN_PROFILE_PHOTOS);
  const [selected, setSelected] = useState<string>(
    currentPhotoUrl || BUILTIN_PROFILE_PHOTOS[0]
  );
  const [category, setCategory] = useState<AvatarCategory>('all');

  useEffect(() => {
    if (isOpen) {
      const merged = Array.from(
        new Set([...extraPhotos.filter(Boolean), ...BUILTIN_PROFILE_PHOTOS])
      );
      setPhotos(merged);
      setSelected(currentPhotoUrl || merged[0] || BUILTIN_PROFILE_PHOTOS[0]);

      fetch('/profile_photos_manifest.json')
        .then((res) => res.json())
        .then((data: string[]) => {
          if (Array.isArray(data) && data.length > 0) {
            const validSet = new Set(data);
            const filteredExtras = extraPhotos.filter(Boolean);
            const allUnique = Array.from(
              new Set([...filteredExtras, ...data, ...BUILTIN_PROFILE_PHOTOS.filter((p) => validSet.has(p))])
            );
            setPhotos(allUnique);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, currentPhotoUrl, extraPhotos]);

  const counts = useMemo(() => {
    let c3d = 0;
    let cCar = 0;
    let cFlags = 0;
    for (const p of photos) {
      const cat = getAvatarCategory(p);
      if (cat === '3d') c3d++;
      else if (cat === 'caricature') cCar++;
      else cFlags++;
    }
    return { all: photos.length, c3d, cCar, cFlags };
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    if (category === 'all') return photos;
    return photos.filter((p) => getAvatarCategory(p) === category);
  }, [photos, category]);

  if (!isOpen) return null;

  const handleChoosePhoto = (photo: string) => {
    sound.playClick();
    setSelected(photo);
    onSelectPhoto(photo);
  };

  const handleSaveAndClose = () => {
    sound.playClick();
    if (selected) {
      onSelectPhoto(selected);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl cartoon-wood-board rounded-[30px] border-[3px] border-[#fbbf24] shadow-[0_24px_65px_rgba(0,0,0,0.95)] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-2 border-[#451a03] bg-gradient-to-r from-[#2c1206] via-[#3d1b0a] to-[#2c1206] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border-[2.5px] border-[#fde047] bg-[#180c05] flex items-center justify-center shadow-lg flex-shrink-0">
              {selected ? (
                <img
                  src={selected.startsWith('data:') ? selected : encodeURI(selected)}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-6 h-6 text-[#fde047]" />
              )}
            </div>
            <div>
              <h2
                className="text-lg sm:text-2xl font-fun font-black text-[#fef08a] uppercase tracking-wider flex items-center gap-2 leading-none"
                style={{
                  paintOrder: 'stroke fill',
                  WebkitTextStroke: '3px #1f0901',
                  textShadow: '0 2px 0 #1f0901',
                }}
              >
                {tr('ESCOLHER FOTO DE PERFIL')}
                <Camera className="w-5 h-5 text-amber-400" />
              </h2>
              <p className="text-[11px] sm:text-xs text-amber-200/90 font-bold mt-1">
                {tr('Caramelos 3D, Caricaturas BR e Bandeiras — clique para equipar na hora!')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="w-10 h-10 rounded-xl cartoon-btn-red flex items-center justify-center text-white cursor-pointer flex-shrink-0"
          >
            <X className="w-5 h-5 stroke-[3]" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#1b0b04] border-b border-[#451a03] flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `${tr('Todos')} (${counts.all})` },
              { id: '3d', label: `${tr('3D & Caramelo')} (${counts.c3d})` },
              { id: 'caricature', label: `${tr('Caricaturas BR')} (${counts.cCar})` },
              { id: 'flags', label: `${tr('Bandeiras')} (${counts.cFlags})` },
            ] as const
          ).map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setCategory(tab.id);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wide transition-all cursor-pointer border ${
                  active
                    ? 'bg-gradient-to-b from-[#fbbf24] to-[#d97706] text-[#2c1206] border-[#fef08a] shadow-md'
                    : 'bg-[#2a1207] text-amber-200/80 border-amber-500/30 hover:border-amber-400/70 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content — Grade de Ícones de Perfil */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 garage-custom-scrollbar bg-[#140904]/90">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 sm:gap-3.5">
            {filteredPhotos.map((photo, index) => {
              const isSelected = selected === photo;
              const safeSrc = photo.startsWith('data:') ? photo : encodeURI(photo);
              const label = tr(getAvatarLabel(photo, index));
              return (
                <button
                  key={`${photo}-${index}`}
                  type="button"
                  onClick={() => handleChoosePhoto(photo)}
                  onDoubleClick={handleSaveAndClose}
                  className={`group relative aspect-square rounded-2xl overflow-hidden transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? 'ring-4 ring-[#4ade80] scale-[1.04] shadow-[0_0_24px_rgba(74,222,128,0.65)] z-10 border-2 border-white'
                      : 'border-2 border-[#fbbf24]/45 hover:border-[#fde047] hover:scale-[1.03] opacity-95 hover:opacity-100'
                  }`}
                >
                  <img
                    src={safeSrc}
                    alt={label}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110 bg-[#271206]"
                    loading="eager"
                  />

                  <div
                    className={`absolute inset-0 transition-opacity duration-200 ${
                      isSelected
                        ? 'bg-emerald-500/15 opacity-100'
                        : 'bg-black/20 opacity-0 group-hover:opacity-100'
                    }`}
                  />

                  {isSelected && (
                    <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#22c55e] border-2 border-[#052e16] text-white flex items-center justify-center shadow-lg">
                      <Check className="w-4 h-4 stroke-[3.5]" />
                    </div>
                  )}

                  <div className="absolute bottom-1.5 left-1.5 right-1.5 flex justify-start">
                    <span className="px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-sm text-[9px] sm:text-[10px] font-black text-[#fef08a] border border-amber-400/40 truncate max-w-full">
                      {label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 border-t-2 border-[#451a03] bg-[#241007] flex items-center justify-between gap-3">
          <div className="text-xs font-bold text-amber-200/90 hidden sm:block">
            {tr('Foto selecionada:')}{' '}
            <span className="text-[#4ade80] font-black">
              {selected ? tr(getAvatarLabel(selected, Math.max(0, photos.indexOf(selected)))) : ''} ({tr('Aplicada!')})
            </span>
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleSaveAndClose}
              className="w-full sm:w-auto px-7 py-2.5 rounded-xl cartoon-btn-green font-fun font-black text-sm uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              {tr('CONFIRMAR FOTO DE PERFIL')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
