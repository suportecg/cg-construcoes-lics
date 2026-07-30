# ETAPA 5: IMPORTAÇÃO UNIVERSAL MULTISOFTWARE

## 1. Visão Geral da Etapa 5
A **Etapa 5** conclui a evolução da plataforma **LicenceControl** ao implementar uma **Importação Universal Multisoftware**. A funcionalidade de importação de planilhas Excel (`.xlsx`, `.xls`) e CSV, que anteriormente era programada de forma engessada apenas para o modelo de licenças familiares e organizacionais do **Microsoft 365**, foi recriada de forma arquiteturalmente desacoplada, modular e extensível para qualquer software cadastrado no catálogo (`software_products`).

---

## 2. Problema Resolvido
- **Fim da Inflexibilidade de Planilhas**: Antes, a importação partia da premissa hardcoded de colunas específicas e do modelo de 6 vagas do Microsoft 365. Agora, o sistema aceita planilhas genéricas de qualquer fabricante (Adobe, AutoCAD, Power BI, CorelDRAW, etc.).
- **Suporte a Campos Personalizados no Import**: Valores dinâmicos configurados pelo administrador em `software_product_fields` (ex: chave de ativação, centro de custo, número de série de dispositivo) agora são detectados pela Inteligência Artificial e importados diretamente para o campo JSONB `metadata`.
- **Controle de Granularidade de Substituição**: Administradores agora possuem controle de escopo na opção "Substituir todos os dados existentes", podendo escolher entre apagar apenas as licenças do software selecionado (`SOFTWARE`) ou resetar todo o banco (`GLOBAL`).

---

## 3. Arquitetura da Nova Importação
A nova arquitetura divide a importação em **3 camadas interconectadas**:
1. **Módulo de Pipeline Puro (`src/utils/import/pipeline.ts`)**: Funções desacopladas do framework web responsáveis por normalizar datas, moedas, e-mails e validar regras de negócio.
2. **Endpoints de API (`/api/import/map-columns` e `/api/import/execute`)**: Backend estritamente tipado que coordena sugestões de mapeamento via IA (Groq LLM) e realiza a persistência atômica no banco de dados Supabase.
3. **Interface Multietapa (`src/components/import/`)**: Componentes visuais construídos com o Design System corporativo que guiam o usuário em 4 passos: Seleção & Escopo -> Mapeamento de Colunas -> Prévia & Validação -> Execução & Relatório.

---

## 4. Estrutura do Pipeline Modular (`src/utils/import/pipeline.ts`)
O arquivo `src/utils/import/pipeline.ts` concentra toda a lógica de tratamento de dados:
- Zero acoplamento com hooks do React ou APIs do Next.js.
- Exporta funções puras testáveis que atuam sobre células e linhas brutas advindas da planilha.

---

## 5. Funções de Normalização
O pipeline implementa três normalizadores centrais:
- `normalizeDate(val: any): string | null`: Converte datas Excel (números de série como `45000`), strings formatadas (`DD/MM/YYYY`, `YYYY-MM-DD`, `DD.MM.YYYY`) em strings ISO válidas `YYYY-MM-DD`.
- `normalizeCurrency(val: any): number | null`: Converte representações numéricas e monetárias em números de ponto flutuante válidos.
- `normalizeEmail(val: any): string`: Remove espaços em branco ao redor, converte para minúsculas e valida a presença de estrutura de e-mail institucional.

---

## 6. Regra 2099 para Datas e Cartões Automáticos
Em perfeita conformidade com as Etapas 1 e 3:
- Valores de data que correspondam a renovações perpétuas, automáticas no cartão de crédito ou datas no século 22 (como `2099-12-31` ou `01/01/2099`) são normalizados e mantidos sem disparar alarmes falsos de vencimento nas métricas ou dashboard.
- Identificadores literais como `"Cartão"`, `"Automático"` ou `"Vitalício"` são mapeados sem erros de parse.

---

## 7. Normalização Monetária Brasileira e Internacional
A função `normalizeCurrency`:
- Suporta símbolos de moeda (`R$`, `US$`, `EUR`, `$`, `€`).
- Identifica corretamente o separador decimal brasileiro (`,` vs `.`), lidando de forma inteligente com milhares formatados (ex: `1.250,50` é transformado em `1250.50`).
- Garante que valores ausentes ou texto inválido retornem `null` ou `0` de forma controlada sem interromper o pipeline.

---

## 8. Normalização de E-mails Institucionais
A função `normalizeEmail`:
- Sanitiza caracteres ocultos e tabulações decorrentes de copiar/colar de planilhas Excel antigas.
- Preserva a capitalização uniforme em minúsculas (`toLowerCase()`) para permitir deduplicação determinística no banco de dados.

---

## 9. Função de Validação e Prévia (`validatePreviewRows`)
A função `validatePreviewRows`:
- Recebe as linhas brutas parseadas da planilha e o mapeamento de colunas selecionado pelo usuário.
- Retorna um objeto estruturado de estatísticas (`totalRows`, `validRows`, `invalidRows`) e anota cada linha com um array de avisos/erros (`row.errors`).
- Permite que o usuário inspecione visualmente o que será importado antes de disparar gravações no banco.

