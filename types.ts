
export interface Pharmacy {
  id: string;
  nom: string;
  created_at: string;
}

export interface Profile {
  id: string;
  pharmacy_id: string;
  role: 'admin' | 'staff';
  full_name: string | null;
}

export interface Product {
  id: string;
  pharmacy_id: string;
  sku: string | null;
  nom: string;
  code_barres: string | null;
  prix_achat: number;
  prix_vente: number;
  stock: number;
  seuil_alerte: number;
  expiration_date: string | null;
  created_at: string;
}

export interface Supplier {
  id: string;
  pharmacy_id: string;
  nom: string;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
}

export interface SupplierProduct {
  id: string;
  supplier_id: string;
  product_id: string;
  prix_fournisseur: number | null;
  delai_livraison_jours: number | null;
  created_at: string;
  product?: Product; // Pour la jointure
}

export interface Sale {
  id: string;
  pharmacy_id: string;
  user_id: string;
  total: number;
  remise: number;
  net_a_payer: number;
  mode_paiement: 'ESPECES' | 'CARTE' | 'VIREMENT' | 'CHEQUE' | 'MIXTE';
  created_at: string;
  items?: SaleItem[];
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string;
  quantite: number;
  prix_unitaire: number;
  prix_achat_unitaire: number;
  total_ligne: number;
  product?: Product;
}

export interface StockMovement {
  id: string;
  pharmacy_id: string;
  product_id: string;
  type: 'IN' | 'OUT' | 'ADJUST';
  quantite: number;
  note: string | null;
  created_at: string;
}
