import { SupabaseClient } from "@supabase/supabase-js";
import { SoftwareProduct, SoftwareProductField, SoftwareProductWithCount, Subscription } from "@/types/licensing";

export async function getSoftwareProducts(supabase: SupabaseClient): Promise<SoftwareProduct[]> {
  const { data, error } = await supabase
    .from("software_products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Erro em getSoftwareProducts:", error);
    return [];
  }
  return data || [];
}

export async function getActiveSoftwareProducts(supabase: SupabaseClient): Promise<SoftwareProduct[]> {
  const { data, error } = await supabase
    .from("software_products")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Erro em getActiveSoftwareProducts:", error);
    return [];
  }
  return data || [];
}

export async function getDefaultMicrosoft365Product(supabase: SupabaseClient): Promise<SoftwareProduct | null> {
  const { data, error } = await supabase
    .from("software_products")
    .select("*")
    .eq("slug", "microsoft-365")
    .maybeSingle();

  if (error) {
    console.error("Erro em getDefaultMicrosoft365Product:", error);
    return null;
  }
  return data;
}

export async function getSubscriptionsBySoftwareSlug(
  supabase: SupabaseClient,
  slug: string = "microsoft-365",
  includeSoftware: boolean = false
): Promise<Subscription[]> {
  // 1. Obter o produto pelo slug (evitando UUID fixo no código)
  const { data: product, error: prodError } = await supabase
    .from("software_products")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (prodError || !product) {
    console.error(`Produto com slug "${slug}" não encontrado:`, prodError);
    return [];
  }

  const selectQuery = includeSoftware
    ? "*, software_product:software_products(*)"
    : "*";

  const { data, error } = await supabase
    .from("subscriptions")
    .select(selectQuery)
    .eq("software_product_id", product.id)
    .order("expiration_date", { ascending: true });

  if (error) {
    console.error(`Erro em getSubscriptionsBySoftwareSlug (${slug}):`, error);
    return [];
  }
  return (data || []) as unknown as Subscription[];
}

export async function getSubscriptionWithSoftware(
  supabase: SupabaseClient,
  id: string
): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*, software_product:software_products(*)")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error(`Erro em getSubscriptionWithSoftware (${id}):`, error);
    return null;
  }
  return (data || null) as unknown as Subscription | null;
}

export async function getSoftwareProductsWithCount(
  supabase: SupabaseClient
): Promise<SoftwareProductWithCount[]> {
  const [productsRes, subsRes] = await Promise.all([
    supabase
      .from("software_products")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("subscriptions")
      .select("software_product_id"),
  ]);

  if (productsRes.error) {
    console.error("Erro em getSoftwareProductsWithCount:", productsRes.error);
    return [];
  }

  const countsMap = new Map<string, number>();
  if (subsRes.data) {
    for (const sub of subsRes.data) {
      if (sub.software_product_id) {
        countsMap.set(
          sub.software_product_id,
          (countsMap.get(sub.software_product_id) || 0) + 1
        );
      }
    }
  }

  const products: SoftwareProduct[] = (productsRes.data || []) as unknown as SoftwareProduct[];
  return products.map((prod) => ({
    ...prod,
    subscription_count: countsMap.get(prod.id) || 0,
  }));
}

export async function getSoftwareProductFields(
  supabase: SupabaseClient,
  productId: string
): Promise<SoftwareProductField[]> {
  const { data, error } = await supabase
    .from("software_product_fields")
    .select("*")
    .eq("software_product_id", productId)
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true });

  if (error) {
    console.error(`Erro em getSoftwareProductFields (${productId}):`, error);
    return [];
  }
  return (data || []) as unknown as SoftwareProductField[];
}

export async function getActiveSoftwareProductFields(
  supabase: SupabaseClient,
  productId: string
): Promise<SoftwareProductField[]> {
  const { data, error } = await supabase
    .from("software_product_fields")
    .select("*")
    .eq("software_product_id", productId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true });

  if (error) {
    console.error(`Erro em getActiveSoftwareProductFields (${productId}):`, error);
    return [];
  }
  return (data || []) as unknown as SoftwareProductField[];
}

export async function getUniversalSubscriptionsWithDetails(
  supabase: SupabaseClient,
  options?: {
    softwareProductId?: string;
    softwareSlug?: string;
  }
): Promise<Subscription[]> {
  let query = supabase
    .from("subscriptions")
    .select("*, software_product:software_products(*)")
    .order("name", { ascending: true });

  if (options?.softwareProductId) {
    query = query.eq("software_product_id", options.softwareProductId);
  } else if (options?.softwareSlug) {
    const { data: prod } = await supabase
      .from("software_products")
      .select("id")
      .eq("slug", options.softwareSlug)
      .maybeSingle();

    if (prod) {
      query = query.eq("software_product_id", prod.id);
    }
  }

  const { data, error } = await query;
  if (error) {
    console.error("Erro em getUniversalSubscriptionsWithDetails:", error);
    return [];
  }
  return (data || []) as unknown as Subscription[];
}

export async function getSoftwareProductFieldsMap(
  supabase: SupabaseClient
): Promise<Record<string, SoftwareProductField[]>> {
  const { data, error } = await supabase
    .from("software_product_fields")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true });

  if (error) {
    console.error("Erro em getSoftwareProductFieldsMap:", error);
    return {};
  }

  const fields = (data || []) as unknown as SoftwareProductField[];
  const map: Record<string, SoftwareProductField[]> = {};
  for (const f of fields) {
    if (!map[f.software_product_id]) {
      map[f.software_product_id] = [];
    }
    map[f.software_product_id].push(f);
  }
  return map;
}

