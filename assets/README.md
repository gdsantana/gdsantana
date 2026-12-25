# Identidade visual

O perfil segue o portfólio em https://gdsantana.dev. Os SVGs são gerados por `scripts/build-assets.ts` a partir do código do próprio portfólio (cenas, letreiro, cores e desenhos ASCII):

```sh
node scripts/build-assets.ts
```

Requer Node.js 22.18+ e o repositório `portifolio` ao lado deste, com as dependências instaladas. Para outro caminho, defina `PORTFOLIO_DIR`.

- `header.svg`: a tela de início, com o letreiro e os quatro cenários. O tema muda a cada 5 segundos, com a faixa ASCII na diagonal; com movimento reduzido, fica parado em Tokyo Rain.
- `skills/`, `links/`, `projects/` e `companies/`: tags, botões e painéis nas cores de Tokyo Rain, o tema padrão.
- As cenas usam ascii.rest; sua licença está em `ascii-rest-LICENSE.txt`.

O texto do `README.md` do perfil é mantido à mão, com base em `portifolio/src/locales/pt-BR`. Só o cartão de atividade vem de um serviço externo (streak-stats).