---

## 10. Tratamento de Erros e Mascaramento de Senhas
- Para evitar a exibição acidental de credenciais administrativas ou senhas em tela (caso a planilha possua uma coluna "Senha" ou "Token"), o frontend e o backend aplicam ofuscamento automático em colunas sensíveis na etapa de Prévia, substituindo o texto por `••••••••`.
- Linhas que não possuam dados essenciais (ex: nome de assinatura ou e-mail de colaborador) são sinalizadas claramente sem bloquear a importação das demais linhas regulares.

---

## 11. Endpoint de Mapeamento com IA (`/api/import/map-columns/route.ts`)
O endpoint `/api/import/map-columns/route.ts`:
- Recebe via POST o subconjunto de amostra das linhas da planilha (`sampleRows`) juntamente com o contexto do software (`softwareProductId`, `softwareName`, `softwareSlug`).
- Conecta-se ao Supabase para carregar todas as definições customizadas ativas na tabela `software_product_fields` para aquele produto.

---

## 12. Integração com Groq LLM com Campos Customizados
- O prompt enviado à IA (Groq LLM / modelo rápido de inferência JSON) é montado dinamicamente incluindo:
  1. **Campos nativos de Assinatura (`subscription`)**: `name`, `account_email`, `slots_total`, `slots_in_use`, `cost`, `expiration_date`, etc.
  2. **Campos nativos de Colaborador (`employee`)**: `employee_name`, `employee_email`, `employee_department`.
  3. **Campos personalizados (`custom_field:<key>`)**: A IA recebe o nome, a chave e o tipo de cada campo customizado configurado em `software_product_fields` para mapear colunas como "Número de Série", "Chave de Ativação" ou "Centro de Custo" com precisão.

---

## 13. Categorias de Mapeamento
O sistema classifica e apresenta cada mapeamento sugerido pela IA em quatro categorias visuais e semânticas claras no `ColumnMapper.tsx`:
- `subscription` (Licença / Assinatura)
- `employee` (Colaborador)
- `custom` (Campo Personalizado do Software)
- `ignore` (Ignorar Coluna / Sem correspondência)

---

## 14. Endpoint de Execução (`/api/import/execute/route.ts`)
O endpoint `/api/import/execute/route.ts`:
- É o motor transacional de persistência da Etapa 5.
- Executa a importação dentro do modelo unificado, garantindo consistência com o catálogo `software_products`, `subscriptions`, `employees` e `assignments`.

---

## 15. Escopos de Substituição (`SOFTWARE` vs `GLOBAL`)
O parâmetro `replace_all` foi estendido com a propriedade obrigatória `scope`:
- **Escopo `SOFTWARE`**: Exclui exclusivamente as assinaturas (`subscriptions`) e suas respectivas atribuições (`assignments`) onde o `software_product_id` corresponde ao software em importação. Outros softwares cadastrados no sistema permanecem 100% intactos.
- **Escopo `GLOBAL`**: Comportamento administrativo total que limpa todo o banco de dados operacionais (assinaturas, atribuições e colaboradores), resetando a plataforma inteira antes da importação.

---

## 16. Algoritmo Hierárquico Microsoft 365 Preservado
- Quando o software sendo importado é o **Microsoft 365** (por ID ou slug `microsoft-365`), o motor transacional aplica o **algoritmo hierárquico mãe/filha**:
  - Identifica automaticamente linhas que representam o Administrador/Conta Pai da licença família/corporativa.
  - Aloca os colaboradores "filhos" nos slots subordinados àquela conta principal, calculando vagas ocupadas e livres sem regressão do sistema legado.

---

## 17. Deduplicação por E-mail de Colaboradores
- O processamento de colaboradores (`employees`) utiliza verificação de e-mail como chave natural em memória e no banco de dados.
- Se o colaborador com o e-mail normalizado já existe, o registro existente é reutilizado; caso contrário, é cadastrado uma única vez, prevenindo duplicatas mesmo em planilhas com centenas de linhas.

---

## 18. Criação e Vinculação Dinâmica de Assinaturas e Atribuições
- Para cada assinatura identificada na planilha, uma nova linha é criada em `subscriptions` vinculada explicitamente ao `software_product_id` em escopo.
- Cria-se as linhas correspondentes em `assignments`, conectando o `subscription_id` e o `employee_id` de forma normalizada.

---

## 19. Respeito aos Modelos de Atribuição
O motor adapta a alocação de capacidade de acordo com o `assignment_model` do produto:
- **`MULTI_SLOT`**: Permite múltiplas atribuições por assinatura até o limite de `slots_total` (padrão 6 para Microsoft 365).
- **`INDIVIDUAL` / `DEVICE_SERIAL` / `CORPORATE`**: Trata cada licença ou chave como capacidade individual de vaga ou dispositivo, aplicando as regras unificadas do formulário da Etapa 3.

