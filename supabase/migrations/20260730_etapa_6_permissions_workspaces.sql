-- ETAPA 6: WORKSPACES POR SOFTWARE E SISTEMA DE PERMISSÕES GRANULARES
-- Migration: 20260730_etapa_6_permissions_workspaces.sql

-- 1. Adicionar status de ativação à tabela profiles (padrão TRUE para não quebrar usuários existentes)
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true NOT NULL;

-- 2. Criar tabela de permissões granulares por perfil e software
CREATE TABLE IF NOT EXISTS profile_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    permission_key TEXT NOT NULL,
    software_product_id UUID NULL REFERENCES software_products(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Índices de unicidade e busca de permissões
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_profile_permission_software 
ON profile_permissions (
    profile_id, 
    permission_key, 
    COALESCE(software_product_id, '00000000-0000-0000-0000-000000000000')
);

CREATE INDEX IF NOT EXISTS idx_profile_permissions_lookup 
ON profile_permissions (profile_id, permission_key, software_product_id);

-- 4. Políticas RLS para a tabela profile_permissions
ALTER TABLE profile_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super Admins podem gerenciar todas as permissões"
    ON profile_permissions
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid() AND role = 'SUPER_ADMIN'
        )
    );

CREATE POLICY "Usuários podem visualizar suas próprias permissões"
    ON profile_permissions
    FOR SELECT
    USING (profile_id = auth.uid());

-- 5. Função SQL segura para checagem de permissão no banco (pode ser usada em RLS e queries)
CREATE OR REPLACE FUNCTION has_permission(
    p_user_id UUID,
    p_permission_key TEXT,
    p_software_product_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_role TEXT;
    v_is_active BOOLEAN;
    v_exists BOOLEAN;
BEGIN
    -- Verificar se o usuário existe e está ativo
    SELECT role, is_active INTO v_role, v_is_active
    FROM profiles
    WHERE id = p_user_id;

    IF v_role IS NULL OR v_is_active = FALSE THEN
        RETURN FALSE;
    END IF;

    -- SUPER_ADMIN sempre tem acesso irrestrito
    IF v_role = 'SUPER_ADMIN' THEN
        RETURN TRUE;
    END IF;

    -- Verificar se o perfil possui a permissão específica ou permissão global
    SELECT EXISTS (
        SELECT 1
        FROM profile_permissions
        WHERE profile_id = p_user_id
          AND permission_key = p_permission_key
          AND (
              software_product_id = p_software_product_id
              OR software_product_id IS NULL
              OR p_software_product_id IS NULL
          )
    ) INTO v_exists;

    RETURN v_exists;
END;
$$;

-- 6. RETROCOMPATIBILIDADE: Conceder todas as permissões padrão para administradores existentes (role = 'ADMIN')
-- Isso garante que nenhum ADMIN existente perca o acesso pré-migração.
DO $$
DECLARE
    v_admin RECORD;
    v_software RECORD;
    v_perm TEXT;
    v_global_perms TEXT[] := ARRAY[
        'VIEW_GLOBAL_DASHBOARD',
        'MANAGE_SOFTWARE_CATALOG'
    ];
    v_software_perms TEXT[] := ARRAY[
        'VIEW_WORKSPACE',
        'VIEW_LICENSES',
        'CREATE_LICENSE',
        'EDIT_LICENSE',
        'DELETE_LICENSE',
        'ASSIGN_LICENSE',
        'MANAGE_EMPLOYEES',
        'IMPORT_LICENSES',
        'EXPORT_LICENSES',
        'VIEW_CREDENTIALS',
        'MANAGE_SOFTWARE_SETTINGS'
    ];
BEGIN
    FOR v_admin IN SELECT id FROM profiles WHERE role = 'ADMIN' LOOP
        -- Inserir permissões globais padrão
        FOREACH v_perm IN ARRAY v_global_perms LOOP
            INSERT INTO profile_permissions (profile_id, permission_key, software_product_id)
            VALUES (v_admin.id, v_perm, NULL)
            ON CONFLICT DO NOTHING;
        END LOOP;

        -- Inserir permissões para cada software cadastrado e ativo
        FOR v_software IN SELECT id FROM software_products WHERE is_active = true LOOP
            FOREACH v_perm IN ARRAY v_software_perms LOOP
                INSERT INTO profile_permissions (profile_id, permission_key, software_product_id)
                VALUES (v_admin.id, v_perm, v_software.id)
                ON CONFLICT DO NOTHING;
            END LOOP;
        END LOOP;
    END LOOP;
END $$;
