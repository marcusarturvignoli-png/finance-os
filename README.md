# Finance OS — protótipo

Protótipo navegável do **Finance OS**, um gestor financeiro pessoal para o mercado brasileiro (BRL), com a identidade visual da **Pragma** (creme, preto profundo e terracota; serifa contemporânea em caixa baixa, Inter para dados, muito respiro, sem sombras ou gradientes).

Responde, o tempo todo, às 5 perguntas-chave:

1. Quanto tenho disponível hoje?
2. Quanto já está comprometido?
3. Quanto ainda vou pagar nos próximos meses?
4. Quanto posso gastar sem comprometer minhas obrigações?
5. Quanto vai sobrar no final do mês?

## Módulos (páginas)

| Página | Módulo | Conteúdo |
|---|---|---|
| `index.html` | 01 · Dashboard | Saúde financeira, 5 perguntas, projeção de saldo, contas (Open Finance), despesas e insights |
| `conexoes.html` | 02 · Open Finance | Instituições conectadas, status de sincronização, consentimento e permissões, detecção de transferências próprias e duplicatas (nunca armazena senha) |
| `receitas.html` | 03 · Receitas | Fontes (salário, pró-labore, lucros, rendimentos, comissões, extras), previsto × recebido, renda variável com média histórica e cenário conservador |
| `despesas.html` | 04 · Despesas | Categorização automática, reclassificação que "ensina" a IA, categorias personalizadas, recorrências/assinaturas e aumentos incomuns |
| `dividas.html` | 05 · Dívidas | Cadastro completo de compromissos (empréstimos, financiamentos, parcelados, cartões, consórcios), saldo devedor, juros, antecipação |

### Telas de detalhe (drill-down)

Abrem ao clicar nos itens das listas, via `?id=`:

| Página | Abre a partir de | Conteúdo |
|---|---|---|
| `divida.html` | Dívidas | Cronograma de parcelas (juros, amortização, saldo — sistema price) e simulação de antecipação |
| `conta.html` | Conexões / Dashboard | Extrato de transações, histórico de saldo e dados da conta |
| `categoria.html` | Despesas | Lançamentos da categoria, tendência de 12 meses e comparação com a média |
| `receita.html` | Receitas | Histórico de recebimentos, previsto × recebido e base do cálculo conservador |

### Telas de cadastro

Formulário completo + prévia ao vivo do que está sendo criado. Abrem pelos botões "+ nova…":

| Página | Abre de | Campos |
|---|---|---|
| `nova-divida.html` | Dívidas | Todos os campos do Módulo 5 (contratado, original, juros m/a, parcelas, saldo, vencimento, antecipação, situação); estima o juros anual pelo mensal |
| `nova-receita.html` | Receitas | Fonte, tipo, recorrência, valor previsto, data, conta; aplica cenário conservador para renda variável |
| `novo-lancamento.html` | Despesas | Despesa/receita, descrição, valor, categoria, conta, data, recorrência; sugere categoria |

> Dados fictícios em BRL, apenas para validar a visão do produto.

### Onboarding

`onboarding.html` — fluxo de primeiro acesso em 6 passos (boas-vindas → conectar contas → renda → compromissos → meta de comprometimento → pronto), em tela cheia, terminando no dashboard. Linkado no rodapé do dashboard.

### Edição e exclusão

- **Editar:** as telas de cadastro abrem em modo edição via `?id=` (título "editar", campos pré-preenchidos, botão "salvar alterações"). Links "editar" nos detalhes de dívida/receita e na lista de dívidas.
- **Excluir:** ação com confirmação em duas etapas (sem diálogo nativo) nas telas de detalhe (dívida e receita, com estado "removida") e inline nas movimentações de despesas.

### Funcional: os dados são seus e persistem

O app é **funcional** — não tem mais dados fixos. Tudo passa por uma camada de dados (`store.js`) que guarda em `localStorage`:

- **Cadastrar / editar / excluir** receitas, despesas, dívidas e contas grava de verdade; as listas e o dashboard se montam a partir do que você inseriu.
- O **dashboard calcula** saldo, renda, comprometido, saúde, as 5 perguntas, categorias e a sobra a partir dos seus registros.
- Por padrão o app **abre limpo**: cada módulo mostra um estado vazio indicando **onde inserir os dados**. No dashboard, os passos são links diretos para cada ponto de entrada.
- O **onboarding** grava suas escolhas (contas, renda, meta) no store ao concluir.
- O alternador na barra lateral troca entre **"ver dados de exemplo"** (semeia um conjunto completo) e **"limpar dados"** (zera tudo).

### Backend (Supabase)

O app tem **login e sincronização** via Supabase (Postgres + Auth + RLS):

- **`login.html`** — entrar / criar conta com e-mail e senha. Páginas sem sessão redirecionam para cá; a barra lateral mostra o e-mail e um botão **sair**.
- **`store.js`** carrega o cliente Supabase, puxa os dados do usuário ao entrar e **grava cada mutação** no banco (com fila/flush antes de navegar). O cache local (localStorage) mantém a UI rápida.
- **Segurança por RLS:** cada usuário só acessa os próprios registros. A chave usada é a **publishable/anon** (pública, feita para o frontend).

**Tabela** (`fos_items`): `id uuid`, `user_id uuid`, `kind text` (`accounts`/`incomes`/`transactions`/`debts`/`settings`), `data jsonb`. O SQL de criação + políticas RLS está em `supabase.sql`.

## Identidade (Pragma)

- **Cores:** preto profundo `#0A0A0A`, creme `#F4F1EA`, terracota `#B5532A` (só acento). Terracota sinaliza atenção/risco; neutros sinalizam saudável — para manter a paleta de 3 cores.
- **Tipografia:** Playfair Display (serifa, caixa baixa) nos títulos; Inter nos dados.
- **Marca:** símbolo orbital (ponto + arco com abertura), tema claro (creme) e escuro (preto) com alternância.

## Stack

Site estático multipágina — HTML, CSS (`styles.css`) e JavaScript puro, sem build. Camada de dados em `store.js` (CRUD + derivados + persistência em localStorage); `app.js` cuida de tema e menu; cada página tem seu script. Fontes via Google Fonts.

## Rodar localmente

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Deploy

Publicado na Vercel a partir deste repositório. Cada `git push` na `main` gera um novo deploy automaticamente.
