import type { NonDefaultLanguage } from './types';
import { UI_TRANSLATIONS_BATCH_1 } from './uiDictBatch1';
import { UI_TRANSLATIONS_BATCH_2 } from './uiDictBatch2';
import { UI_TRANSLATIONS_BATCH_3 } from './uiDictBatch3';
import { UI_TRANSLATIONS_BATCH_4 } from './uiDictBatch4';

export type UiTranslationEntry = Record<NonDefaultLanguage, string>;

export const UI_TRANSLATIONS: Record<string, UiTranslationEntry> = {
  // Navigation & Global Header/Footer
  'Início': { en: 'Home', es: 'Inicio', ja: 'ホーム' },
  'Loja': { en: 'Shop', es: 'Tienda', ja: 'ショップ' },
  'Ranking': { en: 'Ranking', es: 'Clasificación', ja: 'ランキング' },
  'RANKING': { en: 'RANKING', es: 'RANKING', ja: 'ランキング' },
  'Baixar App': { en: 'Get App', es: 'Descargar App', ja: 'アプリを入手' },
  'Anuncie': { en: 'Advertise', es: 'Anuncia', ja: '広告掲載' },
  'Jogar': { en: 'Play', es: 'Jugar', ja: 'プレイ' },
  'JOGAR': { en: 'PLAY', es: 'JUGAR', ja: 'プレイ' },
  'JOGAR AGORA!': { en: 'PLAY NOW!', es: '¡JUGAR AHORA!', ja: '今すぐプレイ！' },
  'Entrar': { en: 'Sign In', es: 'Entrar', ja: 'ログイン' },
  'INSTALAR APP': { en: 'INSTALL APP', es: 'INSTALAR APP', ja: 'アプリをインストール' },
  'CONFIGURAÇÕES': { en: 'SETTINGS', es: 'CONFIGURACIÓN', ja: '設定' },
  'Configurações': { en: 'Settings', es: 'Configuración', ja: '設定' },
  'VOLTAR': { en: 'BACK', es: 'VOLVER', ja: '戻る' },
  'Voltar': { en: 'Back', es: 'Volver', ja: '戻る' },
  'FECHAR': { en: 'CLOSE', es: 'CERRAR', ja: '閉じる' },
  'Fechar': { en: 'Close', es: 'Cerrar', ja: '閉じる' },
  'SALVAR & FECHAR': { en: 'SAVE & CLOSE', es: 'GUARDAR Y CERRAR', ja: '保存して閉じる' },
  'Navegação Rápida': { en: 'Quick Navigation', es: 'Navegación Rápida', ja: 'クイックナビ' },
  'Anunciar sua Marca no Jogo 3D': {
    en: 'Advertise Your Brand in 3D',
    es: 'Anuncia Tu Marca en el Juego 3D',
    ja: '3Dゲーム内に広告を掲載',
  },
  'Instalar App PWA no Celular / PC': {
    en: 'Install PWA App on Mobile / PC',
    es: 'Instalar App PWA en Celular / PC',
    ja: 'スマホ / PCにPWAアプリをインストール',
  },
  'Conformidade & Leis (LGPD)': {
    en: 'Compliance & Privacy Laws',
    es: 'Cumplimiento y Privacidad',
    ja: '法令遵守＆プライバシー規定',
  },
  'Política de Privacidade (LGPD)': {
    en: 'Privacy Policy',
    es: 'Política de Privacidad',
    ja: 'プライバシーポリシー',
  },
  'Termos e Condições de Uso': {
    en: 'Terms & Conditions of Use',
    es: 'Términos y Condiciones de Uso',
    ja: '利用規約',
  },
  'Política de Cookies': {
    en: 'Cookie Policy',
    es: 'Política de Cookies',
    ja: 'クッキーポリシー',
  },
  'Identificação da Empresa': {
    en: 'Company Details',
    es: 'Datos de la Empresa',
    ja: '運営会社情報',
  },
  'Classificação Indicativa 10 Anos': {
    en: 'Rated 10+ • Mild Fantasy Action',
    es: 'Clasificación +10 Años',
    ja: '対象年齢10歳以上',
  },
  'Violência Fantasiosa Leve • Sem Apostas': {
    en: 'Mild Cartoon Action • No Gambling',
    es: 'Acción Cartoon Ligera • Sin Apuestas',
    ja: '軽度なアニメアクション・賭博要素なし',
  },
  'Desenvolvido com': {
    en: 'Crafted with',
    es: 'Desarrollado con',
    ja: '心を込めて開発',
  },
  'para a comunidade de games brasileira.': {
    en: 'for the global gaming community.',
    es: 'para la comunidad gamer.',
    ja: '世界中のゲームファンへ。',
  },

  // Language Selector
  'IDIOMA / LANGUAGE': {
    en: 'LANGUAGE / IDIOMA',
    es: 'IDIOMA / LANGUAGE',
    ja: '言語 / LANGUAGE',
  },
  'Escolha o idioma completo do jogo (menu, falas, troféus e gameplay)': {
    en: 'Choose the full game language (menu, speeches, trophies & gameplay)',
    es: 'Elige el idioma completo del juego (menú, diálogos, trofeos y gameplay)',
    ja: 'ゲーム全体の言語を選択（メニュー、セリフ、トロフィー、ゲームプレイ）',
  },

  // Home & Menu Hero
  'Caramelo Brasileiro': {
    en: 'Brazilian Caramelo',
    es: 'Caramelo Brasileño',
    ja: 'ブラジルのカラメロ',
  },
  'Quer divulgar sua marca nas ruas 3D? Anuncie Aqui': {
    en: 'Want to showcase your brand on the 3D streets? Advertise Here',
    es: '¿Quieres anunciar tu marca en las calles 3D? Anuncia Aquí',
    ja: '3Dの街角に広告を出しませんか？広告掲載はこちら',
  },
  'Ver na Loja': { en: 'View in Shop', es: 'Ver en Tienda', ja: 'ショップで見る' },
  'Ver Ranking Completo': { en: 'View Full Ranking', es: 'Ver Ranking Completo', ja: '総合ランキングを見る' },
  'Cenários & Missões 3D': { en: '3D Maps & Missions', es: 'Escenarios y Misiones 3D', ja: '3Dステージ＆ミッション' },
  'Carregando mapa 3D...': { en: 'Loading 3D map...', es: 'Cargando mapa 3D...', ja: '3Dマップを読み込み中...' },
  'Colaboradores & Criadores Oficiais': {
    en: 'Official Contributors & Creators',
    es: 'Colaboradores y Creadores Oficiales',
    ja: '公式クリエイター＆制作協力',
  },
  'Estúdio Gamefy Oficial': { en: 'Official Gamefy Studio', es: 'Estudio Gamefy Oficial', ja: '公式 Gamefy スタジオ' },
  'Correr na Quebrada': { en: 'Run the Streets', es: 'Correr en el Barrio', ja: 'ストリートを駆け抜けろ' },
  'BAIXAR / INSTALAR NO CELULAR': {
    en: 'DOWNLOAD / INSTALL ON MOBILE',
    es: 'DESCARGAR / INSTALAR EN CELULAR',
    ja: 'スマホにインストール / ダウンロード',
  },
  'JOGAR NO NAVEGADOR': {
    en: 'PLAY IN BROWSER',
    es: 'JUGAR EN NAVEGADOR',
    ja: 'ブラウザでプレイ',
  },
  '🔄 ARRASTE PARA GIRAR 360°': {
    en: '🔄 DRAG TO ROTATE 360°',
    es: '🔄 ARRASTRA PARA GIRAR 360°',
    ja: '🔄 ドラッグで360°回転',
  },

  // Modes & Maps & Difficulties
  'MODO MOTO': { en: 'MOTO MODE', es: 'MODO MOTO', ja: 'バイクモード' },
  'MODO CARAMELO': { en: 'CARAMELO MODE', es: 'MODO CARAMELO', ja: 'カラメロモード' },
  'ENTREGADOR MOTOBOY': { en: 'MOTOBOY COURIER', es: 'REPARTIDOR MOTOBOY', ja: 'バイク便ライダー' },
  'CACHORRO CARAMELO': { en: 'CARAMELO DOG', es: 'PERRO CARAMELO', ja: '野良犬カラメロ' },
  '🛵 FUGA DE MOTO': { en: '🛵 MOTO ESCAPE', es: '🛵 FUGA EN MOTO', ja: '🛵 バイクで逃走' },
  '🔥 CONTROLAR CARAMELO DO MAU': {
    en: '🔥 PLAY AS DEVIL CARAMELO',
    es: '🔥 CONTROLAR CARAMELO DEMONÍACO',
    ja: '🔥 デビル・カラメロを操作',
  },
  'Fácil': { en: 'Easy', es: 'Fácil', ja: 'イージー' },
  'Médio': { en: 'Medium', es: 'Medio', ja: '中級' },
  'Normal': { en: 'Normal', es: 'Normal', ja: 'ノーマル' },
  'Difícil': { en: 'Hard', es: 'Difícil', ja: 'ハード' },
  'Extremo': { en: 'Extreme', es: 'Extremo', ja: 'エクストリーム' },
  'Infinito': { en: 'Endless', es: 'Infinito', ja: 'エンドレス' },
  'HARDCORE': { en: 'HARDCORE', es: 'HARDCORE', ja: 'ハードコア' },
  'VILA TROPICAL': { en: 'TROPICAL VILLAGE', es: 'VILLA TROPICAL', ja: 'トロピカルビレッジ' },
  'PRAIA DE COPACABANA': { en: 'COPACABANA BEACH', es: 'PLAYA DE COPACABANA', ja: 'コパカバーナ海岸' },
  'INFERNO DA QUEBRADA': { en: 'HOOD INFERNO', es: 'INFIERNO DEL BARRIO', ja: '地獄のストリート' },
  'CORRER!': { en: 'RACE!', es: '¡CORRER!', ja: 'スタート！' },
  'TROCAR FOTO': { en: 'CHANGE PHOTO', es: 'CAMBIAR FOTO', ja: '写真を変更' },
  'TELA CHEIA': { en: 'FULLSCREEN', es: 'PANTALLA COMPLETA', ja: '全画面' },
  'VER': { en: 'VIEW', es: 'VER', ja: 'プレビュー' },
  'AMPLIAR': { en: 'EXPAND', es: 'AMPLIAR', ja: '拡大' },

  // Prewarm Bot & Loading
  'BOT RENDERIZADOR 3D': {
    en: '3D PRE-RENDER BOT',
    es: 'BOT RENDERIZADOR 3D',
    ja: '3D先読みレンダリングボット',
  },
  'Bot automático percorrendo e pré-renderizando o mapa...': {
    en: 'Auto-bot scanning and pre-rendering the full 3D track...',
    es: 'Bot automático recorriendo y pre-renderizando el escenario 3D...',
    ja: 'ボットがコースを先行走行して3Dシェーダーを最適化中...',
  },
  'Cenário pré-renderizado! Entrando na pista...': {
    en: 'Track pre-rendered! Entering gameplay...',
    es: '¡Escenario listo! Entrando en la pista...',
    ja: 'コースの先読み完了！ゲームを開始します...',
  },

  // Gameplay Controls & HUD
  'PULAR': { en: 'JUMP', es: 'SALTAR', ja: 'ジャンプ' },
  'GRAU': { en: 'WHEELIE', es: 'CABALLITO', ja: 'ウィリー' },
  'MORDER': { en: 'BITE', es: 'MORDER', ja: '噛む' },
  'LASER!': { en: 'LASER!', es: '¡LÁSER!', ja: 'レーザー！' },
  'BOTE!': { en: 'LUNGE!', es: '¡ATAQUE!', ja: '飛びつき！' },
  'ARREMESSAR': { en: 'THROW', es: 'LANZAR', ja: '投げる' },
  'PIZZA!': { en: 'PIZZA!', es: '¡PIZZA!', ja: 'ピザ！' },
  'ENERGIA': { en: 'STAMINA', es: 'ENERGÍA', ja: 'スタミナ' },
  'PRECISÃO': { en: 'PRECISION', es: 'PRECISIÓN', ja: 'タイミング' },
  'DISTÂNCIA': { en: 'DISTANCE', es: 'DISTANCIA', ja: '距離' },
  'PIZZAS': { en: 'PIZZAS', es: 'PIZZAS', ja: 'ピザ' },
  'ALMAS': { en: 'SOULS', es: 'ALMAS', ja: '魂' },
  'KM/H': { en: 'KM/H', es: 'KM/H', ja: 'KM/H' },
  'PAUSAR': { en: 'PAUSE', es: 'PAUSA', ja: '一時停止' },
  'VINDO': { en: 'INCOMING', es: 'VIENE', ja: '接近中' },
  '💥 CAIU NA CALÇADA! PEGUE O MOTOBOY AGORA!': {
    en: '💥 DOWN ON THE SIDEWALK! CATCH THE MOTOBOY NOW!',
    es: '💥 ¡CAYÓ EN LA ACERA! ¡ATRAPA AL MOTOBOY AHORA!',
    ja: '💥 歩道に転倒！今すぐバイク便を捕まえろ！',
  },
  '🚨 FAIXA VERMELHA NO CHÃO! DESVIE!': {
    en: '🚨 RED DANGER LANE! DODGE NOW!',
    es: '🚨 ¡CARRIL ROJO DE PELIGRO! ¡ESQUIVA!',
    ja: '🚨 赤い危険レーン！回避せよ！',
  },
  '⚡ ESQUIVA PERFEITA! +120 PTS!': {
    en: '⚡ PERFECT DODGE! +120 PTS!',
    es: '⚡ ¡ESQUIVE PERFECTO! +120 PTS!',
    ja: '⚡ パーフェクト回避！+120 PTS!',
  },
  'ATAQUES DE LAVA (-50% VIDA)': {
    en: 'LAVA ATTACKS (-50% HP)',
    es: 'ATAQUES DE LAVA (-50% VIDA)',
    ja: '溶岩攻撃（体力-50%）',
  },
  '80 ALMAS PARA LIBERTAR': {
    en: '80 SOULS TO FREE',
    es: '80 ALMAS POR LIBERAR',
    ja: '解放すべき80の魂',
  },
  'BAFORADA DE FOGO!': {
    en: 'FIRE BREATH!',
    es: '¡ALIENTO DE FUEGO!',
    ja: '炎のブレス！',
  },

  // Control Scheme Modal & Drag Tutorial
  'PRIMEIRA VEZ NA CORRIDA': {
    en: 'FIRST TIME ON THE TRACK',
    es: 'PRIMERA VEZ EN LA PISTA',
    ja: '初プレイの操作選択',
  },
  'ESCOLHA COMO CONTROLAR': {
    en: 'CHOOSE YOUR CONTROLS',
    es: 'ELIGE TUS CONTROLES',
    ja: '操作方法を選択',
  },
  'Você pode': { en: 'You can', es: 'Puedes', ja: 'いつでも' },
  'trocar quando quiser nas Configurações': {
    en: 'switch anytime in Settings',
    es: 'cambiar cuando quieras en Configuración',
    ja: '設定画面からいつでも変更可能',
  },
  'Configurações → Controles': {
    en: 'Settings → Controls',
    es: 'Configuración → Controles',
    ja: '設定 → コントロール',
  },
  'ARRASTAR O DEDO': { en: 'SWIPE & DRAG', es: 'DESLIZAR EL DEDO', ja: '指スライド操作' },
  'Morder / Pizza': { en: 'Bite / Pizza', es: 'Morder / Pizza', ja: '噛む / ピザ投げ' },
  'BOTÕES NA TELA': { en: 'ON-SCREEN BUTTONS', es: 'BOTONES EN PANTALLA', ja: '画面ボタン操作' },
  'Setas + Pulo + Ação': {
    en: 'Arrows + Jump + Action',
    es: 'Flechas + Salto + Acción',
    ja: '左右矢印 + ジャンプ + アクション',
  },
  'RECOMENDADO': { en: 'RECOMMENDED', es: 'RECOMENDADO', ja: 'おすすめ' },
  'CLÁSSICO': { en: 'CLASSIC', es: 'CLÁSICO', ja: 'クラシック' },
  'SEGURE E DESLIZE': {
    en: 'HOLD & DRAG',
    es: 'MANTÉN Y DESLIZA',
    ja: '押したままスライド',
  },
  'ESQUERDA • DIREITA • ↑ PULAR': {
    en: 'LEFT • RIGHT • ↑ JUMP',
    es: 'IZQUIERDA • DERECHA • ↑ SALTAR',
    ja: '左 • 右 • ↑ ジャンプ',
  },
  'PRONTO! PODE COMEÇAR!': {
    en: 'READY! START PLAYING!',
    es: '¡LISTO! ¡PUEDES EMPEZAR!',
    ja: '準備完了！プレイ開始！',
  },

  // Pause Modal
  'JOGO PAUSADO': { en: 'GAME PAUSED', es: 'JUEGO EN PAUSA', ja: 'ポーズ中' },
  'Continuar Corrida': { en: 'Resume Race', es: 'Reanudar Carrera', ja: 'レースを再開' },
  'Configurações & Gráficos': {
    en: 'Settings & Graphics',
    es: 'Configuración y Gráficos',
    ja: '設定＆グラフィック',
  },
  'ENTREGAR +40 PIZZAS DE UMA VEZ': {
    en: 'DELIVER +40 PIZZAS AT ONCE',
    es: 'ENTREGAR +40 PIZZAS DE UNA VEZ',
    ja: 'ピザを+40枚一括配達',
  },
  'Reiniciar Corrida': { en: 'Restart Run', es: 'Reiniciar Carrera', ja: 'やり直す' },
  'Sair para o Menu': { en: 'Exit to Menu', es: 'Salir al Menú', ja: 'メニューに戻る' },

  // Settings Modal
  'CONTROLES': { en: 'CONTROLS', es: 'CONTROLES', ja: '操作' },
  'GRÁFICOS': { en: 'GRAPHICS', es: 'GRÁFICOS', ja: '画質' },
  'ÁUDIO': { en: 'AUDIO', es: 'AUDIO', ja: 'サウンド' },
  'CLIMA': { en: 'SKY / TIME', es: 'CLIMA', ja: '時間帯' },
  'DEV': { en: 'DEV', es: 'DEV', ja: '開発' },
  'CONTA': { en: 'ACCOUNT', es: 'CUENTA', ja: 'アカウント' },
  'MODO DE CONTROLE NA GAMEPLAY': {
    en: 'GAMEPLAY CONTROL MODE',
    es: 'MODO DE CONTROL EN GAMEPLAY',
    ja: 'ゲーム中の操作モード',
  },
  'EXIBIR SETAS E GRAU (MODO BOTÕES)': {
    en: 'SHOW ARROWS & WHEELIE (BUTTONS MODE)',
    es: 'MOSTRAR FLECHAS Y CABALLITO (MODO BOTONES)',
    ja: '矢印＆ウィリーボタンを表示（ボタンモード）',
  },
  'OPACIDADE DOS BOTÕES NA TELA': {
    en: 'ON-SCREEN BUTTON OPACITY',
    es: 'OPACIDAD DE BOTONES EN PANTALLA',
    ja: '画面ボタンの透明度',
  },
  'TAMANHO DOS BOTÕES NA TELA': {
    en: 'ON-SCREEN BUTTON SIZE',
    es: 'TAMAÑO DE BOTONES EN PANTALLA',
    ja: '画面ボタンのサイズ調整',
  },
  'Compacto': { en: 'Compact', es: 'Compacto', ja: 'コンパクト' },
  'Padrão': { en: 'Default', es: 'Estándar', ja: '標準' },
  'Grande': { en: 'Large', es: 'Grande', ja: '大' },
  'Extra': { en: 'Extra', es: 'Extra', ja: '特大' },
  'Organização inteligente sem sobreposição': {
    en: 'Smart non-overlapping HUD scaling',
    es: 'Escala inteligente sin superposición',
    ja: '重なり防止のスマートレイアウト調整',
  },
  'ÁUDIO GERAL DO JOGO': { en: 'MASTER GAME AUDIO', es: 'AUDIO GENERAL DEL JUEGO', ja: 'ゲーム全体音量' },
  'Efeitos sonoros, motor da moto, pulos e moedas': {
    en: 'Sound effects, bike engine, jumps & coins',
    es: 'Efectos de sonido, motor, saltos y monedas',
    ja: '効果音、エンジン音、ジャンプ、コイン音',
  },
  'HORÁRIO & ILUMINAÇÃO DO CENÁRIO': {
    en: 'TIME OF DAY & LIGHTING',
    es: 'HORARIO E ILUMINACIÓN DEL ESCENARIO',
    ja: '時間帯とライティング',
  },
  'DIA': { en: 'DAY', es: 'DÍA', ja: '昼' },
  'PÔR DO SOL': { en: 'SUNSET', es: 'ATARDECER', ja: '夕方' },
  'NOITE': { en: 'NIGHT', es: 'NOCHE', ja: '夜' },
  'FERRAMENTAS DE DESENVOLVEDOR': {
    en: 'DEVELOPER TOOLS',
    es: 'HERRAMIENTAS DE DESARROLLO',
    ja: '開発者ツール',
  },
  '+10.000 OSSOCOINS (TESTE)': {
    en: '+10,000 OSSOCOINS (TEST)',
    es: '+10.000 OSSOCOINS (PRUEBA)',
    ja: '+10,000 ボーンコイン（テスト）',
  },
  'LIBERAR HARDCORE & MODO INFINITO (TESTE)': {
    en: 'UNLOCK HARDCORE & ENDLESS (TEST)',
    es: 'DESBLOQUEAR HARDCORE E INFINITO (PRUEBA)',
    ja: 'ハードコア＆エンドレス解放（テスト）',
  },
  'GALERIA 3D & FOTOS': { en: '3D GALLERY & PHOTOS', es: 'GALERÍA 3D Y FOTOS', ja: '3Dギャラリー＆写真' },
  'PORTAL DE DIVULGAÇÃO & MARKETING': {
    en: 'PROMO & MARKETING PORTAL',
    es: 'PORTAL DE PROMOCIÓN Y MARKETING',
    ja: '広告＆マーケティングポータル',
  },
  'MUDAR FOTO DO PERFIL': { en: 'CHANGE PROFILE PHOTO', es: 'CAMBIAR FOTO DE PERFIL', ja: 'プロフィール写真を変更' },
  'SAIR DA CONTA ATUAL': { en: 'SIGN OUT CURRENT ACCOUNT', es: 'CERRAR SESIÓN ACTUAL', ja: 'ログアウト' },

  // Trophies Modal & Cinematic Zoom
  'SALA DE TROFÉUS': { en: 'TROPHY ROOM', es: 'SALA DE TROFEOS', ja: 'トロフィールーム' },
  'Conquiste troféus 3D exclusivos do Papelão ao Diamante': {
    en: 'Earn exclusive 3D trophies from Cardboard to Diamond',
    es: 'Gana trofeos 3D exclusivos del Cartón al Diamante',
    ja: 'ダンボールからダイヤまで限定3Dトロフィーを集めよう',
  },
  'BLOQUEADO': { en: 'LOCKED', es: 'BLOQUEADO', ja: '未獲得' },
  'DESBLOQUEADO': { en: 'UNLOCKED', es: 'DESBLOQUEADO', ja: '獲得済み' },
  'CONQUISTADO': { en: 'EARNED', es: 'CONQUISTADO', ja: '獲得済み' },
  'ORDEM: POR TIER': { en: 'ORDER: BY TIER', es: 'ORDEN: POR NIVEL', ja: '並び替え：ランク順' },
  'ORDEM: ALFABÉTICA': { en: 'ORDER: A–Z', es: 'ORDEN: A–Z', ja: '並び替え：名前順' },
  'ZOOM 3D FRONTAL': { en: 'FRONT 3D ZOOM', es: 'ZOOM 3D FRONTAL', ja: '正面3Dズーム' },
  'Ver de perto': { en: 'Inspect up close', es: 'Ver de cerca', ja: '拡大表示' },
  'Centralizar Frente': { en: 'Center Front View', es: 'Centrar de Frente', ja: '正面リセット' },
  'Arraste para girar • Ajuste o zoom cinematográfico': {
    en: 'Drag to orbit • Adjust cinematic front zoom',
    es: 'Arrastra para girar • Ajusta el zoom cinematográfico',
    ja: 'ドラッグで回転 • シネマティックズーム調整',
  },
  'Fechar Zoom': { en: 'Exit Zoom', es: 'Salir del Zoom', ja: '拡大を閉じる' },
  'Toque em um troféu para abrir o Zoom Cinematográfico na frente': {
    en: 'Tap any trophy to open a front-facing Cinematic Zoom view',
    es: 'Toca un trofeo para abrir el Zoom Cinematográfico frontal',
    ja: 'トロフィーをタップして正面シネマティックズームを表示',
  },

  // Game Over / Victory / Hardcore Victory / Powers
  'Total de Almas Salvas': { en: 'Total Souls Saved', es: 'Total de Almas Salvadas', ja: '救出した魂の総数' },
  'Missão Extrema 100% Cumprida': {
    en: 'Extreme Mission 100% Completed',
    es: 'Misión Extrema 100% Cumplida',
    ja: 'エクストリームミッション100%達成',
  },
  'Pontos': { en: 'Score', es: 'Puntos', ja: 'スコア' },
  'Distância': { en: 'Distance', es: 'Distancia', ja: '走行距離' },
  'Tempo': { en: 'Time', es: 'Tiempo', ja: 'タイム' },
  'OssoCoins': { en: 'OssoCoins', es: 'HuesoCoins', ja: 'ボーンコイン' },
  'RECORDS': { en: 'RECORDS', es: 'RÉCORDS', ja: '自己ベスト' },
  'JOGAR NOVAMENTE': { en: 'PLAY AGAIN', es: 'JUGAR DE NUEVO', ja: 'もう一度プレイ' },
  'GARAGEM': { en: 'GARAGE', es: 'GARAJE', ja: 'ガレージ' },
  'MENU': { en: 'MENU', es: 'MENÚ', ja: 'メニュー' },
  'PRÓXIMO: VER TELA DE RECORDS': {
    en: 'NEXT: VIEW RECORDS SCREEN',
    es: 'SIGUIENTE: VER PANTALLA DE RÉCORDS',
    ja: '次へ：レコード画面を見る',
  },
  'COMPRADO! (+1)': { en: 'PURCHASED! (+1)', es: '¡COMPRADO! (+1)', ja: '購入完了！(+1)' },
  'Liberado': { en: 'Unlocked', es: 'Desbloqueado', ja: '解放済み' },
  'Bloqueado': { en: 'Locked', es: 'Bloqueado', ja: 'ロック中' },
  'EM USO': { en: 'IN USE', es: 'EN USO', ja: '使用中' },
  'EQUIPAR': { en: 'EQUIP', es: 'EQUIPAR', ja: '装備する' },
  'ATIVO': { en: 'ACTIVE', es: 'ACTIVO', ja: '有効' },
  'EQUIPADO NO JOGO': { en: 'EQUIPPED IN GAME', es: 'EQUIPADO EN EL JUEGO', ja: 'ゲームで装備中' },
  'EQUIPAR SKIN': { en: 'EQUIP SKIN', es: 'EQUIPAR SKIN', ja: 'スキンを装備' },
  'SÓ DO MAU NO HARDCORE': {
    en: 'DEVIL ONLY IN HARDCORE',
    es: 'SOLO DEMONIO EN HARDCORE',
    ja: 'ハードコア専用形態',
  },
  'ZERE O HARDCORE': { en: 'BEAT HARDCORE', es: 'COMPLETA HARDCORE', ja: 'ハードコアクリアで解放' },
  'LOJA DE PODERES': { en: 'POWERS SHOP', es: 'TIENDA DE PODERES', ja: 'パワーショップ' },
  'PODERES ESPECIAIS': { en: 'SPECIAL POWERS', es: 'PODERES ESPECIALES', ja: 'スペシャルパワー' },
  'COMPRAR': { en: 'BUY', es: 'COMPRAR', ja: '購入' },
  'USAR': { en: 'USE', es: 'USAR', ja: '使用' },

  // Ranks, Missions & Leaderboard
  'PATENTE ATUAL': { en: 'CURRENT RANK', es: 'RANGO ACTUAL', ja: '現在のランク' },
  'PROGRESSO DE PATENTE': { en: 'RANK PROGRESS', es: 'PROGRESO DE RANGO', ja: 'ランク進行状況' },
  '🛡️ 20 PATENTES': { en: '🛡️ 20 RANKS', es: '🛡️ 20 RANGOS', ja: '🛡️ 全20ランク' },
  '🎯 DESAFIOS': { en: '🎯 CHALLENGES', es: '🎯 DESAFÍOS', ja: '🎯 チャレンジ' },
  '👑 TOP JOGADORES': { en: '👑 TOP PLAYERS', es: '👑 TOP JUGADORES', ja: '👑 トッププレイヤー' },
  'CIRCUITO OFICIAL DA QUEBRADA': {
    en: 'OFFICIAL STREET CIRCUIT',
    es: 'CIRCUITO OFICIAL DEL BARRIO',
    ja: '公式ストリートサーキット',
  },
  'GLOBAL DOS PILOTOS': {
    en: 'GLOBAL RIDERS LEADERBOARD',
    es: 'RANKING GLOBAL DE PILOTOS',
    ja: '世界ランキング',
  },
  'Maior Pontuação': { en: 'High Score', es: 'Mayor Puntuación', ja: 'ハイスコア' },
  'Mordidas': { en: 'Bites', es: 'Mordidas', ja: '噛みつき数' },
  'No Grau & Desvios': { en: 'Wheelies & Dodges', es: 'Caballitos y Esquives', ja: 'ウィリー＆回避' },
  'Km Percorridos': { en: 'Distance (Km)', es: 'Km Recorridos', ja: '総走行距離 (km)' },
  '1º LUGAR • CAMPEÃO ALFA': {
    en: '1ST PLACE • ALPHA CHAMPION',
    es: '1º LUGAR • CAMPEÓN ALFA',
    ja: '1位・アルファチャンピオン',
  },
  '2º LUGAR': { en: '2ND PLACE', es: '2º LUGAR', ja: '2位' },
  '3º LUGAR': { en: '3RD PLACE', es: '3º LUGAR', ja: '3位' },
  'Pts Patente': { en: 'Rank Pts', es: 'Pts Rango', ja: 'ランクPt' },
  'Tabela Geral da Temporada': {
    en: 'Season Global Standings',
    es: 'Tabla General de Temporada',
    ja: 'シーズン総合順位表',
  },
  'Posição': { en: 'Pos.', es: 'Pos.', ja: '順位' },
  'Jogador / Skin': { en: 'Player / Skin', es: 'Jugador / Skin', ja: 'プレイヤー / スキン' },
  'Pontuação': { en: 'Score', es: 'Puntuación', ja: 'スコア' },
  'Ação': { en: 'Action', es: 'Acción', ja: '操作' },
  'Ver Perfil': { en: 'View Profile', es: 'Ver Perfil', ja: 'プロフィール' },
  'IR PARA A LOJA DE SKINS 🛍️': {
    en: 'GO TO SKINS SHOP 🛍️',
    es: 'IR A LA TIENDA DE SKINS 🛍️',
    ja: 'スキンショップへ行く 🛍️',
  },
  'Saldo:': { en: 'Balance:', es: 'Saldo:', ja: '所持金：' },
  '+ COMPRAR MOEDAS (PIX)': {
    en: '+ BUY COINS (PIX)',
    es: '+ COMPRAR MONEDAS (PIX)',
    ja: '+ コイン購入 (PIX)',
  },
  'Ranking global da quebrada': {
    en: 'Global street leaderboard',
    es: 'Ranking global del barrio',
    ja: '世界のストリート順位',
  },
  'Motoqueiros Mordidos': { en: 'Motoboys Bitten', es: 'Motoboys Mordidos', ja: '噛みついたバイク便' },
  'Terror das entregas': { en: 'Terror of deliveries', es: 'Terror de entregas', ja: '配達屋の天敵' },
  'Chineladas Desviadas': { en: 'Slippers Dodged', es: 'Chanclas Esquivadas', ja: 'かわしたスリッパ' },
  'Reflexos de vira-lata': { en: 'Stray dog reflexes', es: 'Reflejos callejeros', ja: '野生の反射神経' },
  'Distância no Asfalto': { en: 'Asphalt Distance', es: 'Distancia en Asfalto', ja: 'アスファルト走行距離' },
  'Percorridos na correria': { en: 'Covered in high-speed chases', es: 'Recorridos en la fuga', ja: '激走で駆け抜けた距離' },
  'Pagamento 100% Seguro': { en: '100% Secure Payment', es: 'Pago 100% Seguro', ja: '100%安全な決済' },
  'COMPRAR PIX': { en: 'BUY VIA PIX', es: 'COMPRAR CON PIX', ja: 'PIXで購入' },
  'Mais Raros da Garagem': { en: 'Rarest in Garage', es: 'Más Raros del Garaje', ja: 'ガレージの激レア品' },
  'Ver todos os itens': { en: 'View all items', es: 'Ver todos los ítems', ja: 'すべて見る' },

  // Auth / Profile / Modals / PWA / Legal / Errors
  '🐕 Sem Dono': { en: '🐕 Stray Dog', es: '🐕 Sin Dueño', ja: '🐕 野良犬ゲスト' },
  '🔑 Entrar': { en: '🔑 Sign In', es: '🔑 Entrar', ja: '🔑 ログイン' },
  '✨ Cadastrar': { en: '✨ Sign Up', es: '✨ Registrarse', ja: '✨ 新規登録' },
  'Seu Nickname no Jogo': { en: 'Your In-Game Nickname', es: 'Tu Apodo en el Juego', ja: 'ゲーム内ニックネーム' },
  'Gerar': { en: 'Randomize', es: 'Generar', ja: '自動生成' },
  'JOGAR COMO VIRA-LATA SEM DONO': {
    en: 'PLAY AS STRAY GUEST',
    es: 'JUGAR COMO INVITADO',
    ja: 'ゲストとしてプレイ',
  },
  'Ou conecte sua conta': {
    en: 'Or connect your account',
    es: 'O conecta tu cuenta',
    ja: 'またはアカウント連携',
  },
  'Nickname ou Email': { en: 'Nickname or Email', es: 'Apodo o Correo', ja: 'ニックネームまたはメール' },
  'Senha': { en: 'Password', es: 'Contraseña', ja: 'パスワード' },
  'ENTRAR NA MATILHA': { en: 'JOIN THE PACK', es: 'ENTRAR A LA MANADA', ja: 'ログインする' },
  'Nickname Gamer': { en: 'Gamer Nickname', es: 'Apodo Gamer', ja: 'ゲーマー名' },
  'Email (opcional)': { en: 'Email (optional)', es: 'Correo (opcional)', ja: 'メール（任意）' },
  'PACOTES DE OSSOCOINS & COTAÇÃO PIX': {
    en: 'OSSOCOINS PACKAGES & PIX RATE',
    es: 'PAQUETES DE HUESOCOINS Y COTIZACIÓN PIX',
    ja: 'ボーンコインパックとPIXレート',
  },
  'Edite os valores em R$, quantidades de OssoCoins e a cotação da compra avulsa exibidos na Loja.': {
    en: 'Edit BRL prices, OssoCoins amounts, and the custom purchase rate shown in the Store.',
    es: 'Edita los precios en R$, cantidades de HuesoCoins y la tasa de compra personalizada de la Tienda.',
    ja: 'ストアに表示される価格・コイン数・個別購入レートを編集します。',
  },
  'Valor de 1 OssoCoin na Compra Avulsa (R$)': {
    en: 'Price of 1 OssoCoin in Custom Purchase (R$)',
    es: 'Valor de 1 HuesoCoin en Compra Libre (R$)',
    ja: '個別購入の1ボーンコイン単価（R$）',
  },
  'Quantidade mínima avulsa (OssoCoins)': {
    en: 'Minimum custom amount (OssoCoins)',
    es: 'Cantidad mínima libre (HuesoCoins)',
    ja: '個別購入の最小数量（ボーンコイン）',
  },
  'Salvar Cotação': {
    en: 'Save Rate',
    es: 'Guardar Tasa',
    ja: 'レートを保存',
  },
  'Ativo': { en: 'Active', es: 'Activo', ja: '有効' },
  'Editar': { en: 'Edit', es: 'Editar', ja: '編集' },
  'Ativa na Loja': { en: 'Active in Store', es: 'Activa en Tienda', ja: 'ストアで有効' },
  'Editar Pacote': { en: 'Edit Package', es: 'Editar Paquete', ja: 'パックを編集' },
  'Selo / Tag': { en: 'Badge / Tag', es: 'Etiqueta', ja: 'タグ' },
  'Título na Transação': { en: 'Transaction Title', es: 'Título de Transacción', ja: '取引タイトル' },
  'Descrição na Loja': { en: 'Store Description', es: 'Descripción en Tienda', ja: 'ストア説明' },
  'Quantidade de OssoCoins': { en: 'OssoCoins Amount', es: 'Cantidad de HuesoCoins', ja: 'ボーンコイン数' },
  'Preço no PIX (R$)': { en: 'PIX Price (R$)', es: 'Precio PIX (R$)', ja: 'PIX価格（R$）' },
  'Pacote visível na Loja': { en: 'Package visible in Store', es: 'Paquete visible en Tienda', ja: 'ストアに表示' },
  'Salvar Pacote': { en: 'Save Package', es: 'Guardar Paquete', ja: 'パックを保存' },
  'mín.': { en: 'min.', es: 'mín.', ja: '最小' },
  'CONTA DESCONECTADA': {
    en: 'SIGNED OUT',
    es: 'DESCONECTADO',
    ja: '未ログイン',
  },
  'ENTRAR / REGISTRAR': {
    en: 'SIGN IN / REGISTER',
    es: 'ENTRAR / REGISTRARSE',
    ja: 'ログイン / 登録',
  },
  'Entrar ou Registrar Conta': {
    en: 'Sign in or Register Account',
    es: 'Iniciar sesión o Registrarse',
    ja: 'アカウントにログインまたは登録',
  },
  'BAIXAR NA GOOGLE PLAY': {
    en: 'GET IT ON GOOGLE PLAY',
    es: 'DESCARGAR EN GOOGLE PLAY',
    ja: 'GOOGLE PLAY で入手',
  },
  'Baixar no Celular': {
    en: 'Download on Mobile',
    es: 'Descargar en el Celular',
    ja: 'モバイルでダウンロード',
  },
  'Google Play (Android) ou Web App no navegador': {
    en: 'Google Play (Android) or Web App in browser',
    es: 'Google Play (Android) o Web App en el navegador',
    ja: 'Google Play（Android）またはブラウザWebアプリ',
  },
  'QR Code da Google Play': {
    en: 'Google Play QR Code',
    es: 'Código QR de Google Play',
    ja: 'Google Play QRコード',
  },
  'Baixe direto na Google Play Store ou aponte a câmera para o QR Code.': {
    en: 'Download directly from the Google Play Store or scan the QR Code.',
    es: 'Descarga directamente desde Google Play Store o escanea el código QR.',
    ja: 'Google Play ストアから直接ダウンロードするか、QRコードを読み取ってください。',
  },
  'Instalar App Agora (1 Clique)': {
    en: 'Install App Now (1 Click)',
    es: 'Instalar App Ahora (1 Clic)',
    ja: '今すぐアプリをインストール（1クリック）',
  },
  'Instalar direto pelo navegador': {
    en: 'Install directly via browser',
    es: 'Instalar directamente desde el navegador',
    ja: 'ブラウザから直接インストール',
  },
  'Menu (⋮) → Instalar aplicativo': {
    en: 'Menu (⋮) → Install app',
    es: 'Menú (⋮) → Instalar aplicación',
    ja: 'メニュー（⋮）→ アプリをインストール',
  },
  'Compartilhar →': {
    en: 'Share →',
    es: 'Compartir →',
    ja: '共有 →',
  },
  'Tela de Início': {
    en: 'Add to Home Screen',
    es: 'Pantalla de Inicio',
    ja: 'ホーム画面に追加',
  },
  'Baixe na Google Play ou Jogue no Navegador!': {
    en: 'Get it on Google Play or Play in Browser!',
    es: '¡Descárgalo en Google Play o Juega en el Navegador!',
    ja: 'Google Play でダウンロード、またはブラウザでプレイ！',
  },
  'Download direto para Android pela loja oficial ou partida instantânea no navegador com progresso sincronizado.': {
    en: 'Direct Android download from the official store or instant browser play with synced progress.',
    es: 'Descarga directa para Android desde la tienda oficial o juego instantáneo en el navegador con progreso sincronizado.',
    ja: '公式ストアからのAndroid直接ダウンロード、または進行状況が同期されるブラウザプレイ。',
  },
  'IPHONE / PWA': {
    en: 'IPHONE / PWA',
    es: 'IPHONE / PWA',
    ja: 'IPHONE / PWA',
  },
  'CRIAR CONTA & JOGAR': {
    en: 'CREATE ACCOUNT & PLAY',
    es: 'CREAR CUENTA Y JUGAR',
    ja: 'アカウント作成してプレイ',
  },
  'Cadastre-se ou entre na sua conta para jogar e ganhar OssoCoins!': {
    en: 'Create an account or sign in to play and earn OssoCoins!',
    es: '¡Regístrate o inicia sesión para jugar y ganar HuesoCoins!',
    ja: 'プレイしてボーンコインを獲得するには登録またはログインしてください！',
  },
  'Registre-se ou entre na sua conta para jogar!': {
    en: 'Register or sign in to your account to play!',
    es: '¡Regístrate o inicia sesión en tu cuenta para jugar!',
    ja: 'プレイするにはアカウント登録またはログインしてください！',
  },
  'CRIAR CONTA & GANHAR 250 OSSOCOINS': {
    en: 'CREATE ACCOUNT & GET 250 OSSOCOINS',
    es: 'CREAR CUENTA Y GANAR 250 HUESOCOINS',
    ja: 'アカウント作成で250ボーンコイン獲得',
  },
  'Aceitar Todos': { en: 'Accept All', es: 'Aceptar Todos', ja: 'すべて同意' },
  'Termos e Condições': { en: 'Terms & Conditions', es: 'Términos y Condiciones', ja: '利用規約' },
  'OBRIGATÓRIO': { en: 'REQUIRED', es: 'OBLIGATORIO', ja: '必須' },
  'Levantar e Recomeçar': { en: 'Get Back Up & Restart', es: 'Levantarse y Reiniciar', ja: '立ち直って再スタート' },
  'BAIXAR': { en: 'DOWNLOAD', es: 'DESCARGAR', ja: 'ダウンロード' },
  'LINK': { en: 'COPY LINK', es: 'COPIAR ENLACE', ja: 'リンクをコピー' },
  'WHATSAPP': { en: 'WHATSAPP', es: 'WHATSAPP', ja: 'WHATSAPP' },
  'STORIES': { en: 'STORIES', es: 'STORIES', ja: 'ストーリーズ' },
  'Diária': { en: 'Daily', es: 'Diaria', ja: 'デイリー' },
  'Semanal': { en: 'Weekly', es: 'Semanal', ja: '週間' },
  'Temporada': { en: 'Season', es: 'Temporada', ja: 'シーズン' },
  'RESGATAR': { en: 'CLAIM', es: 'RECLAMAR', ja: '報酬を受取' },
  'RESGATADA': { en: 'CLAIMED', es: 'RECLAMADA', ja: '受取済み' },
  'EM ANDAMENTO': { en: 'IN PROGRESS', es: 'EN PROGRESO', ja: '進行中' },
  ...UI_TRANSLATIONS_BATCH_1,
  ...UI_TRANSLATIONS_BATCH_2,
  ...UI_TRANSLATIONS_BATCH_3,
  ...UI_TRANSLATIONS_BATCH_4,
};

