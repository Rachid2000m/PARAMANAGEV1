import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { salesApi, CartItem } from '../services/salesApi';
import { Product } from '../types';
import { 
  Search, ShoppingCart, Plus, Minus, Trash2, 
  History, Receipt, Calendar, Eye, X, CheckCircle, 
  AlertTriangle, Loader2, AlertCircle 
} from 'lucide-react';

const Sales: React.FC = () => {
  const { pharmacy, user } = useAuth();
  const [activeTab, setActiveTab] = useState<'pos' | 'history'>('pos');
  
  // --- STATE POS ---
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Champs transaction
  const [discount, setDiscount] = useState<string>('0');
  const [paymentMode, setPaymentMode] = useState<'ESPECES' | 'CARTE' | 'MIXTE' | 'CHEQUE' | 'VIREMENT'>('ESPECES');

  // --- UI Feedback State ---
  const [notification, setNotification] = useState<{type: 'success' | 'error', message: string} | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // --- STATE HISTORIQUE ---
  const [historySales, setHistorySales] = useState<any[]>([]);
  const [dateFrom, setDateFrom] = useState(new Date().toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedSale, setSelectedSale] = useState<any | null>(null);

  // Helper pour notifications
  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    // Auto-hide après 5 secondes
    setTimeout(() => setNotification(null), 5000);
  };

  // Initial Data Load
  useEffect(() => {
    if (pharmacy) {
      loadProducts();
    }
  }, [pharmacy]);

  // Load Products for POS
  const loadProducts = async () => {
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('pharmacy_id', pharmacy?.id)
      .gt('stock', 0)
      .order('nom');
    if (data) setProducts(data);
  };

  // --- POS LOGIC ---

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(p => p.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          showNotification('error', `Stock insuffisant pour ${product.nom} !`);
          return prev;
        }
        return prev.map(p => p.id === product.id ? { ...p, qty: p.qty + 1 } : p);
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart(prev => prev.map(p => {
      if (p.id === id) {
        const newQty = Math.max(1, p.qty + delta);
        if (delta > 0 && newQty > p.stock) {
            showNotification('error', "Stock max atteint");
            return p; 
        }
        return { ...p, qty: newQty };
      }
      return p;
    }));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(p => p.id !== id));
  };

  // Calculations
  const subTotal = cart.reduce((sum, item) => sum + (item.prix_vente * item.qty), 0);
  
  const parseAmount = (val: string) => {
    if (!val) return 0;
    const clean = val.replace(',', '.');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const discountValue = parseAmount(discount);
  const netTotal = Math.max(0, subTotal - discountValue);

  // Step 1: Click "Valider" -> Opens Modal
  const handlePreCheckout = () => {
    setNotification(null);

    if (!user) {
      showNotification('error', "Vous n'êtes pas connecté.");
      return;
    }
    if (!pharmacy) {
      showNotification('error', "Pharmacie introuvable. Actualisez la page.");
      return;
    }
    if (cart.length === 0) {
      showNotification('error', "Le panier est vide.");
      return;
    }
    if (discountValue > subTotal) {
      showNotification('error', "La remise ne peut pas être supérieure au total.");
      return;
    }

    // Open confirmation modal
    setShowConfirmModal(true);
  };

  // Step 2: Confirm inside Modal -> Executes Logic
  const executeCheckout = async () => {
    setShowConfirmModal(false);
    setLoading(true);
    
    try {
      if (!pharmacy || !user) throw new Error("Données de session manquantes");

      await salesApi.createSale({
        pharmacy_id: pharmacy.id,
        user_id: user.id,
        items: cart,
        total: subTotal,
        remise: discountValue,
        net_a_payer: netTotal,
        mode_paiement: paymentMode
      });

      // Succès
      setCart([]);
      setDiscount('0');
      setPaymentMode('ESPECES');
      await loadProducts(); // Refresh stock
      
      showNotification('success', `Vente de ${netTotal.toFixed(2)} MAD validée avec succès !`);
      
    } catch (error: any) {
      console.error("Erreur Checkout:", error);
      
      let msg = error.message || "Erreur inconnue";
      
      if (msg.includes("violates foreign key constraint")) {
        msg = "Erreur de configuration : Votre profil utilisateur est incomplet.";
      } else if (msg.includes("row-level security")) {
        msg = "Permission refusée : Vous ne pouvez pas créer de vente ici.";
      }
      
      showNotification('error', 'Erreur : ' + msg);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(p => 
    p.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.code_barres && p.code_barres.includes(searchTerm)) ||
    (p.sku && p.sku.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // --- HISTORY LOGIC ---

  const loadHistory = async () => {
    if (!pharmacy) return;
    setLoadingHistory(true);
    try {
      const data = await salesApi.getHistory(pharmacy.id, dateFrom, dateTo);
      setHistorySales(data || []);
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory();
    }
  }, [activeTab, dateFrom, dateTo]);

  // --- RENDER ---

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] relative">
      
      {/* Toast Notification */}
      {notification && (
        <div className={`absolute top-0 left-1/2 transform -translate-x-1/2 mt-4 z-50 px-6 py-3 rounded-lg shadow-xl border flex items-center transition-all duration-300 ${
          notification.type === 'success' 
            ? 'bg-emerald-100 text-emerald-800 border-emerald-200' 
            : 'bg-red-100 text-red-800 border-red-200'
        }`}>
          {notification.type === 'success' ? <CheckCircle className="w-5 h-5 mr-3"/> : <AlertCircle className="w-5 h-5 mr-3"/>}
          <span className="font-medium">{notification.message}</span>
          <button onClick={() => setNotification(null)} className="ml-4 opacity-50 hover:opacity-100"><X className="w-4 h-4"/></button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex space-x-1 bg-gray-200 p-1 rounded-lg w-fit mb-4">
        <button
          onClick={() => setActiveTab('pos')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center ${
            activeTab === 'pos' ? 'bg-white text-emerald-600 shadow' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <ShoppingCart className="w-4 h-4 mr-2" /> Caisse (POS)
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center ${
            activeTab === 'history' ? 'bg-white text-emerald-600 shadow' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <History className="w-4 h-4 mr-2" /> Historique Ventes
        </button>
      </div>

      {activeTab === 'pos' ? (
        <div className="flex flex-1 gap-6 overflow-hidden">
          {/* LEFT: PRODUCTS */}
          <div className="w-2/3 flex flex-col bg-white shadow rounded-lg overflow-hidden">
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Rechercher produit (Nom, Code-barres, SKU)..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-emerald-500 focus:border-emerald-500 shadow-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
               {filteredProducts.length === 0 ? (
                 <div className="text-center text-gray-400 mt-10">
                    <p>Aucun produit trouvé.</p>
                    {products.length === 0 && (
                      <p className="text-xs mt-2 text-yellow-600">Astuce: Avez-vous ajouté des produits avec du stock ?</p>
                    )}
                 </div>
               ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredProducts.map(product => (
                    <div 
                      key={product.id} 
                      onClick={() => addToCart(product)}
                      className="bg-white border border-gray-200 rounded-lg p-3 cursor-pointer hover:border-emerald-500 hover:shadow-md transition-all flex flex-col justify-between h-32 group"
                    >
                      <div>
                        <h3 className="font-semibold text-gray-800 text-sm line-clamp-2 leading-tight group-hover:text-emerald-700">
                          {product.nom}
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">Stock: {product.stock}</p>
                      </div>
                      <div className="font-bold text-emerald-600 text-base text-right">
                        {product.prix_vente.toFixed(2)} Dhs
                      </div>
                    </div>
                  ))}
                </div>
               )}
            </div>
          </div>

          {/* RIGHT: CART */}
          <div className="w-1/3 bg-white shadow rounded-lg flex flex-col border border-gray-200">
            <div className="p-4 border-b border-gray-200 bg-emerald-50 flex items-center justify-between">
              <h2 className="font-bold text-lg text-emerald-900 flex items-center">
                <Receipt className="mr-2 h-5 w-5" /> Ticket Actuel
              </h2>
              <span className="bg-white text-emerald-700 text-xs font-bold px-2 py-1 rounded-full shadow-sm">
                {cart.length} lignes
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <ShoppingCart className="w-12 h-12 mb-2 opacity-50" />
                  <p>Le panier est vide</p>
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.id} className="flex justify-between items-center bg-gray-50 p-3 rounded-md border border-gray-100">
                    <div className="flex-1 pr-2">
                      <h4 className="font-medium text-sm text-gray-900 line-clamp-1">{item.nom}</h4>
                      <div className="text-xs text-gray-500">
                        {item.prix_vente.toFixed(2)} x {item.qty}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                       <button onClick={() => updateQty(item.id, -1)} className="p-1 hover:bg-gray-200 rounded text-gray-600"><Minus className="h-4 w-4" /></button>
                       <span className="text-sm font-bold w-6 text-center">{item.qty}</span>
                       <button onClick={() => updateQty(item.id, 1)} className="p-1 hover:bg-gray-200 rounded text-gray-600"><Plus className="h-4 w-4" /></button>
                       <button onClick={() => removeFromCart(item.id)} className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded ml-1"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <div className="text-sm font-bold text-gray-800 w-16 text-right ml-2">
                      {(item.prix_vente * item.qty).toFixed(2)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-gray-200 bg-gray-50 space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">Sous-total</span>
                <span className="font-medium">{subTotal.toFixed(2)} MAD</span>
              </div>
              
              <div className="flex justify-between items-center text-sm">
                 <span className="text-gray-600 flex items-center">Remise (MAD)</span>
                 <input 
                   type="text"
                   inputMode="decimal"
                   value={discount}
                   onChange={(e) => setDiscount(e.target.value)}
                   className="w-24 text-right border border-gray-300 rounded p-1 text-sm focus:ring-emerald-500 focus:border-emerald-500"
                   placeholder="0.00"
                 />
              </div>

              <div className="flex justify-between items-center text-xl font-bold text-gray-900 border-t border-gray-200 pt-3">
                <span>Net à payer</span>
                <span>{netTotal.toFixed(2)} MAD</span>
              </div>
              
              <div className="grid grid-cols-1 gap-2 pt-2">
                 <label className="text-xs font-semibold text-gray-500 uppercase">Mode de paiement</label>
                 <div className="grid grid-cols-3 gap-2">
                    {['ESPECES', 'CARTE', 'MIXTE'].map(mode => (
                      <button 
                        key={mode}
                        onClick={() => setPaymentMode(mode as any)}
                        className={`text-xs py-2 px-1 rounded border text-center transition-colors ${
                          paymentMode === mode 
                            ? 'bg-emerald-600 text-white border-emerald-600 font-bold' 
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {mode.charAt(0) + mode.slice(1).toLowerCase()}
                      </button>
                    ))}
                 </div>
              </div>

              <button
                onClick={handlePreCheckout}
                disabled={loading || cart.length === 0}
                className="w-full bg-emerald-600 text-white py-3 rounded-lg font-bold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md flex justify-center items-center transition-colors"
              >
                {loading ? (
                  <>
                     <Loader2 className="w-5 h-5 mr-2 animate-spin" /> Validation...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5 mr-2" /> Valider la vente
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ... HISTORY VIEW ... */
        <div className="flex flex-col h-full bg-white shadow rounded-lg overflow-hidden">
          {/* HISTORY HEADER */}
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center">
                <Calendar className="w-5 h-5 text-gray-400 mr-2" />
                <span className="text-sm text-gray-600 mr-2">Du :</span>
                <input 
                  type="date" 
                  value={dateFrom} 
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="border rounded px-2 py-1 text-sm focus:ring-emerald-500" 
                />
              </div>
              <div className="flex items-center">
                <span className="text-sm text-gray-600 mr-2">Au :</span>
                <input 
                  type="date" 
                  value={dateTo} 
                  onChange={(e) => setDateTo(e.target.value)}
                  className="border rounded px-2 py-1 text-sm focus:ring-emerald-500" 
                />
              </div>
              <button 
                onClick={loadHistory}
                className="px-3 py-1 bg-emerald-600 text-white hover:bg-emerald-700 rounded text-sm shadow-sm"
              >
                Actualiser
              </button>
            </div>
            
            <div className="text-sm text-gray-500">
              {historySales.length} ventes trouvées
            </div>
          </div>

          {/* HISTORY TABLE */}
          <div className="flex-1 overflow-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-100 sticky top-0">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vendeur</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Mode</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Remise</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Net</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loadingHistory ? (
                   <tr><td colSpan={7} className="text-center py-10">Chargement...</td></tr>
                ) : historySales.length === 0 ? (
                   <tr><td colSpan={7} className="text-center py-10 text-gray-400">Aucune vente sur cette période.</td></tr>
                ) : (
                  historySales.map(sale => (
                    <tr key={sale.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {new Date(sale.created_at).toLocaleString('fr-FR')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {sale.profiles?.full_name || 'Inconnu'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className="px-2 py-1 bg-gray-100 rounded text-xs font-medium text-gray-600">
                          {sale.mode_paiement}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-500">
                        {sale.total.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-red-500">
                        {sale.remise > 0 ? `-${sale.remise.toFixed(2)}` : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-600">
                        {sale.net_a_payer.toFixed(2)} MAD
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <button 
                          onClick={() => setSelectedSale(sale)}
                          className="text-emerald-600 hover:text-emerald-900"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-60 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-2xl p-6 max-w-sm w-full animate-in fade-in zoom-in duration-200">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Confirmer la vente ?</h3>
            <p className="text-gray-600 mb-6">
              Montant Net à Payer : <span className="font-bold text-emerald-600 text-lg">{netTotal.toFixed(2)} MAD</span>
            </p>
            <div className="flex justify-end space-x-3">
              <button 
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 font-medium"
              >
                Annuler
              </button>
              <button 
                onClick={executeCheckout}
                className="px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 font-bold shadow-sm"
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL MODAL (HISTORY) */}
      {selectedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full z-10 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-900">
                Détail Vente #{selectedSale.id.slice(0, 8)}
              </h3>
              <button onClick={() => setSelectedSale(null)}><X className="w-6 h-6 text-gray-400 hover:text-gray-600" /></button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                  <span className="text-gray-500 block">Date</span>
                  <span className="font-medium">{new Date(selectedSale.created_at).toLocaleString('fr-FR')}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Mode Paiement</span>
                  <span className="font-medium">{selectedSale.mode_paiement}</span>
                </div>
              </div>

              <table className="min-w-full divide-y divide-gray-200 mb-6">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Produit</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Qté</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">P.U</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {selectedSale.sale_items?.map((item: any) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2 text-sm text-gray-900">
                        {item.product?.nom || 'Produit supprimé'}
                        <div className="text-xs text-gray-400">{item.product?.code_barres}</div>
                      </td>
                      <td className="px-4 py-2 text-sm text-right text-gray-900">{item.quantite}</td>
                      <td className="px-4 py-2 text-sm text-right text-gray-500">{item.prix_unitaire.toFixed(2)}</td>
                      <td className="px-4 py-2 text-sm text-right font-medium text-gray-900">{item.total_ligne.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end border-t border-gray-200 pt-4">
                 <div className="w-48 space-y-2">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Sous-total</span>
                      <span>{selectedSale.total.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-red-500">
                      <span>Remise</span>
                      <span>-{selectedSale.remise.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-lg font-bold text-gray-900 border-t pt-2">
                      <span>Net Payé</span>
                      <span>{selectedSale.net_a_payer.toFixed(2)} MAD</span>
                    </div>
                 </div>
              </div>
            </div>
            
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button 
                onClick={() => setSelectedSale(null)}
                className="px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales;