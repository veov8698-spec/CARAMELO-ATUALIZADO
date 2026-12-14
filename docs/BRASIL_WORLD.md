# CARAMELO RUN 3D — BRASIL WORLD EXPANSION

Branch de trabalho: `feature/brasil-world-expansion` · Backup: branch `backup/pre-brasil-world-expansion` + tag `backup-pre-brasil-world` (+ `caramelo-backup-src.tgz`).

## Inventário dos mapas antigos
| Mapa | Estado | Destino |
|---|---|---|
| `favela` (Rio · Cristo & Favela) | jogável | preservado intacto; atalho "Rio Clássico" no menu |
| `praia` (Copacabana 3D) | jogável | preservado = **Mapa 02** do Brasil World (+ céu realista com cúmulos) |
| `inferno` (Hardcore) | jogável (modo extremo / infinito) | preservado intacto |
| 8 cartões bloqueados (placeholders sem cena) | só imagem borrada | substituídos por mapas reais |

## Arquitetura dos 4 agentes (contratos em `src/game/brasil/`)
| Agente | Arquivos próprios | Entrega |
|---|---|---|
| 1 · Brasil World Designer | `maps.ts` | identidade, paletas, céu/luz/névoa, horizonte, pesos de segmentos, desbloqueio |
| 2 · Procedural Map Engineer | `gfx.ts`, `scenery.ts`, parte de `world.ts` | Batch/merge de geometria, texturas de estrada, domo de céu + cúmulos, horizonte em camadas, streaming por segmentos com seed, pooling |
| 3 · Regional Assets & Animation | `props.ts`, `vehicles.ts` | vegetação regional, construções, veículos com rodas, animais com patas animadas, obstáculos, jacaré articulado |
| 4 · Gameplay, Integração & QA | `world.ts` (hazards/eventos), `ambience.ts`, patches em `RunnerCanvas.tsx` / `TropicalVilaRunner.tsx` | colisões, eventos, dano/progressão preservados, menu, som, testes |

Contrato: cada slot lateral = `Group` de 15,6 m (mesmo contrato do mapa Inferno); hazards = `{dist, x, hw, hd, h, solid, roof}`; eventos = `hit | splash | bonus | sfx | trauma`.

## Sistema procedural (todos os mapas, pista SEMPRE reta)
- Segmentos de 78–114 m: **obstáculos · veículos · ambiental · evento especial · transição**, escolhidos por pesos do mapa + dificuldade crescente (espaçamento por velocidade).
- Seed determinística por mapa (`?brasilSeed=123` na URL para reproduzir testes).
- Nada é criado de uma vez: hazards nascem a ~118 m à frente e voltam ao pool; slots laterais reciclados pelo loop do jogo (13 variantes/lado → sem repetição visível).
- Garantia de jogabilidade: no máximo 2 de 3 pistas bloqueadas por linha; obstáculos largos são baixos (saltáveis).

## Os 10 mapas
1. **Amazônia** — árvores gigantes com sapopemas, cipós, palmeiras, samambaias, macacos/araras, galhos sobre a pista, poças de lama; evento **Jacaré** (olhos acompanham, boca abre devagar, bote, mandíbula fecha, animação cômica de captura se não desviar, retorna à água se desviar; lado/posição/tempo variam).
2. **Copacabana** (original) — calçadão de ondas, mar, condomínios, aviões; agora com nuvens cúmulos.
3. **Sertão** — mandacarus, xique-xique, casas de taipa, caixa-d'água, cercas, caminhonete de madeira, carroça com burro, trator; sol gigante alaranjado, chapadas distantes; evento **comboio lento**.
4. **São Paulo** — prédios modulares (lojas, vitrines, janelas), skyline, passarela; **cruzamentos com semáforo vivo** (vermelho/verde/amarelo), fila de carros que arranca no verde, tráfego lateral no vermelho, pular e **correr sobre tetos** de carros.
5. **Pantanal** — água nas laterais, vitórias-régias, capins, ilhotas, tuiuiús/garças, pontes de madeira, manadas de capivaras, jacarés.
6. **Lençóis Maranhenses** — dunas brancas, lagoas azul/verde, restinga, trilha de areia, travessia de lagoa com respingos.
7. **Cerrado** — chapadas gigantes no horizonte, buritis, veredas, árvores retorcidas, cachoeira, emas e tatus.
8. **Minas Gerais** — casarões coloridos com sacadas, igreja barroca, ruas de pedra, arco/ponte de pedra, fuscas, carro de boi.
9. **Florianópolis** — mar + areia à direita, casas de praia à esquerda, morros, barcos, quiosques, kombis, ciclistas, surfistas.
10. **Pampa Gaúcho** — coxilhas, cercas de arame, galpões, açudes, tratores, gado/cavalo/ema, pôr do sol dourado.

(Ordem no menu: 01 Amazônia · 02 Copacabana · 03 Sertão · 04 São Paulo · 05 Pantanal · 06 Lençóis · 07 Cerrado · 08 Minas · 09 Floripa · 10 Pampa.)

## Desbloqueio (compatível com o banco atual)
Sem campo novo no MySQL/Prisma: usa `stats.maiorPontuacao` já existente. Liberados: Amazônia e Copacabana. Demais: 1.500 / 3.500 / 6.000 / 9.000 / 13.000 / 18.000 / 24.000 / 31.000 pontos. Modo ♾️ infinito libera todos (como já era). Atalho de teste: `localStorage.caramelo_unlock_all_maps = '1'`.

## Céu realista
Domo gradiente por mapa (zênite/meio/horizonte + halo e disco solar) + 18–40 nuvens cúmulos volumétricas (sprites com base sombreada, corpo e topo iluminado) com deriva; também aplicado a Rio Clássico e Copacabana. Névoa de distância, 3 camadas de relevo/horizonte com perspectiva atmosférica e chão distante (sem "fundo vazio").

## Desempenho
Geometria fundida por material (~4–5 draw calls por slot), materiais compartilhados, pooling de veículos/animais/obstáculos (`acquire/release`), streaming por distância, culling/LOD/fade herdados do loop de slots, curvatura de horizonte do jogo, fauna limitada (6–10 aves), sem `new` por frame nos caminhos quentes.

## Testes executados
- Node (esbuild): 9 mapas × 24 slots construídos; 49 builders de props/veículos/animais; 27 simulações de 120 s (3 seeds × 9 mapas, jogador ruim e saltador): sem exceções, hits/eventos/bônus gerados, pool estável.
- `vite build` OK (single-file) e checagem `tsc` filtrada: sem erros de nomes não declarados nos arquivos alterados.
- **Não foi possível** rodar navegador headless (bibliotecas do sistema ausentes no ambiente) → validação visual/FPS in-browser pendente.
