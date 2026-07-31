import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function DELETE(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", user.id).single();
    if (!profile || profile.is_active === false || profile.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Apenas SUPER_ADMIN com conta ativa pode limpar a base de dados.' }, { status: 403 });
    }

    // IMPORTANTE: Limpeza seletiva da base de dados operacionais
    // Tabelas preservadas intencionalmente para evitar perda de configuração:
    // 1. 'software_products': Preserva o catálogo de softwares e o produto padrão 'Microsoft 365'
    // 2. 'profiles': Preserva as credenciais, perfis e permissões dos administradores
    //
    // Deletar na ordem para respeitar chaves estrangeiras (assignments -> employees -> subscriptions)
    const res1 = await supabase.from('assignments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (res1.error) throw res1.error;
    
    const res2 = await supabase.from('employees').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (res2.error) throw res2.error;

    const res3 = await supabase.from('subscriptions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (res3.error) throw res3.error;

    return NextResponse.json({ success: true, message: 'Base de dados limpa com sucesso. Catálogo e perfis administrativos foram preservados.' });
  } catch (error: unknown) {
    console.error('Clear DB error:', error);
    const message = error instanceof Error ? error.message : "Erro interno";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
