# Finance OS — Dashboard (protótipo)

Protótipo navegável do **Finance OS**, um gestor financeiro pessoal para o mercado brasileiro (BRL). Esta versão cobre o **Módulo 1 — Dashboard**, respondendo às 5 perguntas-chave do produto:

1. Quanto tenho disponível hoje?
2. Quanto já está comprometido?
3. Quanto ainda vou pagar nos próximos meses?
4. Quanto posso gastar sem comprometer minhas obrigações?
5. Quanto vai sobrar no final do mês?

## O que tem aqui

- Indicador de **saúde financeira** (Saudável / Atenção / Risco) com % da renda comprometida
- **Saldo disponível** e projeção de fim de mês
- As **5 perguntas** respondidas em destaque
- **Projeção de saldo** do mês (gráfico SVG: realizado × projetado + vencimentos)
- **Contas conectadas** (simulação de Open Finance)
- **Despesas por categoria**, **dívidas/parcelas** expansíveis e **faturas de cartão**
- Card de insights de IA (assinatura esquecida, aumento incomum, antecipação)

> Dados fictícios em BRL, apenas para validar a visão do produto.

## Stack

Site estático de arquivo único (`index.html`) — HTML, CSS e JavaScript puro, sem dependências de build. Fontes via Google Fonts. Tema claro/escuro automático.

## Rodar localmente

Abra o `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Deploy

Publicado na Vercel como site estático (sem configuração de build necessária).
