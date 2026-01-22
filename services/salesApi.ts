import { supabase } from '../lib/supabase';
import { Sale, SaleItem, Product } from '../types';

export interface CartItem extends Product {
  qty: number;
}

export interface SaleInput {
  pharmacy_id: string;
  user_id: string;
  items: CartItem[];
  total: number;
  remise: number;
  net_a_payer: number;
  mode_paiement: string;
}

export const salesApi = {
  // Transaction complète de vente
  createSale: async (input: SaleInput) => {
    // 1. Vérification des stocks (Sécurité supplémentaire)
    for (const item of input.items) {
      const { data: currentProd } = await supabase
        .from('products')
        .select('stock')
        .eq('id', item.id)
        .single();
      
      if (!currentProd || currentProd.stock < item.qty) {
        throw new Error(`Stock insuffisant pour le produit: ${item.nom}. Stock actuel: ${currentProd?.stock || 0}`);
      }
    }

    // 2. Création de la vente
    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .insert({
        pharmacy_id: input.pharmacy_id,
        user_id: input.user_id,
        total: input.total,
        remise: input.remise,
        net_a_payer: input.net_a_payer,
        mode_paiement: input.mode_paiement
      })
      .select()
      .single();

    if (saleError) throw saleError;

    // 3. Création des lignes de vente (Snapshots)
    // IMPORTANT: On s'assure que toutes les valeurs obligatoires sont présentes
    const saleItems = input.items.map(item => ({
      sale_id: sale.id,
      product_id: item.id,
      quantite: item.qty,
      prix_unitaire: item.prix_vente,
      // Fallback 0 si prix_achat manque pour éviter l'erreur NOT NULL
      prix_achat_unitaire: item.prix_achat || 0, 
      total_ligne: item.prix_vente * item.qty
    }));

    const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
    if (itemsError) throw itemsError;

    // 4. Mise à jour des stocks et journalisation
    for (const item of input.items) {
      // a. Décrémenter stock (via RPC)
      const { error: rpcError } = await supabase.rpc('decrement_stock', { 
        row_id: item.id, 
        quantity: item.qty 
      });

      // Fallback manuel si la RPC n'existe pas ou échoue
      if (rpcError) {
        const { data: p } = await supabase.from('products').select('stock').eq('id', item.id).single();
        if (p) {
          const { error: updateError } = await supabase.from('products')
            .update({ stock: p.stock - item.qty })
            .eq('id', item.id);
            
          if (updateError) throw updateError;
        }
      }

      // b. Ajouter mouvement stock
      await supabase.from('stock_movements').insert({
        pharmacy_id: input.pharmacy_id,
        product_id: item.id,
        type: 'OUT',
        quantite: item.qty,
        note: `Vente #${sale.id.split('-')[0]}`
      });
    }

    return sale;
  },

  getHistory: async (pharmacyId: string, dateFrom?: string, dateTo?: string) => {
    // NOTE: On ne demande pas "profiles" directement dans le select pour éviter l'erreur
    // "Could not find a relationship between 'sales' and 'profiles'"
    let query = supabase
      .from('sales')
      .select(`
        *,
        sale_items (
          *,
          product:products (nom, code_barres)
        )
      `)
      .eq('pharmacy_id', pharmacyId)
      .order('created_at', { ascending: false });

    if (dateFrom) query = query.gte('created_at', dateFrom);
    if (dateTo) {
      // Ajuster pour inclure toute la journée de fin
      const endDate = new Date(dateTo);
      endDate.setHours(23, 59, 59, 999);
      query = query.lte('created_at', endDate.toISOString());
    }

    const { data: sales, error } = await query;
    if (error) throw error;

    if (!sales || sales.length === 0) return [];

    // Récupération manuelle des profils (utilisateurs)
    const userIds = Array.from(new Set(sales.map(s => s.user_id).filter(id => id)));
    
    if (userIds.length === 0) {
      return sales.map(s => ({ ...s, profiles: { full_name: 'Inconnu' } }));
    }

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', userIds);

    const profileMap = new Map();
    profiles?.forEach(p => profileMap.set(p.id, p));

    // Fusion des données
    return sales.map(s => ({
      ...s,
      profiles: s.user_id ? profileMap.get(s.user_id) : { full_name: 'Inconnu' }
    }));
  }
};