-- Etapa 1: Fundação Banco de Dados e Camada de Acesso (Plataforma Multisoftware)
-- Migration transacional e segura sem perda de dados

BEGIN;

-- 1. CRIAR TABELA SOFTWARE_PRODUCTS
CREATE TABLE IF NOT EXISTS public.software_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon_key TEXT,
  color_key TEXT,
  assignment_model TEXT NOT NULL CHECK (assignment_model IN ('MULTI_SLOT', 'INDIVIDUAL', 'DEVICE_SERIAL', 'CORPORATE')),
  default_duration_type TEXT NOT NULL CHECK (default_duration_type IN ('SUBSCRIPTION', 'PERPETUAL', 'NO_EXPIRATION')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. CRIAR ÍNDICES
CREATE INDEX IF NOT EXISTS idx_software_products_slug ON public.software_products(slug);
CREATE INDEX IF NOT EXISTS idx_software_products_is_active ON public.software_products(is_active);
CREATE INDEX IF NOT EXISTS idx_software_products_sort_order ON public.software_products(sort_order);

-- 3. GATILHO PARA ATUALIZAÇÃO DE UPDATED_AT
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_software_products_updated_at'
  ) THEN
    CREATE TRIGGER set_software_products_updated_at
      BEFORE UPDATE ON public.software_products
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_updated_at();
  END IF;
END;
$$;

-- 4. INSERIR REGISTRO PADRÃO MICROSOFT 365
INSERT INTO public.software_products (
  name,
  slug,
  description,
  icon_key,
  color_key,
  assignment_model,
  default_duration_type,
  is_active,
  sort_order
) VALUES (
  'Microsoft 365',
  'microsoft-365',
  'Licenças Microsoft 365 da empresa',
  'microsoft',
  'blue',
  'MULTI_SLOT',
  'SUBSCRIPTION',
  true,
  1
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon_key = EXCLUDED.icon_key,
  color_key = EXCLUDED.color_key,
  assignment_model = EXCLUDED.assignment_model,
  default_duration_type = EXCLUDED.default_duration_type,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

-- 5. ALTERAR A TABELA SUBSCRIPTIONS PERMITINDO INICIALMENTE NULO
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS software_product_id UUID REFERENCES public.software_products(id),
  ADD COLUMN IF NOT EXISTS duration_type TEXT CHECK (duration_type IN ('SUBSCRIPTION', 'PERPETUAL', 'NO_EXPIRATION')),
  ADD COLUMN IF NOT EXISTS renewal_type TEXT CHECK (renewal_type IN ('MANUAL', 'AUTOMATIC_CARD', 'NOT_APPLICABLE')),
  ADD COLUMN IF NOT EXISTS billing_cycle TEXT CHECK (billing_cycle IN ('MONTHLY', 'ANNUAL', 'ONE_TIME', 'OTHER', 'NOT_APPLICABLE')),
  ADD COLUMN IF NOT EXISTS billing_amount NUMERIC CHECK (billing_amount >= 0),
  ADD COLUMN IF NOT EXISTS billing_currency TEXT DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS card_last4 TEXT CHECK (length(card_last4) <= 4),
  ADD COLUMN IF NOT EXISTS card_exp_month SMALLINT CHECK (card_exp_month >= 1 AND card_exp_month <= 12),
  ADD COLUMN IF NOT EXISTS card_exp_year SMALLINT CHECK (card_exp_year >= 1000 AND card_exp_year <= 9999),
  ADD COLUMN IF NOT EXISTS serial_number TEXT,
  ADD COLUMN IF NOT EXISTS organization_unit TEXT,
  ADD COLUMN IF NOT EXISTS observations TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 6. BACKFILL DOS DADOS EXISTENTES (MIGRAÇÃO DOS DADOS)
-- 6.1 Vincular todas as subscriptions existentes ao produto com slug 'microsoft-365'
UPDATE public.subscriptions
SET software_product_id = (
  SELECT id FROM public.software_products WHERE slug = 'microsoft-365' LIMIT 1
)
WHERE software_product_id IS NULL;

-- 6.2 Preencher duration_type como SUBSCRIPTION nos registros atuais
UPDATE public.subscriptions
SET duration_type = 'SUBSCRIPTION'
WHERE duration_type IS NULL;

-- 6.3 Preencher renewal_type: AUTOMATIC_CARD quando expiration_date começar com '2099', senão MANUAL
UPDATE public.subscriptions
SET renewal_type = CASE
  WHEN expiration_date::text LIKE '2099%' THEN 'AUTOMATIC_CARD'
  ELSE 'MANUAL'
END
WHERE renewal_type IS NULL;

-- 6.4 Preencher billing_currency como BRL onde for nulo
UPDATE public.subscriptions
SET billing_currency = 'BRL'
WHERE billing_currency IS NULL;

-- 6.5 Preencher metadata como {} onde for nulo
UPDATE public.subscriptions
SET metadata = '{}'::jsonb
WHERE metadata IS NULL;

-- 6.6 Preencher updated_at onde for nulo
UPDATE public.subscriptions
SET updated_at = now()
WHERE updated_at IS NULL;

-- 7. TORNAR AS COLUNAS ESSENCIAIS OBRIGATÓRIAS (NOT NULL) APÓS BACKFILL
ALTER TABLE public.subscriptions
  ALTER COLUMN software_product_id SET NOT NULL,
  ALTER COLUMN duration_type SET NOT NULL,
  ALTER COLUMN renewal_type SET NOT NULL,
  ALTER COLUMN metadata SET NOT NULL,
  ALTER COLUMN metadata SET DEFAULT '{}'::jsonb,
  ALTER COLUMN billing_currency SET DEFAULT 'BRL';

-- 8. CRIAR ÍNDICE NA CHAVE ESTRANGEIRA DE SUBSCRIPTIONS
CREATE INDEX IF NOT EXISTS idx_subscriptions_software_product_id ON public.subscriptions(software_product_id);

-- 9. GATILHO UPDATED_AT PARA SUBSCRIPTIONS (SE AINDA NÃO EXISTIR)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_subscriptions_updated_at'
  ) THEN
    CREATE TRIGGER set_subscriptions_updated_at
      BEFORE UPDATE ON public.subscriptions
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_updated_at();
  END IF;
END;
$$;

-- 10. POLÍTICAS ROW LEVEL SECURITY (RLS) NA TABELA SOFTWARE_PRODUCTS
ALTER TABLE public.software_products ENABLE ROW LEVEL SECURITY;

-- Remove políticas anteriores caso o script seja rodado novamente em desenvolvimento
DROP POLICY IF EXISTS "Allow read access for ADMIN and SUPER_ADMIN on software_products" ON public.software_products;
DROP POLICY IF EXISTS "Allow insert for ADMIN and SUPER_ADMIN on software_products" ON public.software_products;
DROP POLICY IF EXISTS "Allow update for ADMIN and SUPER_ADMIN on software_products" ON public.software_products;
DROP POLICY IF EXISTS "Allow delete for ADMIN and SUPER_ADMIN on software_products" ON public.software_products;

-- Select policy: Admins ou Super Admins podem ler a tabela
CREATE POLICY "Allow read access for ADMIN and SUPER_ADMIN on software_products"
  ON public.software_products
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
CREATE POLICY "Allow insert for ADMIN and SUPER_ADMIN on software_products"
  ON public.software_products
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
CREATE POLICY "Allow update for ADMIN and SUPER_ADMIN on software_products"
  ON public.software_products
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
CREATE POLICY "Allow delete for ADMIN and SUPER_ADMIN on software_products"
  ON public.software_products
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  );

COMMIT;
