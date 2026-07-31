-- ==============================================================================
-- SCRIPT DE MIGRATION - ETAPA 2: CATÁLOGO DE SOFTWARES
-- Execute este script no SQL Editor do Supabase para criar a tabela
-- software_product_fields e configurar as políticas de Row Level Security (RLS).
-- ==============================================================================

BEGIN;

-- 1. CRIAR TABELA SOFTWARE_PRODUCT_FIELDS
CREATE TABLE IF NOT EXISTS public.software_product_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  software_product_id UUID NOT NULL REFERENCES public.software_products(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  field_type TEXT NOT NULL CHECK (field_type IN ('TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'EMAIL', 'URL')),
  is_required BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_product_field_key UNIQUE (software_product_id, field_key)
);

-- 2. CRIAR ÍNDICES
CREATE INDEX IF NOT EXISTS idx_software_product_fields_product_id ON public.software_product_fields(software_product_id);
CREATE INDEX IF NOT EXISTS idx_software_product_fields_field_key ON public.software_product_fields(field_key);
CREATE INDEX IF NOT EXISTS idx_software_product_fields_is_active ON public.software_product_fields(is_active);
CREATE INDEX IF NOT EXISTS idx_software_product_fields_sort_order ON public.software_product_fields(sort_order);

-- 3. GATILHO PARA UPDATED_AT
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_software_product_fields_updated_at'
  ) THEN
    CREATE TRIGGER set_software_product_fields_updated_at
      BEFORE UPDATE ON public.software_product_fields
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_updated_at();
  END IF;
END;
$$;

-- 4. ATIVAR ROW LEVEL SECURITY (RLS) NA TABELA SOFTWARE_PRODUCT_FIELDS
ALTER TABLE public.software_product_fields ENABLE ROW LEVEL SECURITY;

-- Remove políticas anteriores caso o script seja rodado novamente em desenvolvimento
DROP POLICY IF EXISTS "Allow read access for ADMIN and SUPER_ADMIN on software_product_fields" ON public.software_product_fields;
DROP POLICY IF EXISTS "Allow insert for ADMIN and SUPER_ADMIN on software_product_fields" ON public.software_product_fields;
DROP POLICY IF EXISTS "Allow update for ADMIN and SUPER_ADMIN on software_product_fields" ON public.software_product_fields;
DROP POLICY IF EXISTS "Allow delete for ADMIN and SUPER_ADMIN on software_product_fields" ON public.software_product_fields;

-- Select policy
CREATE POLICY "Allow read access for ADMIN and SUPER_ADMIN on software_product_fields"
  ON public.software_product_fields
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  );

-- Insert policy
CREATE POLICY "Allow insert for ADMIN and SUPER_ADMIN on software_product_fields"
  ON public.software_product_fields
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  );

-- Update policy
CREATE POLICY "Allow update for ADMIN and SUPER_ADMIN on software_product_fields"
  ON public.software_product_fields
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  );

-- Delete policy
CREATE POLICY "Allow delete for ADMIN and SUPER_ADMIN on software_product_fields"
  ON public.software_product_fields
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  );

COMMENT ON TABLE public.software_product_fields IS 'Configuração de campos personalizados dinâmicos por software do catálogo';

COMMIT;