---

## 20. Armazenamento em JSONB (`metadata`)
- Todos os campos categorizados como `custom_field:<key>` são empacotados pelo backend em um objeto JSON chave-valor e persistidos no campo nativo `metadata` (JSONB) da tabela `subscriptions`.
- O formulário universal (`src/app/manage/page.tsx`) é capaz de ler, exibir e editar esses valores transparentemente após a importação.

---

## 21. Placeholder "Sem Usuário"
- Em conformidade com a regra corporativa de não fabricar perfis falsos, linhas que possuam assinatura mas estejam sem e-mail ou nome de colaborador definido são automaticamente vinculadas ao colaborador reservado `"Sem usuário"`.
- Essas vagas continuam contabilizadas como **Livres** no saldo de capacidade da Dashboard.

---

## 22. Fluxo em 4 Etapas no Frontend (`ImportPage.tsx`)
A experiência do usuário em `src/components/import/ImportPage.tsx` foi estruturada de maneira limpa em um assistente visual de 4 passos com indicadores de progresso:
```
[1. Upload & Software] ---> [2. Mapear Colunas] ---> [3. Validar Prévia] ---> [4. Executar & Resumo]
```

---

## 23. Etapa 1: Seleção de Arquivo, Software e Escopo
- Permite arrastar ou selecionar arquivos `.xlsx`, `.xls` ou `.csv`.
- Exibe um seletor suspenso (`CustomSelect`) com todos os softwares ativos no catálogo.
- Fornece um painel de configuração para escolher se a substituição de dados atuará no escopo do **Software Selecionado** ou de modo **Global**.

---

## 24. Etapa 2: Mapeamento de Colunas Interativo (`ColumnMapper.tsx`)
- Aciona a IA do Groq para sugerir automaticamente a associação das colunas.
- Exibe uma interface tabular organizada com seletores por coluna, destacando visualmente se o campo é da Assinatura (Azul), Colaborador (Verde), Campo Personalizado (Roxo) ou Ignorado (Cinza).

---

## 25. Etapa 3: Prévia com Validação (`ImportPreview.tsx`)
- Renderiza a tabela real com os 10 primeiros registros transformados e normalizados pelo pipeline.
- Exibe o resumo de linhas válidas e inválidas, marcando em vermelho células que contenham inconsistências e aplicando mascaramento em senhas/chaves sensíveis.

---

## 26. Etapa 4: Execução e Relatório Detalhado (`ImportProgress.tsx`)
- Mostra barra de progresso animada durante o processamento do lote.
- Concluída a importação, exibe cards consolidando:
  - **Registros Criados / Atualizados**
  - **Linhas Ignoradas (Duplicatas ou vazias)**
  - **Erros por Linha** (caso existam avisos de formatação)
- Botão de acesso rápido para navegar direto à Gestão do software recém-importado (`/manage?software=<id>`).

---

## 27. Estilização Glassmorphic e Design System
- Toda a interface de importação adota os tokens visuais do projeto (`brand-primary`, `brand-secondary`, `card-border`, `glass-panel`, `glass-card`).
- Paleta semântica corporativa de ícones via Lucide React, garantindo elegância e visual executivo e moderno.

---

## 28. Verificação com Linter (`npm run lint`)
- Testado via comando oficial:
```bash
npm run lint
```
- **Resultado**: `0 errors, 5 warnings` (apenas avisos de variáveis não utilizadas no padrão do Next.js).
- 100% de conformidade com regras de hooks e sem uso de declarações `any` não permitidas em `actions.ts`, rotas de API e componentes visuais.

---

## 29. Verificação de Tipos TypeScript (`npx tsc --noEmit`)
- Testado via compilador do TypeScript:
```bash
npx tsc --noEmit
```
- **Resultado**: `Zero erros de compilação ou incompatibilidade de tipagem`.
- Todos os tipos em `src/types/licensing.ts` e interfaces estendidas de importação estão totalmente coesos.

---

## 30. Verificação de Build de Produção (`npm run build`)
- Executada compilação de produção com o compilador **Turbopack (Next.js 16)**:
```bash
npm run build
```
- **Resultado**: `✓ Compiled successfully in 3.1s`.
- Todas as rotas estáticas e dinâmicas (`/api/import/execute`, `/api/import/map-columns`, `/manage`, `/manage/products`, `/manage/users`) foram geradas e otimizadas sem erros ou warnings bloqueantes.

---

## 31. Conclusão e Orientações para o Usuário Administrativo
- O módulo de **Importação Universal Multisoftware** está pronto para uso produtivo em ambiente de administração corporativa.
- **Recomendação Operacional**: Ao cadastrar um novo produto de software em `/manage/products`, o administrador deve primeiro configurar os campos customizados desejados (ex: `Chave de Licença`, `Setor`, etc.) antes de realizar o upload de planilhas na tela de importação. Isso garantirá que a Inteligência Artificial mapeie automaticamente todas as colunas extras para o campo `metadata` do produto na primeira tentativa.
