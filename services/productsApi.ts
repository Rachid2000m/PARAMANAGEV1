import { supabase } from '../lib/supabase';
import { Product } from '../types';

export type ProductInput = Omit<Product, 'id' | 'created_at'>;

export const productsApi = {
  fetchAll: async (pharmacyId: string) => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .order('nom');
    
    if (error) throw error;
    return data as Product[];
  },

  create: async (product: ProductInput) => {
    const { data, error } = await supabase
      .from('products')
      .insert(product)
      .select()
      .single();
    
    if (error) throw error;
    return data as Product;
  },

  update: async (id: string, product: Partial<ProductInput>) => {
    const { data, error } = await supabase
      .from('products')
      .update(product)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data as Product;
  },

  delete: async (id: string) => {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  }
};