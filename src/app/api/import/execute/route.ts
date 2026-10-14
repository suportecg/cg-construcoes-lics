import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { 
  normalizeDate, 
  normalizeCurrency, 
  normalizeEmail, 
  extractSharedEmail 
} from '@/utils/import/pipeline';
import { getActiveSoftwareProductFields } from '@/utils/licensing/queries';
import { SoftwareProduct } from '@/types/licensing';
import { requirePermission } from '@/utils/security/permissions';

function findParentEmail(row: Record<string, unknown>, data: Record<string, string>): string {
  const fromMapped = extractSharedEmail(data.conta_adm || data.compartilhado || '');
  if (fromMapped && fromMapped !== 'conta adm') {
    return fromMapped;
  }

  for (const [header, val] of Object.entries(row)) {
    if (!val) continue;
    const h = String(header).toLowerCase();
    if (
      h.includes('adm') ||
      h.includes('membro de') ||
      h.includes('compartilhado') ||
      h.includes('conta') ||
      h.includes('pai') ||
      h.includes('master')
    ) {
      const email = extractSharedEmail(String(val));
      if (email && email !== 'conta adm') {
        return email;
      }
    }
  }

  for (const val of Object.values(row)) {
    if (!val) continue;
    const email = extractSharedEmail(String(val));
    if (
      email &&
      email !== 'conta adm' &&
      email !== extractSharedEmail(data.conta || '') &&
      email !== extractSharedEmail(data.email_corp || '')
    ) {
      return email;
    }
  }

  return '';
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (!profile || profile.is_active === false) {
      return NextResponse.json(
        { error: 'Acesso negado: Perfil de usuário inativo ou inexistente.' },
        { status: 403 }
      );
    }

    const { rows: originalRows, mapping, mode, scope = 'SOFTWARE', softwareProductId } = await req.json();

    if (!Array.isArray(originalRows) || !mapping) {
      return NextResponse.json({ error: 'Payload inválido' }, { status: 400 });
    }

    // 1. Obter Software Alvo do banco
    let software: SoftwareProduct | null = null;
    if (softwareProductId) {
      const { data: prod } = await supabase.from("software_products").select("*").eq("id", softwareProductId).maybeSingle();
      software = (prod || null) as unknown as SoftwareProduct | null;
    }

    if (!software) {
      // Fallback para Microsoft 365 se não for especificado
      const { data: defProd } = await supabase.from("software_products").select("*").eq("slug", "microsoft-365").maybeSingle();
      software = (defProd || null) as unknown as SoftwareProduct | null;
    }

    if (!software || !software.is_active) {
      return NextResponse.json({ error: 'Software inválido ou inativo no catálogo.' }, { status: 400 });
    }

    const permCheck = await requirePermission({
      permission: 'IMPORT_LICENSES',
      softwareProductId: software.id,
    });
    if (!permCheck.authorized) {
      return NextResponse.json({ error: permCheck.error || 'Permissão IMPORT_LICENSES negada.' }, { status: 403 });
    }

    const isM365 = software.slug === 'microsoft-365';

    // 2. Carregar campos personalizados ativos para este software
    const customFields = await getActiveSoftwareProductFields(supabase, software.id);
    const customFieldKeys = new Set(customFields.map(f => f.field_key));

    // 3. Gerenciar modo replace_all segundo o escopo
    if (mode === 'replace_all') {
      if (scope === 'GLOBAL') {
        if (profile.role !== 'SUPER_ADMIN') {
          return NextResponse.json({ error: 'Apenas SUPER_ADMIN pode substituir todos os dados globais do sistema.' }, { status: 403 });
        }
        await supabase.from('assignments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('employees').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('subscriptions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } else {
        // Escopo SOFTWARE: deletar apenas assinaturas e vínculos daquele software
        const { data: subsToDelete } = await supabase.from('subscriptions').select('id').eq('software_product_id', software.id);
        const subIds = (subsToDelete || []).map(s => s.id);

        if (subIds.length > 0) {
          await supabase.from('assignments').delete().in('subscription_id', subIds);
          await supabase.from('subscriptions').delete().in('id', subIds);
        }

        // Remover employees órfãos (que não possuem nenhum assignment ativo)
        const { data: allEmps } = await supabase.from('employees').select('id');
        const { data: activeAssigns } = await supabase.from('assignments').select('employee_id');
        const activeEmpIds = new Set((activeAssigns || []).map(a => a.employee_id));
        const orphanEmpIds = (allEmps || []).filter(e => !activeEmpIds.has(e.id)).map(e => e.id);
        if (orphanEmpIds.length > 0) {
          await supabase.from('employees').delete().in('id', orphanEmpIds);
        }
      }
    }

    let success = 0;
    let skipped = 0;
    const errors: { line: number; reason: string }[] = [];

    // Cache de empregados, assinaturas e atribuições para otimização (evita N+1 queries no loop)
    const [
      { data: existingEmployees },
      { data: existingSubs },
      { data: existingAssigns }
    ] = await Promise.all([
      supabase.from('employees').select('id, email, name'),
      supabase.from('subscriptions').select('id, account_email, name').eq('software_product_id', software.id),
      supabase.from('assignments').select('id, subscription_id, employee_id')
    ]);

    const empByEmail = new Map(
      (existingEmployees || [])
        .filter(e => Boolean(e.email))
        .map(e => [normalizeEmail(e.email!), e])
    );

    const empByName = new Map(
      (existingEmployees || [])
        .filter(e => Boolean(e.name) && e.name !== 'Sem usuário')
        .map(e => [e.name.trim().toLowerCase(), e])
    );

    const subsByEmail = new Map(
      (existingSubs || [])
        .filter(s => Boolean(s.account_email))
        .map(s => [normalizeEmail(s.account_email!), s.id])
    );

    const assignPairsSet = new Set(
      (existingAssigns || []).map(a => `${a.subscription_id}:${a.employee_id}`)
    );
    const assignCountBySub = new Map<string, number>();
    for (const a of existingAssigns || []) {
      if (a.subscription_id) {
        assignCountBySub.set(a.subscription_id, (assignCountBySub.get(a.subscription_id) || 0) + 1);
      }
    }

    const defaultExpiration = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // ==========================================================
    // ESTRATÉGIA MICROSOFT 365 (Legado HIERÁRQUICO preservado)
    // ==========================================================
    if (isM365) {
      const rows = [...originalRows].sort((a: Record<string, string>, b: Record<string, string>) => {
        const getTipo = (row: Record<string, string>) => {
          for (const [orig, canon] of Object.entries(mapping)) {
            if (canon === 'tipo') return (row[orig] || '').toLowerCase();
          }
          return '';
        };
        const tipoA = getTipo(a);
        const tipoB = getTipo(b);
        const isAdmA = tipoA.includes('adm') || tipoA.includes('365') || tipoA.includes('one drive');
        const isAdmB = tipoB.includes('adm') || tipoB.includes('365') || tipoB.includes('one drive');
        if (isAdmA && !isAdmB) return -1;
        if (!isAdmA && isAdmB) return 1;
        return 0;
      });

      const nameCounter = new Map<string, number>();
      if (existingSubs) {
        existingSubs.forEach(s => {
          const match = s.name?.match(/^(.*?)(?: (\d+))?$/);
          if (match) {
            const baseName = match[1].trim();
            const num = match[2] ? parseInt(match[2], 10) : 1;
            if ((nameCounter.get(baseName) || 0) < num) {
              nameCounter.set(baseName, num);
            }
          }
        });
      }

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const data: Record<string, string> = {};
        for (const [originalHeader, canonicalField] of Object.entries(mapping)) {
          if (canonicalField !== 'ignorar') {
            data[canonicalField as string] = row[originalHeader] || '';
          }
        }

        if (!data.conta && !data.conta_adm) {
          errors.push({ line: i + 1, reason: 'Falta campo obrigatório (Conta E-mail ou Conta Pai ADM)' });
          continue;
        }

        const cleanAccountEmail = normalizeEmail(data.conta || '');
        if (mode === 'add_new' && cleanAccountEmail && empByEmail.has(cleanAccountEmail)) {
          skipped++;
          continue;
        }

        const dept = data.empresa || '';
        const expDate = normalizeDate(data.vencimento);
        const actDate = normalizeDate(data.ativacao);
        const tipo = (data.tipo || '').toLowerCase();

        let targetSubId = null;
        const isFamilyAdm = tipo.includes('adm');
        const isFamilyDependent = tipo.includes('membro');
        const isSemAssinatura = tipo.includes('sem assinatura');
        const isOffice365 = tipo === 'office 365';

        if (isFamilyAdm || isOffice365) {
          const isFamily = isFamilyAdm || tipo.includes('family');
          const totalSlots = isFamily ? 6 : 1;

          if (subsByEmail.has(cleanAccountEmail)) {
            targetSubId = subsByEmail.get(cleanAccountEmail);
            await supabase.from('subscriptions').update({
              account_password: data.senha || undefined,
              expiration_date: expDate || undefined,
              package_type: data.pacote || undefined,
              renewal_type: (expDate && expDate.startsWith('2099')) ? 'AUTOMATIC_CARD' : 'MANUAL'
            }).eq('id', targetSubId);
          } else {
            const baseName = dept || 'M365';
            let finalName = baseName;
            const count = (nameCounter.get(baseName) || 0) + 1;
            nameCounter.set(baseName, count);
            if (count > 1) {
              finalName = `${baseName} ${count.toString().padStart(2, '0')}`;
            }

            const { data: newSub, error: subError } = await supabase.from('subscriptions').insert([{
              name: finalName,
              account_email: cleanAccountEmail,
              account_password: data.senha || null,
              slots_total: totalSlots,
              expiration_date: expDate || defaultExpiration,
              purchase_date: new Date().toISOString().split('T')[0],
              activation_date: actDate || null,
              package_type: data.pacote || null,
              software_product_id: software.id,
              duration_type: 'SUBSCRIPTION',
              renewal_type: (expDate && expDate.startsWith('2099')) ? 'AUTOMATIC_CARD' : 'MANUAL',
              billing_currency: 'BRL',
              metadata: {}
            }]).select().single();

            if (subError) {
              errors.push({ line: i + 1, reason: `Erro ao criar assinatura: ${subError.message}` });
              continue;
            }
            targetSubId = newSub.id;
            subsByEmail.set(cleanAccountEmail, newSub.id);
          }
        } else if (isFamilyDependent) {
          const parentEmail = findParentEmail(row, data);
          if (!parentEmail || parentEmail.toLowerCase() === 'conta adm') {
            errors.push({ line: i + 1, reason: 'Licença Membro requer a coluna Conta Office ADM com o email do ADM.' });
            continue;
          }

          const cleanParentEmail = normalizeEmail(parentEmail);
          targetSubId = subsByEmail.get(cleanParentEmail);
          if (!targetSubId) {
            const { data: parentSub } = await supabase.from('subscriptions').select('id').ilike('account_email', cleanParentEmail).maybeSingle();
            if (parentSub) {
              targetSubId = parentSub.id;
              subsByEmail.set(cleanParentEmail, parentSub.id);
            } else {
              const baseName = `Family ${cleanParentEmail.split('@')[0]}`;
              const { data: newParentSub, error: createError } = await supabase.from('subscriptions').insert([{
                name: baseName,
                account_email: cleanParentEmail,
                slots_total: 6,
                expiration_date: expDate || defaultExpiration,
                purchase_date: new Date().toISOString().split('T')[0],
                software_product_id: software.id,
                duration_type: 'SUBSCRIPTION',
                renewal_type: (expDate && expDate.startsWith('2099')) ? 'AUTOMATIC_CARD' : 'MANUAL',
                billing_currency: 'BRL',
                metadata: {}
              }]).select().single();

              if (createError || !newParentSub) {
                errors.push({ line: i + 1, reason: `Erro ao auto-criar assinatura ADM pai (${cleanParentEmail}): ${createError?.message || 'Erro desconhecido'}` });
                continue;
              }
              targetSubId = newParentSub.id;
              subsByEmail.set(cleanParentEmail, newParentSub.id);
            }
          }
        } else if (isSemAssinatura) {
          targetSubId = null;
        } else {
          errors.push({ line: i + 1, reason: `Tipo de licença desconhecido ou vazio: ${data.tipo}` });
          continue;
        }

        const userName = (data.usuario || '').trim();
        const isEmptySlot = !userName || userName.toLowerCase() === 'nome' || userName.toLowerCase() === 'não consta';
        const finalUserName = isEmptySlot ? 'Sem usuário' : userName;

        const { data: newEmp, error: empError } = await supabase.from('employees').insert([{
          name: finalUserName,
          email: cleanAccountEmail || undefined,
          password: data.senha || null,
          department: dept,
          corporate_email: data.email_corp || null,
          observations: data.observacao || null
        }]).select().single();

        if (empError) {
          errors.push({ line: i + 1, reason: `Erro ao criar colaborador: ${empError.message}` });
          continue;
        }
        if (cleanAccountEmail) empByEmail.set(cleanAccountEmail, newEmp);

        if (targetSubId && newEmp) {
          const { error: assignError } = await supabase.from('assignments').insert([{
            subscription_id: targetSubId,
            employee_id: newEmp.id
          }]);
          if (assignError) {
            errors.push({ line: i + 1, reason: `Erro ao vincular licença: ${assignError.message}` });
            continue;
          }
        }

        success++;
      }

      return NextResponse.json({ success, skipped, errors });
    }

    // ==========================================================
    // ESTRATÉGIA UNIVERSAL MULTISOFTWARE
    // (Adobe, Power BI, CorelDRAW, AutoCAD, etc.)
    // ==========================================================
    for (let i = 0; i < originalRows.length; i++) {
      const row = originalRows[i];
      const data: Record<string, string> = {};
      const customData: Record<string, unknown> = {};

      for (const [originalHeader, canonicalField] of Object.entries(mapping)) {
        const canon = String(canonicalField || '');
        if (!canon || canon === 'ignorar') continue;
        const val = (row[originalHeader] || '').trim();
        if (!val) continue;

        if (customFieldKeys.has(canon)) {
          const fieldDef = customFields.find(f => f.field_key === canon);
          if (fieldDef?.field_type === 'NUMBER') {
            const num = Number(val);
            if (!isNaN(num)) customData[canon] = num;
          } else if (fieldDef?.field_type === 'DATE') {
            customData[canon] = normalizeDate(val) || val;
          } else if (fieldDef?.field_type === 'BOOLEAN') {
            const l = val.toLowerCase();
            customData[canon] = (l === 'sim' || l === 'true' || l === 's' || l === '1');
          } else {
            customData[canon] = val;
          }
        } else {
          data[canon] = val;
        }
      }

      // Validar dados mínimos para software universal
      const cleanEmail = normalizeEmail(data.account_email || data.conta || '');
      const licName = data.name || data.pacote || software.name;
      const serialNum = data.serial_number || null;

      if (!cleanEmail && !licName && !serialNum && !data.employee_name && !data.usuario) {
        errors.push({ line: i + 1, reason: 'Dados insuficientes: informe pelo menos a identificação da licença ou serial.' });
        continue;
      }

      // Normalizações
      const expDate = normalizeDate(data.expiration_date || data.vencimento);
      const actDate = normalizeDate(data.activation_date || data.ativacao);
      const billAmount = normalizeCurrency(data.billing_amount);
      const slotsNum = data.slots_total ? parseInt(data.slots_total, 10) : (software.assignment_model === 'MULTI_SLOT' ? 6 : 1);
      const durationType = data.duration_type || software.default_duration_type || 'SUBSCRIPTION';
      const renewalType = (expDate && expDate.startsWith('2099')) ? 'AUTOMATIC_CARD' : (data.renewal_type || 'MANUAL');

      // 1. Criar ou Atualizar Assinatura (Subscription)
      let targetSubId = null;
      if (cleanEmail && subsByEmail.has(cleanEmail)) {
        targetSubId = subsByEmail.get(cleanEmail);
        if (mode === 'add_new') {
          // Mantém dados existentes intactos
          skipped++;
        } else {
          await supabase.from('subscriptions').update({
            name: licName,
            slots_total: slotsNum,
            expiration_date: (durationType === 'PERPETUAL' || durationType === 'NO_EXPIRATION') ? '2099-12-31' : (expDate || defaultExpiration),
            activation_date: actDate || null,
            package_type: data.package_type || data.pacote || null,
            duration_type: durationType,
            renewal_type: renewalType,
            billing_amount: billAmount,
            billing_currency: data.billing_currency || 'BRL',
            card_last4: data.card_last4 || null,
            card_exp_month: data.card_exp_month ? parseInt(data.card_exp_month, 10) : null,
            card_exp_year: data.card_exp_year ? parseInt(data.card_exp_year, 10) : null,
            serial_number: serialNum,
            organization_unit: data.organization_unit || data.empresa || null,
            observations: data.observations || data.observacao || null,
            metadata: customData
          }).eq('id', targetSubId);
        }
      } else {
        const { data: newSub, error: subError } = await supabase.from('subscriptions').insert([{
          name: licName,
          account_email: cleanEmail || `licenca.${Date.now()}.${i}@licencecontrol.local`,
          account_password: data.account_password || data.senha || null,
          slots_total: slotsNum,
          expiration_date: (durationType === 'PERPETUAL' || durationType === 'NO_EXPIRATION') ? '2099-12-31' : (expDate || defaultExpiration),
          purchase_date: new Date().toISOString().split('T')[0],
          activation_date: actDate || null,
          package_type: data.package_type || data.pacote || null,
          software_product_id: software.id,
          duration_type: durationType,
          renewal_type: renewalType,
          billing_amount: billAmount,
          billing_currency: data.billing_currency || 'BRL',
          card_last4: data.card_last4 || null,
          card_exp_month: data.card_exp_month ? parseInt(data.card_exp_month, 10) : null,
          card_exp_year: data.card_exp_year ? parseInt(data.card_exp_year, 10) : null,
          serial_number: serialNum,
          organization_unit: data.organization_unit || data.empresa || null,
          observations: data.observations || data.observacao || null,
          metadata: customData
        }]).select().single();

        if (subError) {
          errors.push({ line: i + 1, reason: `Erro ao criar licença '${licName}': ${subError.message}` });
          continue;
        }
        targetSubId = newSub.id;
        if (cleanEmail) subsByEmail.set(cleanEmail, newSub.id);
      }

      // 2. Criar ou Reutilizar Colaborador (Employee) se houver dados
      const empName = (data.employee_name || data.usuario || '').trim();
      const empEmail = normalizeEmail(data.employee_email || data.email_corp || '');
      const empDept = (data.employee_department || data.empresa || '').trim();

      if (empName || empEmail) {
        let empId: string | null = null;
        const effectiveEmpEmail = empEmail || cleanEmail || null;

        if (effectiveEmpEmail && empByEmail.has(effectiveEmpEmail)) {
          empId = empByEmail.get(effectiveEmpEmail)?.id || null;
        } else if (empName && empByName.has(empName.toLowerCase())) {
          empId = empByName.get(empName.toLowerCase())?.id || null;
        }

        if (!empId) {
          const finalEmpName = empName || (effectiveEmpEmail ? effectiveEmpEmail.split('@')[0] : 'Colaborador');
          const { data: newEmp, error: empError } = await supabase.from('employees').insert([{
            name: finalEmpName,
            email: effectiveEmpEmail,
            department: empDept || null,
            corporate_email: empEmail || null
          }]).select().single();

          if (empError) {
            errors.push({ line: i + 1, reason: `Erro ao criar colaborador '${finalEmpName}': ${empError.message}` });
            continue;
          }
          empId = newEmp.id;
          if (effectiveEmpEmail) {
            empByEmail.set(effectiveEmpEmail, { id: empId!, email: effectiveEmpEmail, name: finalEmpName });
          }
          if (finalEmpName && finalEmpName !== 'Sem usuário') {
            empByName.set(finalEmpName.toLowerCase(), { id: empId!, email: effectiveEmpEmail || '', name: finalEmpName });
          }
        }

        // 3. Atribuição de Licença (Assignment) usando cache em memória (sem queries repetitivas no loop)
        if (targetSubId && empId) {
          const pairKey = `${targetSubId}:${empId}`;
          if (!assignPairsSet.has(pairKey)) {
            const currentCount = assignCountBySub.get(targetSubId) || 0;
            const canInsert = software.assignment_model === 'INDIVIDUAL' ? currentCount < 1 : true;

            if (canInsert) {
              const { error: assignErr } = await supabase.from('assignments').insert([{
                subscription_id: targetSubId,
                employee_id: empId
              }]);
              if (!assignErr) {
                assignPairsSet.add(pairKey);
                assignCountBySub.set(targetSubId, currentCount + 1);
              }
            }
          }
        }
      }

      success++;
    }

    return NextResponse.json({ success, skipped, errors });
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Import execute error:', err);
    return NextResponse.json({ error: err.message || 'Erro de execução' }, { status: 500 });
  }
}
