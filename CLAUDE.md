# Marginália

App pessoal (PWA) para aprender inglês lendo resumos de livros. O usuário não é programador: fale em português simples e diga exatamente o que tocar ou digitar.

## Comandos
- `npm run validate`: verifica as lições (roda também dentro do build; lição com erro não entra).
- `npm test`: testes de repetição espaçada, sessão, backup e conteúdo.
- `npm run build` e depois `NODE_PATH=$(npm root -g) npm run e2e`: sessão inteira em iPhone simulado, sem internet.

## Mapa
- `content/books/*.json`: um livro por arquivo. `content/a1-dictionary.json`: palavras A1. Toda palavra de um texto precisa estar no glossário da lição ou nesse dicionário.
- `src/lib/`: regras (srs, session, backup, content-schema). `src/session/`: etapas da sessão. `src/screens/`: abas.
- Mudou o formato dos dados? Suba a versão em `db.ts` e em `backup.ts`, e continue aceitando backups antigos.

## Regras de conteúdo
- Resumos originais; nada de copiar ou traduzir obra protegida. Trecho original só de domínio público, com fonte.
- Não inventar enredo, citação ou ideia do autor. Inglês natural.
- Nunca colocar o backup do usuário no repositório: ele é público.

## Fases
Uma por vez, esperando o retorno do usuário. 1: sessão, flashcards, backup (feita). 2: nivelamento, gostos, ajuste de nível, erros, "Sobre mim". 3: `/nova-semana`, Biblioteca, Progresso. 4: fala, inglês médico. Serviço pago só com custo informado e um "sim".
