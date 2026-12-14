# Plano de Ação e Melhorias — Caramelo Run

Levantamento técnico do projeto `c:\laragon\www\caramelo_run`, organizado por prioridade de execução.

---

## 1. Ambiente, Dependências e Validação (Imediato)

- [x] **Instalar dependências do projeto**
  - Dependências instaladas via `bun install` (`node_modules/` populado) e cliente Prisma gerado com `npx prisma generate`.
- [x] **Validar TypeScript, Testes e Build**
  - `npm run lint` (`tsc --noEmit`): passou (`exit 0`).
  - Suíte unitária (`npx tsx --test server/auth.test.ts src/**/*.test.ts`): `97/97` testes passando (`fail: 0`).
  - `npm run build` (`vite build` + `esbuild`): concluído sem erros, gerando `dist/` e `server.js`.
- [x] **Verificar conexão com o banco de dados MySQL (`caramelorunmoto`)**
  - Banco configurado no phpMyAdmin (`localhost / caramelorunmoto`): https://localhost/phpmyadmin/index.php?route=/database/structure&db=caramelorunmoto
  - `.env` corrigido de `viralata_run_db` para `mysql://root:@localhost:3306/caramelorunmoto`, schema sincronizado via `npx prisma db push`, seed executado (`15` usuários e `13` skins) e validado em `GET /api/status` (`database: "connected"`).
- [x] **Revisar artefatos residuais e banco de dados**
  - Arquivo SQLite legado `prisma/dev.db` removido. `server.js` mantido apenas como saída de build (`npm run build` / `npm start`).

---

## 2. Segurança e Autenticação (Concluído)

- [x] **Remover/restringir login rápido de administrador na UI**
  - Arquivo: `src/components/auth/AuthModal.tsx`
  - Botão **"Acesso Rápido Dev/VIP"** condicionado a `import.meta.env.DEV` (não é renderizado em produção).
- [x] **Implementar autenticação real com senha e sessão**
  - Arquivos: `server/auth.ts`, `server/auth.test.ts`, `server/index.ts`, `server/seed.ts`, `src/services/apiService.ts`, `src/components/auth/AuthModal.tsx`.
  - Senhas salvas com `scrypt` + salt aleatório (`hashPassword` / `verifyPassword` com migração automática de legado), tokens HMAC-SHA256 com cookie `HttpOnly` + `Authorization: Bearer`, `senha` removida das respostas (`sanitizeUserForClient`) e formulário de login/cadastro validando senha.
- [x] **Proteger todas as rotas `/api/admin/*`**
  - Todas as rotas administrativas em `server/index.ts` protegidas com `requireAuth` + `requireAdmin`; rotas de jogador validadas com `requireAuth` + `isSelfOrAdmin`; clientes admin (`AdminDashboard`, `UserManagementTab`, `FinanceTab`, `EconomyTab`, `AntiCheatTab`, `MarketingPortalModal`) atualizados para `apiService.fetchWithAuth`.
- [x] **Validar Webhook Asaas e persistir configuração**
  - `POST /api/payments/asaas/webhook` valida `asaas-access-token` via `verifyAsaasWebhookToken` (exigindo `ASAAS_WEBHOOK_TOKEN` em produção) e `GET/POST /api/admin/asaas/config` está protegido por `requireAdmin`.
- [x] **Substituir métrica mockada no painel admin**
  - `GET /api/admin/metrics` agora agrega `valorBrl` real das transações `Aprovado` do dia em `prisma.transaction.aggregate`.

---

## 3. Integração Dev (Concluído)

- [x] **Configurar proxy `/api` no Vite**
  - `vite.config.ts` atualizado com `server.proxy['/api'] -> 'http://localhost:3001'` (`changeOrigin: true`).

---

## 4. Refatoração e Manutenibilidade (Dívida Técnica)

- [ ] **Modularizar os 4 arquivos monolíticos principais** (mais de 41 mil linhas concentradas):
  - `src/game/builders.ts` (`15.735` linhas / `562 KB`): dividir por bioma/domínio (ex.: `builders/houses.ts`, `builders/beach.ts`, `builders/inferno.ts`, `builders/props.ts`, `builders/pickups.ts`).
  - `src/components/RunnerCanvas.tsx` (`13.168` linhas / `532,1 KB`): extrair sistemas do loop principal (spawner/tráfego, física/colisões, câmera/cutscenes, partículas/VFX, cena/iluminação).
  - `src/components/game/TropicalVilaRunner.tsx` (`9.841` linhas / `476,1 KB`): extrair modais (configurações, modo bloqueado, escolha de mapa/dificuldade), handlers de gameplay e barra de HUD/lobby em componentes menores.
  - `src/game/rules.ts` (`2.597` linhas / `73,4 KB`) e `src/services/rankingSystem.ts` (`2.574` linhas / `75,8 KB`): separar catálogos/especificações de dados das funções de regra e cálculo.
- [ ] **Padronizar regras de preservação 60fps / Zero-GC durante o fatiamento**
  - Manter `InstancedMesh` (`src/game/instancedPools.ts`), `freezeStaticSubtreeMatrices` (`src/game/staticMeshBatcher.ts`) e objetos temporários reutilizáveis fora do loop de animação ao extrair módulos de `RunnerCanvas.tsx`.

---

## 5. Documentação e Higienização

- [ ] **Alinhar documentação técnica com o código atual**
  - `ATUALIZACAO_COMPLETA_JOGO.txt` descreve 8 patentes e 10 Caramelos, enquanto o código atual implementa `20` patentes em `RANK_TIERS` (`src/services/rankingSystem.ts`) e `12` Caramelos em `CARAMELO_CATALOG` (`src/services/carameloModelLoader.ts`).
- [ ] **Verificar uso de serviços Gemini não referenciados no app**
  - `src/services/geminiArgonService.ts` e `src/services/geminiKeyManager.ts` (junto com 5 chaves no `.env`) só são referenciados por `scripts/testGeminiArgon.ts` e não são utilizados pelo cliente web ou servidor Express. Definir se permanecem apenas para scripts internos ou se serão removidos do `src/`.
- [x] **Atualizar `README.md`**
  - Documentado setup completo (MySQL/Prisma `caramelorunmoto`, portas `3000`/`3001`, comandos `db:push`/`db:seed`, `.env.example` e validação).
