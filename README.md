# Aurach Wien: Nachtwerk

Landing page de lançamento de uma relojoaria austríaca fictícia. O objetivo da página é um só: fazer o visitante reservar um número (de 1 a 144) de um dos três modelos antes do lançamento, em 20 de março de 2027.

- **Next.js 16** (App Router) e **three.js**. Os relógios são modelados em código, sem imagens nem arquivos 3D.
- **Supabase** guarda a lista de espera. Cada número é único por modelo, garantido pelo banco.

## Rodar

```
npm install
cp .env.example .env.local   # preencha SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY
npm run dev
```

O esquema do banco está em `supabase/migrations`.

## Onde fica cada coisa

| Arquivo | O que tem |
|---|---|
| `src/watch/catalog.ts` | Nomes, textos, especificações e preços dos modelos |
| `src/watch/models.ts` | Construção dos três relógios |
| `src/watch/views.ts` | Posição, ângulo e luz do relógio em cada seção |
| `src/watch/stage.ts` | Renderização, iluminação e controle de desempenho |
| `src/app/page.tsx` | Seções e textos da página |
| `src/app/globals.css` | Cores e layout |
