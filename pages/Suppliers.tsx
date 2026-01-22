import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { suppliersApi } from '../services/suppliersApi';
import { productsApi } from '../services/productsApi';
import { Supplier, SupplierProduct, Product } from '../types';
import { 
  Plus, Trash2, Phone, Mail, MapPin, Edit2, 
  ArrowLeft, Save, Briefcase, Package, Clock, DollarSign, X, Loader2
} from 'lucide-react';

const Suppliers: React.FC = () => {
  const { pharmacy } = useAuth();
  
  // --- Global State ---
  const [viewMode, setViewMode] = useState<'list' | 'detail'>('list');
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [error, setError] = useState<string | null>(null);

  // --- List View State ---
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ nom: '', telephone: '', email: '', adresse: '' });

  // --- Detail View State ---
  const [linkedProducts, setLinkedProducts] = useState<SupplierProduct[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [linkForm, setLinkForm] = useState({ productId: '', price: '', delay: '' });
  const [isLinking, setIsLinking] = useState(false);

  // Load Suppliers on mount
  useEffect(() => {
    if (pharmacy) {
      loadSuppliers();
    }
  }, [pharmacy]);

  // Load Products when entering Detail View
  useEffect(() => {
    if (viewMode === 'detail' && selectedSupplier && pharmacy) {
      loadDetailData();
    }
  }, [viewMode, selectedSupplier]);

  const loadSuppliers = async () => {
    if (!pharmacy) return;
    try {
      const data = await suppliersApi.fetchAll(pharmacy.id);
      setSuppliers(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const loadDetailData = async () => {
    if (!selectedSupplier || !pharmacy) return;
    try {
      const [links, products] = await Promise.all([
        suppliersApi.fetchSupplierProducts(selectedSupplier.id),
        productsApi.fetchAll(pharmacy.id)
      ]);
      setLinkedProducts(links);
      setAllProducts(products);
    } catch (err: any) {
      setError(err.message);
    }
  };

  // --- Handlers List View ---

  const openModal = (supplier?: Supplier) => {
    setError(null);
    if (supplier) {
      setEditingId(supplier.id);
      setFormData({
        nom: supplier.nom,
        telephone: supplier.telephone || '',
        email: supplier.email || '',
        adresse: supplier.adresse || ''
      });
    } else {
      setEditingId(null);
      setFormData({ nom: '', telephone: '', email: '', adresse: '' });
    }
    setIsModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pharmacy) return;
    
    try {
      const payload = { ...formData, pharmacy_id: pharmacy.id };
      
      if (editingId) {
        await suppliersApi.update(editingId, payload);
      } else {
        await suppliersApi.create(payload);
      }
      
      setIsModalOpen(false);
      loadSuppliers();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteSupplier = async (id: string) => {
    if (confirm('Supprimer ce fournisseur ? Toutes les associations produits seront perdues.')) {
      try {
        await suppliersApi.delete(id);
        setSuppliers(prev => prev.filter(s => s.id !== id));
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  const handleManage = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setViewMode('detail');
    setError(null);
  };

  // --- Handlers Detail View ---

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier || !linkForm.productId) return;
    
    setIsLinking(true);
    try {
      await suppliersApi.addSupplierProduct(
        selectedSupplier.id,
        linkForm.productId,
        linkForm.price ? parseFloat(linkForm.price) : null,
        linkForm.delay ? parseInt(linkForm.delay) : null
      );
      
      setLinkForm({ productId: '', price: '', delay: '' });
      loadDetailData(); // Refresh list
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLinking(false);
    }
  };

  const handleRemoveLink = async (id: string) => {
    if (confirm('Retirer ce produit du catalogue fournisseur ?')) {
      try {
        await suppliersApi.removeSupplierProduct(id);
        setLinkedProducts(prev => prev.filter(lp => lp.id !== id));
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  // --- RENDER ---

  if (viewMode === 'detail' && selectedSupplier) {
    return (
      <div className="space-y-6">
        {/* Header Détail */}
        <div className="flex items-center space-x-4">
          <button 
            onClick={() => setViewMode('list')}
            className="p-2 rounded-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-600"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{selectedSupplier.nom}</h1>
            <p className="text-sm text-gray-500 flex items-center space-x-3">
              {selectedSupplier.telephone && <span className="flex items-center"><Phone className="w-3 h-3 mr-1"/> {selectedSupplier.telephone}</span>}
              {selectedSupplier.email && <span className="flex items-center"><Mail className="w-3 h-3 mr-1"/> {selectedSupplier.email}</span>}
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md border border-red-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Formulaire Ajout Produit */}
          <div className="lg:col-span-1">
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                <Plus className="w-5 h-5 mr-2 text-emerald-600" /> Ajouter au catalogue
              </h3>
              <form onSubmit={handleAddLink} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Produit *</label>
                  <select
                    required
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                    value={linkForm.productId}
                    onChange={e => setLinkForm({...linkForm, productId: e.target.value})}
                  >
                    <option value="">Sélectionner un produit...</option>
                    {allProducts.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nom} {p.sku ? `(${p.sku})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Prix Fournisseur (MAD)</label>
                  <div className="mt-1 relative rounded-md shadow-sm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 sm:text-sm">Dh</span>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      className="focus:ring-emerald-500 focus:border-emerald-500 block w-full pl-10 sm:text-sm border-gray-300 rounded-md"
                      placeholder="0.00"
                      value={linkForm.price}
                      onChange={e => setLinkForm({...linkForm, price: e.target.value})}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Délai Livraison (Jours)</label>
                  <input
                    type="number"
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                    placeholder="Ex: 2"
                    value={linkForm.delay}
                    onChange={e => setLinkForm({...linkForm, delay: e.target.value})}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLinking}
                  className="w-full bg-emerald-600 border border-transparent rounded-md shadow-sm py-2 px-4 flex items-center justify-center text-sm font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLinking ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Associer le produit'}
                </button>
              </form>
            </div>
          </div>

          {/* Liste Produits Associés */}
          <div className="lg:col-span-2">
            <div className="bg-white shadow rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                <h3 className="text-lg font-medium text-gray-900">Catalogue ({linkedProducts.length})</h3>
              </div>
              
              {linkedProducts.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  Aucun produit associé à ce fournisseur.
                </div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Produit</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prix Achat</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Délai</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {linkedProducts.map(lp => (
                      <tr key={lp.id}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{lp.product?.nom}</div>
                          <div className="text-xs text-gray-500">{lp.product?.sku}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {lp.prix_fournisseur ? (
                             <span className="flex items-center font-medium"><DollarSign className="w-3 h-3 mr-1 text-gray-400"/> {lp.prix_fournisseur.toFixed(2)}</span>
                          ) : (
                             <span className="text-gray-400 italic">Non défini</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                           {lp.delai_livraison_jours ? (
                             <span className="flex items-center"><Clock className="w-3 h-3 mr-1 text-gray-400"/> {lp.delai_livraison_jours}j</span>
                          ) : '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <button 
                            onClick={() => handleRemoveLink(lp.id)}
                            className="text-red-600 hover:text-red-900 bg-red-50 p-1 rounded"
                            title="Retirer l'association"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- VIEW: LIST ---
  return (
    <div>
       <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Fournisseurs</h1>
        <button 
          onClick={() => openModal()} 
          className="flex items-center px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 shadow-sm transition-colors"
        >
          <Plus className="h-5 w-5 mr-2" /> Nouveau Fournisseur
        </button>
      </div>

      {error && <div className="mb-4 bg-red-50 text-red-700 p-3 rounded">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {suppliers.length === 0 ? (
           <div className="col-span-full text-center py-10 bg-white rounded-lg shadow-sm">
             <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-2" />
             <p className="text-gray-500">Aucun fournisseur enregistré.</p>
           </div>
        ) : suppliers.map(supplier => (
          <div key={supplier.id} className="bg-white shadow rounded-lg p-6 relative group hover:shadow-md transition-shadow border border-gray-100">
             <div className="flex justify-between items-start mb-4">
               <h3 className="text-lg font-bold text-gray-900 truncate pr-8" title={supplier.nom}>{supplier.nom}</h3>
               <div className="flex space-x-1">
                 <button onClick={() => openModal(supplier)} className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                    <Edit2 className="h-4 w-4" />
                 </button>
                 <button onClick={() => handleDeleteSupplier(supplier.id)} className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded">
                    <Trash2 className="h-4 w-4" />
                 </button>
               </div>
             </div>
             
             <div className="space-y-2 text-sm text-gray-600 mb-6 min-h-[4rem]">
                <div className="flex items-center">
                  <Phone className="h-4 w-4 mr-2 text-emerald-500 shrink-0" /> 
                  <span className="truncate">{supplier.telephone || 'Non renseigné'}</span>
                </div>
                <div className="flex items-center">
                  <Mail className="h-4 w-4 mr-2 text-emerald-500 shrink-0" /> 
                  <span className="truncate">{supplier.email || 'Non renseigné'}</span>
                </div>
                <div className="flex items-center">
                  <MapPin className="h-4 w-4 mr-2 text-emerald-500 shrink-0" /> 
                  <span className="truncate">{supplier.adresse || 'Non renseigné'}</span>
                </div>
             </div>

             <button 
               onClick={() => handleManage(supplier)}
               className="w-full flex items-center justify-center px-4 py-2 border border-emerald-600 text-emerald-600 rounded-md hover:bg-emerald-50 transition-colors text-sm font-medium"
             >
               <Package className="w-4 h-4 mr-2" /> Gérer le catalogue
             </button>
          </div>
        ))}
      </div>

      {/* Modal Ajout/Edit Fournisseur */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 px-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md shadow-xl transform transition-all">
            <div className="flex justify-between items-center mb-4">
               <h2 className="text-xl font-bold text-gray-900">
                 {editingId ? 'Modifier le fournisseur' : 'Ajouter un fournisseur'}
               </h2>
               <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-500"><X className="w-5 h-5"/></button>
            </div>
            
            <form onSubmit={handleSaveSupplier} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Nom *</label>
                <input 
                  required 
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                  value={formData.nom} 
                  onChange={e => setFormData({...formData, nom: e.target.value})} 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700">Téléphone</label>
                <input 
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                  value={formData.telephone} 
                  onChange={e => setFormData({...formData, telephone: e.target.value})} 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <input 
                  type="email"
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                  value={formData.email} 
                  onChange={e => setFormData({...formData, email: e.target.value})} 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Adresse</label>
                <textarea 
                  rows={3}
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                  value={formData.adresse} 
                  onChange={e => setFormData({...formData, adresse: e.target.value})} 
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">Annuler</button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm font-medium hover:bg-emerald-700 flex items-center">
                  <Save className="w-4 h-4 mr-2" /> Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Suppliers;