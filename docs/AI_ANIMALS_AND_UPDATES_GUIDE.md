# Especificação Técnica Completa — Expansão Brasil World, Animais 3D, Física & Efeitos (Caramelo Run)

Este documento reúne todas as diretrizes visuais, mecânicas, de cena e de animação implementadas no projeto para que qualquer I.A. de desenvolvimento possa ler e manter/atualizar o jogo sem regressões.

---

## 1. Diretriz Geral de Estilo & Engenharia
- **Estilo visual unificado:** 100% **Cartoon Cel-Shaded (`MeshToonMaterial` + rampa tonal de 4 passos) com Contorno Preto** (`BackSide` ink hull com normais médias soldadas + `EdgesGeometry` em estruturas arquitetônicas) compatível com a curvatura de horizonte (`applyWorldCurvatureToMaterial`).
- **Performance Zero-GC (60fps):** Pools reutilizáveis e `InstancedMesh` para partículas, notas, ossos e respingos; zero alocações no loop principal por frame; uso contínuo de práticas de economia de contexto e precisão (`tokenleak` e `recursive-context-pruning-token-budgeting`).
- **Acesso liberado:** Opção de **Jogar sem cadastrar** e **Entrar como Convidado** (`AuthModal` e Lobby), além de desbloqueio de todos os mapas na dificuldade **INFINITO** (ou ADM).

---

## 2. Pastas dos Modelos 3D de Animais (`public/models/animais/`)
Loader central em `src/services/animalModelLoader.ts` (aplica automaticamente `MeshToonMaterial` + textura difusa + mapa de opacidade + contorno preto `BackSide` preservando `SkinnedMesh` e animações):
- **`public/models/animais/alligator/alligator.glb`**: Jacaré 3D da Amazônia (`MeshToonMaterial` + contorno preto + deformação procedural de nado em S, abertura de mandíbula e bote).
- **`public/models/animais/buzzard/`**: Abutre 3D (`Buzzard_1_0.fbx` + texturas Diffuse/Opacity). Clipes usados: `BUZZARDALL_Soaring`, `BUZZARDALL_FlyLoop`, `BUZZARDALL_SlowLoop`, `BUZZARDALL_SlowtoLand`.
- **`public/models/animais/parrot1/`**: Arara Vermelha/Verde 3D (`Parrot_1_0.fbx` + texturas). Clipes usados: `ParrotALL_Fly`, `ParrotALL_CircleFly`.
- **`public/models/animais/parrot2/`**: Arara Azul/Amarela 3D (`Parrot-2_1_0.fbx` + texturas). Clipes usados: `Parrot-ALL_Land`, `Parrot-ALL_Idle`.
- **`public/models/animais/lizard/`**: Lagarto 3D cômico (`tuatara.fbx` + `tuatara.png`). Clipes usados: `Armature|WALK.002`, `Armature|idle`, `Armature|ATAC`.

---

## 3. Requisitos Implementados por Mapa

### 3.1. Amazônia (`amazonia` — Selva Densa, Estrada Verde Úmida, Jacaré, Araras, Mato & Lagarto na Câmera)
- **Cenário de selva fechada (`props.ts`, `scenery.ts`, `maps.ts`):**
  - Árvores colossais (`giantRainTree` e `canopyArch`) arqueando por cima da pista para fechar o céu em dossel com sombras dappled e **raios de luz volumétricos diagonais** (`buildAmazoniaSunbeams` + `getBrasilSunbeamMat`).
  - Grande diversidade de vegetação rasteira volumosa nas margens: gramas altas (`jungleGrassCluster`), samambaias (`fern`), orelhas-de-elefante (`elephantEar`), helicônias (`heliconiaCluster`), bromélias (`bromelia`) e arbustos floridos.
  - Zero árvores pequenas ou galhos invadindo o centro da rua; troncos e raízes caídos 100% assentados em `y = 0` (`Batch.cyl` corrigido para cilindros horizontais).
- **Estrada verde com lama e chão úmido (`gfx.ts`, `RunnerCanvas.tsx`):**
  - Textura `road: 'jungle'` verde musgo com trilhas de lama úmida escurecida, poças brilhantes e manchas de sombra de copa.
  - **Motoboy soltando barro pelas rodas:** pool dedicado `mudSplashInstanced` lançando torrões de barro marrom das rodas traseira/dianteira ao correr no chão úmido da Amazônia e ao cruzar poças de `mud`.
  - **Caramelo sujo suavemente de barro:** `carameloModelLoader.ts` expõe `setMudLevel(0..1)` (interpolando suavemente a cor da pelagem sem apagar os detalhes/skin), subindo gradualmente na Amazônia e nas poças de lama.
- **Jacaré da Amazônia (`world.ts`):** Substituição visual pelo `alligator.glb` com contorno preto cartoon e animação de nado, alerta e bote mantendo a lagoa nivelada no chão.
- **Mato na estrada -> Folhas na tela -> Lagarto cômico na câmera (`vehicles.ts`, `world.ts`, `TransientGameplayOverlays.tsx`, `RunnerCanvas.tsx`):**
  - Obstáculo atravessável `bush_trail` no meio da estrada da Amazônia; ao passar por ele, dispara `leaf_ambush`.
  - A tela fica coberta de folhas de selva + respingos de barro (`leafSplash` em `TransientGameplayOverlays.tsx`).
  - O **Lagarto 3D (`tuatara.fbx`)** surge preso na lente da câmera com a **barriga virada para os espectadores** (`rx = -PI/2`), caminha até o centro (`WALK.002`), para e olha de forma cômica para o público balançando a cabeça (`idle`), e logo pula para o mato lateral (`ATAC`).
- **Araras cinematográficas:**
  - `parrot1` e `parrot2` aparecem em arco cinematográfico próximo à câmera e aos personagens durante a **cutscene de entrada** do Caramelo e sobrevoam periodicamente durante a corrida na Amazônia.

### 3.2. Praias (`praia` Copacabana & `floripa`)
- **Araras voando às vezes:** Grupos/pares de araras 3D (`parrot1` / `parrot2`) cruzam periodicamente o céu e a altura das copas dos coqueiros na Orla de Copacabana e Florianópolis, além da presença cinematográfica na cutscene.

### 3.3. Sertão (`sertao`)
- **Menos cactos e estrada aberta:** Removidos cactos da pista e reduzidos nas margens; coloração alaranjada mais quente na terra, horizonte e disco solar.
- **Abutres 3D (`Buzzard_1_0.fbx`):**
  - Sobrevoando alto em círculos no céu do Sertão (`Soaring` / `FlyLoop`).
  - Pousados no topo de postes de madeira (`x = ±8.4, y = 7.42`), sobre pedras laterais e parados no meio da rua (`buzzard_road`), abrindo as asas e levantando voo quando o jogador se aproxima.

### 3.4. Outros Mapas & Física Geral (`world.ts`, `vehicles.ts`, `scenery.ts`)
- Todos os 9 mapas (`amazonia`, `sertao`, `saopaulo`, `pantanal`, `lencois`, `cerrado`, `minas`, `floripa`, `pampa`) revisados sem objetos/placas/lampiões flutuando ou buracos de terreno.
- Física completa: knock-back parabólico 3D com gravidade e quique no chão, balanço de suspensão em veículos pesados, rampa elástica em dunas (`sandbump`), atrito tátil em lama (`mud`), corrida sobre teto de carros (`onRoof`) e anti-sobreposição de veículos na mesma faixa.
