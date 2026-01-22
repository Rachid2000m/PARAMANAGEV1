import { supabase } from '../lib/supabase';
import { Supplier, SupplierProduct } from '../types';

export const suppliersApi = {
  // --- Gestion Fournisseurs ---
  
  fetchAll: async (pharmacyId: string) => {
    const { data, error } = await supabase
      .from('suppliers')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .order('nom');
    
    if (error) throw error;
    return data as Supplier[];
  },

  create: async (supplier: Omit<Supplier, 'id'>) => {
    const { data, error } = await supabase
      .from('suppliers')
      .insert(supplier)
      .select()
      .single();
    
    if (error) throw error;
    return data as Supplier;
  },

  update: async (id: string, supplier: Partial<Supplier>) => {
    const { data, error } = await supabase
      .from('suppliers')
      .update(supplier)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data as Supplier;
  },

  delete: async (id: string) => {
    const { error } = await supabase.from('suppliers').delete().eq('id', id);
    if (error) throw error;
  },

  // --- Gestion Produits Fournisseurs ---

  fetchSupplierProducts: async (supplierId: string) => {
    const { data, error } = await supabase
      .from('supplier_products')
      .select(`
        *,
        product:products (id, nom, sku, code_barres)
      `)
      .eq('supplier_id', supplierId);
    
    if (error) throw error;
    return data as SupplierProduct[];
  },

  addSupplierProduct: async (
    supplierId: string, 
    productId: string, 
    price: number | null, 
    delay: number | null
  ) => {
    // Vérifier si existe déjà
    const { data: existing } = await supabase
      .from('supplier_products')
      .select('id')
      .eq('supplier_id', supplierId)
      .eq('product_id', productId)
      .single();

    if (existing) {
      // Update
      const { data, error } = await supabase
        .from('supplier_products')
        .update({ 
          prix_fournisseur: price, 
          delai_livraison_jours: delay 
        })
        .eq('id', existing.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      // Insert
      const { data, error } = await supabase
        .from('supplier_products')
        .insert({
          supplier_id: supplierId,
          product_id: productId,
          prix_fournisseur: price,
          delai_livraison_jours: delay
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    }
  },

  removeSupplierProduct: async (id: string) => {
    const { error } = await supabase.from('supplier_products').delete().eq('id', id);
    if (error) throw error;
  }
};