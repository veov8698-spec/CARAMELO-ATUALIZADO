# Caramelo Run 3D

Runner 3D em Three.js + React 19 + TypeScript com backend Express + Prisma (MySQL).

## Requisitos

- Node.js 20+ (ou Bun)
- MySQL (ex.: Laragon) com banco `caramelorunmoto`

## Configuração Local

1. Instale as dependências:
   `npm install` (ou `bun install`)
2. Configure o `.env` usando `.env.example` como base (`DATABASE_URL` apontando para `caramelorunmoto`, `AUTH_SECRET`, e opcionalmente `ASAAS_API_KEY` / `ASAAS_WEBHOOK_TOKEN`).
3. Gere o Prisma Client, aplique o schema e popule os dados iniciais:
   - `npm run db:generate`
   - `npm run db:push`
   - `npm run db:seed`
4. Em desenvolvimento, rode backend e frontend em terminais separados:
   - Backend (porta `3001`): `npm run server:dev`
   - Frontend (porta `3000` com proxy `/api` -> `3001`): `npm run dev`

## Validação e Build

- Typecheck: `npm run lint` (`tsc --noEmit`)
- Testes unitários: `npx tsx --test server/auth.test.ts` e `src/**/*.test.ts`
- Build de produção (`dist/` + `server.js`): `npm run build`
- Produção: `npm start`
