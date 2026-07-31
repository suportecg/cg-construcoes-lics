import { NextResponse } from 'next/server';
import Groq from 'groq-sdk';
import { createClient } from '@/utils/supabase/server';
import { getActiveSoftwareProductFields } from '@/utils/licensing/queries';

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('is_active')
      .eq('id', user.id)
      .single();

    if (!profile || profile.is_active === false) {
      return NextResponse.json(
        { error: 'Acesso negado: Perfil de usuário inativo ou inexistente.' },
        { status: 403 }
      );
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || 'dummy_key_for_build' });
    const body = await req.json();
    const { headers, softwareProductId, softwareName, softwareSlug, assignmentModel, durationType } = body;

    if (!headers || !Array.isArray(headers)) {
      return NextResponse.json({ error: 'Headers inválidos' }, { status: 400 });
    }
    let customFieldsList = '';
    if (softwareProductId) {
      const customFields = await getActiveSoftwareProductFields(supabase, softwareProductId);
      if (customFields.length > 0) {
        customFieldsList = customFields
          .map(f => `- ${f.field_key} (ex: ${f.label}, Campo personalizado ${f.field_type})`)
          .join('\n');
      }
    }

    const isM365 = softwareSlug === 'microsoft-365';

    let canonicalList = '';
    if (isM365) {
      canonicalList = `
- tipo (ex: Tipo, OFFICE FAMILY ADM, Licença Microsoft)
- conta (ex: Conta Office, Microsoft account, E-mail Titular)
- conta_adm (ex: Contas ADM, Conta Office ADM / Membro De, Email do ADM - mapeie para este campo a coluna que contém o E-MAIL da conta ADM à qual o membro pertence)
- licencas (ex: Licenças, Lincenças, Vagas, Vagas livres)
- usuario (ex: Colaborador, Nome do usuário, Usuário)
- empresa (ex: Empresa, Obra, Unidade, Filial)
- vencimento (ex: Vencimento, Data de Expiração, Validade)
- ativacao (ex: Data de Ativação, Ativação)
- pacote (ex: Pacote, Plano, Versão)
- observacao (ex: Observações, Obs)
- email_corp (ex: Email, Email corporativo, Email da empresa)
- senha (ex: Senha, Senha da conta)
- ignorar (Use "ignorar" para campos não listados ou auxiliares)
`;
    } else {
      canonicalList = `
Campos de Licença (Assinatura / Produto):
- name (ex: Nome da Licença, Identificação, Produto, Licença)
- account_email (ex: Login, Conta, E-mail, E-mail da Conta, E-mail Titular, Conta Office)
- account_password (ex: Senha, Password, Senha da conta)
- slots_total (ex: Vagas, Total de Slots, Quantidade de licenças)
- expiration_date (ex: Vencimento, Validade, Expiração, Data de Vencimento)
- activation_date (ex: Ativação, Data de Ativação, Início)
- package_type (ex: Pacote, Plano, Versão, Suite, Software/Plano)
- purchase_date (ex: Compra, Data de Compra)
- renewal_type (ex: Tipo de Renovação, Renovação)
- billing_amount (ex: Valor, Preço, Valor da Fatura, Fatura, Total R$, Custo)
- billing_currency (ex: Moeda)
- card_last4 (ex: Final do Cartão, Cartão, Final 4 dígitos)
- card_exp_month (ex: Mês de Expiração do Cartão, Expiração Cartão Mês)
- card_exp_year (ex: Ano de Expiração do Cartão, Expiração Cartão Ano)
- serial_number (ex: Serial Number, Chave, Key, Serial, Chave de Ativação)
- organization_unit (ex: Obra, Empresa, Unidade, Filial, Localização)
- observations (ex: Observações, Obs)

Campos de Colaborador (Usuário):
- employee_name (ex: Colaborador, Nome do Usuário, Usuário, Funcionário, Pessoa)
- employee_email (ex: E-mail do Colaborador, Login do Usuário, Email Funcionario)
- employee_corporate_email (ex: Email corporativo, Email da empresa, Email corp)
- employee_department (ex: Setor, Departamento, Área)

- ignorar (Use "ignorar" para colunas auxiliares, numeração de linhas ou dados irrelevantes)
`;
      if (customFieldsList) {
        canonicalList += `\nCampos Personalizados do Software (${softwareName || 'Selecionado'}):\n${customFieldsList}\n`;
      }
    }

    const prompt = `Você é um assistente de mapeamento de dados restrito e cirúrgico para a plataforma LicenceControl.
Software Alvo: "${softwareName || 'Microsoft 365'}" (slug: ${softwareSlug || 'microsoft-365'}, modelo de atribuição: ${assignmentModel || 'MULTI_SLOT'}, duração padrão: ${durationType || 'SUBSCRIPTION'}).

Recebi uma planilha com os seguintes cabeçalhos originais: ${JSON.stringify(headers)}

Seu trabalho é mapear cada cabeçalho fornecido para a chave canônica correta do sistema, analisando o significado deles, mesmo que haja erros de digitação (typos) ou palavras diferentes.

As chaves canônicas permitidas são ESTRITAMENTE:
${canonicalList}

REGRAS IMPORTANTES:
1. Você DEVE mapear as colunas APENAS para as chaves permitidas na lista acima. NUNCA INVENTE chaves que não estejam listadas.
2. Se uma coluna não corresponder a nenhum campo nativo ou customizado válido, mapeie como "ignorar".
3. Retorne APENAS um objeto JSON válido no formato:
{"cabeçalho_original": "chave_canônica"}

NÃO retorne formatação markdown (como \`\`\`json). NÃO escreva nenhum texto explicativo antes ou depois. APENAS o JSON puro.`;

    const chatCompletion = await groq.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: 'llama-3.1-8b-instant',
      temperature: 0.1,
      response_format: { type: "json_object" }
    });

    const responseContent = chatCompletion.choices[0]?.message?.content || '{}';
    const mapping = JSON.parse(responseContent);

    return NextResponse.json({ mapping });
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Groq mapping error:', err);
    return NextResponse.json({ error: err.message || 'Erro no mapeamento Groq' }, { status: 500 });
  }
}