const REGEX_TRANSLATION_RULES: Array<{
  pattern: RegExp;
  render: (match: RegExpExecArray, lang: NonDefaultLanguage) => string;
}> = [
  {
    pattern: /^TROFÉUS\s*•\s*(\d+)\s*\/\s*(\d+)$/i,
    render: (m, lang) =>
      lang === 'en'
        ? `TROPHIES • ${m[1]}/${m[2]}`
        : lang === 'es'
          ? `TROFEOS • ${m[1]}/${m[2]}`
          : `トロフィー • ${m[1]}/${m[2]}`,
  },
  {
    pattern: /^Fase\s+(\d+)\s*•\s*(.+)$/i,
    render: (m, lang) =>
      lang === 'en'
        ? `Stage ${m[1]} • ${m[2]}`
        : lang === 'es'
          ? `Fase ${m[1]} • ${m[2]}`
          : `ステージ ${m[1]} • ${m[2]}`,
  },
  {
    pattern: /^COMPRAR\s*•\s*(.+)$/i,
    render: (m, lang) =>
      lang === 'en' ? `BUY • ${m[1]}` : lang === 'es' ? `COMPRAR • ${m[1]}` : `購入 • ${m[1]}`,
  },
  {
    pattern: /^Restam\s+(\d+)\s+pizzas?$/i,
    render: (m, lang) =>
      lang === 'en'
        ? `${m[1]} pizzas left`
        : lang === 'es'
          ? `Faltan ${m[1]} pizzas`
          : `残りピザ ${m[1]}枚`,
  },
  {
    pattern: /^(\d+)\s*km\/h$/i,
    render: (m) => `${m[1]} km/h`,
  },
];

export function translateUiText(ptText: string, lang: 'pt' | NonDefaultLanguage): string {
  if (!ptText || lang === 'pt') return ptText;
  const trimmed = ptText.trim();
  const exact = UI_TRANSLATIONS[trimmed];
  if (exact) return exact[lang];

  for (const rule of REGEX_TRANSLATION_RULES) {
    const m = rule.pattern.exec(trimmed);
    if (m) return rule.render(m, lang);
  }
  return ptText;
}
