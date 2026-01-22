import { supabase } from '../lib/supabase';
import { StockMovement } from '../types';

export const stockApi = {
  // Créer un mouvement et mettre à jour le stock du produit
  createMovement: async (
    pharmacyId: string,
    productId: string,
    type: 'IN' | 'OUT' | 'ADJUST',
    quantity: number,
    note: string,
    currentStock: number
  ) => {
    // 1. Calcul du nouveau stock
    let newStock = currentStock;
    const qtyInt = Math.floor(quantity); // Sécurité entier

    if (type === 'IN') {
      newStock += qtyInt;
    } else if (type === 'OUT') {
      if (currentStock < qtyInt) {
        throw new Error("Stock insuffisant pour effectuer cette sortie.");
      }
      newStock -= qtyInt;
    } else if (type === 'ADJUST') {
      // Pour l'ajustement, on accepte des valeurs négatives dans l'UI, 
      // mais ici on applique simplement l'addition (ex: stock 10 + (-2) = 8)
      newStock += qtyInt;
    }

    if (newStock < 0) {
       throw new Error("Le stock ne peut pas être négatif après ajustement.");
    }

    // 2. Insérer le mouvement
    const { error: moveError } = await supabase
      .from('stock_movements')
      .insert({
        pharmacy_id: pharmacyId,
        product_id: productId,
        type: type,
        quantite: Math.abs(qtyInt), // On stocke la valeur absolue dans l'historique
        note: note
      });

    if (moveError) throw moveError;

    // 3. Mettre à jour le produit
    const { error: productError } = await supabase
      .from('products')
      .update({ stock: newStock })
      .eq('id', productId);

    if (productError) throw productError;

    return newStock;
  }
};