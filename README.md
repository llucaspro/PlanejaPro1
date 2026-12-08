# PlanejaPro

Copiloto inteligente para planejamento pedagógico — professores geram planos de aula completos em minutos com IA.

## Stack
- Frontend: React + Vite + Tailwind + shadcn/ui
- API: Express + OpenAI (gpt-4o-mini)
- Deploy: Vercel

## Login (Supabase)
Variáveis no Vercel (Production e Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAILS`.

No painel do Supabase: Authentication → manter **Confirm email** ligado e definir a **Site URL** com o endereço do site.

Contas criadas com Firebase precisam se cadastrar de novo com o mesmo email; plano e histórico são mantidos.
