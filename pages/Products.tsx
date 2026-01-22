import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../hooks/useProducts';
import { Product } from '../types';
import { 
  Plus, Search, Edit2, Trash2, AlertCircle, 
  Filter, X, Calendar, Barcode, Package, Save, 
  CheckCircle, AlertTriangle, ArrowUpDown
} from 'lucide-react';

// État initial du formulaire pour un nouveau produit
const initialFormState = {
  nom: '',
  sku: '',
  code_barres: '',
  prix_achat: '',
  prix_vente: '',
  stock: '0',
  seuil_alerte: '5',
  expiration_date: ''
};

const Products: React.FC = () => {
  const { pharmacy, refreshProfile } = useAuth();
  // Le hook useProducts se recharge automatiquement si l'ID de la pharmacie change
  const { products, loading, addProduct, updateProduct, deleteProduct } = useProducts(pharmacy?.id);
  
  // --- UI State ---
  const [searchTerm, setSearchTerm] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  
  // --- Form & Feedback State ---
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState<{type: 'success' | 'error', message: string} | null>(null);

  // --- Helpers ---

  // Affiche une notification temporaire
  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  // Ouverture du modal (Ajout ou Édition)
  const handleOpenModal = (product?: Product) => {
    setFormError(null);
    
    // Tentative de récupération du contexte si manquant
    if (!pharmacy) {
       refreshProfile();
    }

    if (product) {
      setEditingProduct(product);
      setFormData({
        nom: product.nom,
        sku: product.sku || '',
        code_barres: product.code_barres || '',
        prix_achat: product.prix_achat.toString(),
        prix_vente: product.prix_vente.toString(),
        stock: product.stock.toString(),
        seuil_alerte: product.seuil_alerte.toString(),
        expiration_date: product.expiration_date || ''
      });
    } else {
      setEditingProduct(null);
      setFormData(initialFormState);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
    setFormError(null);
    setFormData(initialFormState);
  };

  // --- Actions ---

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Vérification critique
    if (!pharmacy) {
      setFormError("Erreur critique: Identifiant de pharmacie manquant. Veuillez rafraîchir la page (F5).");
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Nettoyage et Validation des champs
      const nom = formData.nom.trim();
      if (!nom) throw new Error("Le nom du produit est obligatoire.");

      // Fonction pour nettoyer les prix (virgule -> point)
      const cleanNumber = (val: string) => {
        if (!val) return 0;
        return parseFloat(val.replace(',', '.'));
      };

      const prixAchat = cleanNumber(formData.prix_achat);
      const prixVente = cleanNumber(formData.prix_vente);

      if (isNaN(prixAchat) || isNaN(prixVente)) {
        throw new Error("Les prix doivent être des nombres valides.");
      }

      const payload = {
        pharmacy_id: pharmacy.id,
        nom,
        sku: formData.sku.trim() || null,
        code_barres: formData.code_barres.trim() || null,
        prix_achat: prixAchat,
        prix_vente: prixVente,
        stock: parseInt(formData.stock) || 0,
        seuil_alerte: parseInt(formData.seuil_alerte) || 5,
        expiration_date: formData.expiration_date || null
      };

      // 2. Appel API
      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        showNotification('success', 'Produit modifié avec succès');
      } else {
        await addProduct(payload);
        showNotification('success', 'Produit ajouté avec succès');
      }
      
      handleCloseModal();
    } catch (err: any) {
      console.error("Erreur sauvegarde produit:", err);
      setFormError(err.message || "Une erreur est survenue lors de l'enregistrement.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Êtes-vous sûr de vouloir supprimer ce produit ? Cette action est irréversible.")) {
      try {
        await deleteProduct(id);
        showNotification('success', 'Produit supprimé');
      } catch (err: any) {
        showNotification('error', "Erreur lors de la suppression : " + err.message);
      }
    }
  };

  // --- Filtrage ---
  const filteredProducts = products.filter(p => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      p.nom.toLowerCase().includes(term) || 
      (p.code_barres && p.code_barres.includes(term)) ||
      (p.sku && p.sku.toLowerCase().includes(term));
    
    const matchesStock = showLowStockOnly ? p.stock <= p.seuil_alerte : true;

    return matchesSearch && matchesStock;
  });

  return (
    <div className="space-y-6">
      {/* Header Page */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Catalogue Produits</h1>
          <p className="text-sm text-gray-500 mt-1">{products.length} référence(s) enregistrée(s)</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="flex items-center px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors shadow-sm font-medium"
        >
          <Plus className="h-5 w-5 mr-2" />
          Ajouter un produit
        </button>
      </div>

      {notification && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded shadow-lg flex items-center transform transition-all duration-500 ease-in-out ${
          notification.type === 'success' ? 'bg-green-100 text-green-800 border border-green-200' : 'bg-red-100 text-red-800 border border-red-200'
        }`}>
          {notification.type === 'success' ? <CheckCircle className="w-5 h-5 mr-2"/> : <AlertCircle className="w-5 h-5 mr-2"/>}
          {notification.message}
        </div>
      )}

      {/* Barre d'outils (Filtres & Recherche) */}
      <div className="bg-white shadow rounded-lg p-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-96">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Rechercher (Nom, SKU, Code-barres)..."
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm transition-shadow"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="flex items-center w-full md:w-auto">
            <button
              onClick={() => setShowLowStockOnly(!showLowStockOnly)}
              className={`flex items-center justify-center w-full md:w-auto px-4 py-2 text-sm font-medium rounded-md border transition-colors ${
                showLowStockOnly 
                  ? 'bg-red-50 text-red-700 border-red-200 shadow-inner' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              <Filter className={`h-4 w-4 mr-2 ${showLowStockOnly ? 'text-red-500' : 'text-gray-500'}`} />
              {showLowStockOnly ? 'Filtre : Stock Bas' : 'Filtrer Stock Bas'}
            </button>
          </div>
        </div>
      </div>
      
      {/* Tableau des produits */}
      <div className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/3">Désignation</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">Référence</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prix</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">État Stock</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">Expiration</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                   <div className="flex justify-center items-center"><ArrowUpDown className="animate-spin mr-2 h-5 w-5"/> Chargement des données...</div>
                </td></tr>
              ) : filteredProducts.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-500 bg-gray-50">
                   <div className="flex flex-col items-center">
                     <Package className="h-10 w-10 text-gray-300 mb-2" />
                     <p>Aucun produit trouvé.</p>
                     {searchTerm && <button onClick={() => setSearchTerm('')} className="text-emerald-600 text-sm mt-1 hover:underline">Effacer la recherche</button>}
                   </div>
                </td></tr>
              ) : (
                filteredProducts.map((p) => {
                  const isLowStock = p.stock <= p.seuil_alerte;
                  const isOutOfStock = p.stock === 0;
                  return (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="ml-0">
                            <div className="text-sm font-bold text-gray-900">{p.nom}</div>
                            {p.code_barres && (
                              <div className="text-xs text-gray-500 flex items-center mt-1">
                                <Barcode className="h-3 w-3 mr-1" /> {p.code_barres}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 hidden md:table-cell">
                         {p.sku ? <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-xs">{p.sku}</span> : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-bold text-gray-900">{p.prix_vente.toFixed(2)} MAD</div>
                        <div className="text-xs text-gray-400">Achat: {p.prix_achat.toFixed(2)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                          isOutOfStock ? 'bg-red-100 text-red-800' :
                          isLowStock ? 'bg-orange-100 text-orange-800' : 
                          'bg-emerald-100 text-emerald-800'
                        }`}>
                          {isOutOfStock ? 'Rupture' : isLowStock ? 'Faible' : 'En stock'}
                          <span className="ml-1 font-bold">({p.stock})</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 hidden lg:table-cell">
                        {p.expiration_date ? (
                          <div className="flex items-center">
                             <Calendar className="h-3 w-3 mr-1 text-gray-400" />
                             {new Date(p.expiration_date).toLocaleDateString('fr-FR')}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          <button 
                            onClick={() => handleOpenModal(p)} 
                            className="text-emerald-600 hover:text-emerald-900 p-1 hover:bg-emerald-50 rounded"
                            title="Modifier"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(p.id)} 
                            className="text-red-600 hover:text-red-900 p-1 hover:bg-red-50 rounded"
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Formulaire */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            {/* Overlay */}
            <div className="fixed inset-0 transition-opacity" aria-hidden="true" onClick={handleCloseModal}>
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

            {/* Content */}
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
              <div className="bg-white px-6 pt-6 pb-4">
                <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-4">
                  <h3 className="text-xl font-bold text-gray-900">
                    {editingProduct ? 'Modifier le Produit' : 'Ajouter un nouveau produit'}
                  </h3>
                  <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-500 bg-gray-50 hover:bg-gray-100 rounded-full p-1 transition-colors">
                    <X className="h-6 w-6" />
                  </button>
                </div>

                {formError && (
                  <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-start">
                    <AlertCircle className="h-5 w-5 mr-2 shrink-0" />
                    {formError}
                  </div>
                )}

                <form id="productForm" onSubmit={handleSave} className="space-y-6">
                  {/* Section: Identification */}
                  <div>
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Identification</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="col-span-1 md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Nom du produit <span className="text-red-500">*</span></label>
                        <input 
                          type="text" 
                          required 
                          className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                          value={formData.nom} 
                          onChange={e => setFormData({...formData, nom: e.target.value})} 
                          placeholder="Ex: Doliprane 1000mg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Référence (SKU)</label>
                        <div className="flex rounded-md shadow-sm">
                          <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                            <Package className="h-4 w-4" />
                          </span>
                          <input 
                            type="text" 
                            className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-r-md border border-gray-300 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                            value={formData.sku} 
                            onChange={e => setFormData({...formData, sku: e.target.value})} 
                            placeholder="REF-001"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Code Barres</label>
                        <div className="flex rounded-md shadow-sm">
                          <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                            <Barcode className="h-4 w-4" />
                          </span>
                          <input 
                            type="text" 
                            className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-r-md border border-gray-300 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                            value={formData.code_barres} 
                            onChange={e => setFormData({...formData, code_barres: e.target.value})} 
                            placeholder="Scannez ici"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Section: Tarification */}
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Tarification</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prix Achat (HT) <span className="text-red-500">*</span></label>
                        <div className="relative rounded-md shadow-sm">
                          <input 
                            type="text" 
                            inputMode="decimal"
                            required 
                            className="block w-full pr-12 border-gray-300 rounded-md focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                            value={formData.prix_achat} 
                            onChange={e => setFormData({...formData, prix_achat: e.target.value})}
                            placeholder="0.00"
                          />
                          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                            <span className="text-gray-500 sm:text-sm">MAD</span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-emerald-700 mb-1">Prix Vente (TTC) <span className="text-red-500">*</span></label>
                        <div className="relative rounded-md shadow-sm">
                          <input 
                            type="text" 
                            inputMode="decimal"
                            required 
                            className="block w-full pr-12 border-emerald-300 text-emerald-900 placeholder-emerald-300 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm font-bold rounded-md"
                            value={formData.prix_vente} 
                            onChange={e => setFormData({...formData, prix_vente: e.target.value})} 
                            placeholder="0.00"
                          />
                          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                            <span className="text-emerald-500 sm:text-sm font-bold">MAD</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Section: Stock */}
                  <div>
                     <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Inventaire</h4>
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Stock Actuel</label>
                        <input 
                          type="number" 
                          min="0"
                          className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                          value={formData.stock} 
                          onChange={e => setFormData({...formData, stock: e.target.value})} 
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Seuil d'alerte</label>
                        <input 
                          type="number" 
                          min="0"
                          className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                          value={formData.seuil_alerte} 
                          onChange={e => setFormData({...formData, seuil_alerte: e.target.value})} 
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Date d'expiration <span className="text-gray-400 text-xs font-normal">(Optionnel)</span></label>
                        <input 
                          type="date" 
                          className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                          value={formData.expiration_date} 
                          onChange={e => setFormData({...formData, expiration_date: e.target.value})} 
                        />
                      </div>
                    </div>
                  </div>

                  {/* Boutons d'action INSIDE FORM */}
                  <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-100">
                    <button 
                      type="button" 
                      onClick={handleCloseModal}
                      disabled={isSubmitting}
                      className="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none"
                    >
                      Annuler
                    </button>
                    <button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors items-center"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      {isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Products;