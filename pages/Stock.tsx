import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../hooks/useProducts';
import { stockApi } from '../services/stockApi';
import { Product } from '../types';
import { 
  Search, ArrowUpCircle, ArrowDownCircle, AlertTriangle, 
  RotateCcw, Calendar, CheckCircle2, AlertOctagon, X 
} from 'lucide-react';

type Tab = 'inventory' | 'alerts';
type MovementType = 'IN' | 'OUT' | 'ADJUST';

const Stock: React.FC = () => {
  const { pharmacy } = useAuth();
  const { products, loading, refresh } = useProducts(pharmacy?.id);
  const [activeTab, setActiveTab] = useState<Tab>('inventory');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [moveType, setMoveType] = useState<MovementType>('IN');
  const [moveQty, setMoveQty] = useState('');
  const [moveNote, setMoveNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Helpers ---
  const getStockStatus = (p: Product) => {
    if (p.stock === 0) return { label: 'Rupture', color: 'bg-red-100 text-red-800', icon: AlertOctagon };
    if (p.stock <= p.seuil_alerte) return { label: 'Stock Bas', color: 'bg-orange-100 text-orange-800', icon: AlertTriangle };
    return { label: 'OK', color: 'bg-green-100 text-green-800', icon: CheckCircle2 };
  };

  const isExpiringSoon = (dateStr: string | null) => {
    if (!dateStr) return false;
    const today = new Date();
    const exp = new Date(dateStr);
    const diffTime = exp.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 30; // 30 jours
  };

  // --- Actions ---
  const openMovementModal = (product: Product, type: MovementType) => {
    setSelectedProduct(product);
    setMoveType(type);
    setMoveQty('');
    setMoveNote('');
    setError(null);
    setIsModalOpen(true);
  };

  const handleMovementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pharmacy || !selectedProduct) return;
    setSubmitting(true);
    setError(null);

    try {
      const qty = parseInt(moveQty);
      if (isNaN(qty) || qty === 0) throw new Error("Quantité invalide");

      await stockApi.createMovement(
        pharmacy.id,
        selectedProduct.id,
        moveType,
        qty,
        moveNote,
        selectedProduct.stock
      );

      await refresh();
      setIsModalOpen(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // --- Filtering ---
  const filteredProducts = products.filter(p => 
    p.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.sku && p.sku.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const outOfStock = products.filter(p => p.stock === 0);
  const lowStock = products.filter(p => p.stock > 0 && p.stock <= p.seuil_alerte);
  const expiringProducts = products.filter(p => isExpiringSoon(p.expiration_date));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Gestion de Stock</h1>
        
        {/* Tabs */}
        <div className="bg-gray-100 p-1 rounded-lg flex space-x-1">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'inventory' ? 'bg-white text-gray-900 shadow' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Inventaire
          </button>
          <button
            onClick={() => setActiveTab('alerts')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center ${
              activeTab === 'alerts' ? 'bg-white text-gray-900 shadow' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Alertes
            {(outOfStock.length + lowStock.length + expiringProducts.length) > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                {outOfStock.length + lowStock.length + expiringProducts.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'inventory' ? (
        <>
          {/* Search Bar */}
          <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher un produit (Nom, SKU)..."
                className="w-full pl-10 pr-4 py-2 border rounded-md focus:ring-emerald-500 focus:border-emerald-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Table */}
          <div className="bg-white shadow rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Produit</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Stock</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Statut</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Mouvements</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {loading ? (
                     <tr><td colSpan={4} className="px-6 py-12 text-center text-gray-500">Chargement...</td></tr>
                  ) : filteredProducts.length === 0 ? (
                    <tr><td colSpan={4} className="px-6 py-12 text-center text-gray-500">Aucun produit trouvé.</td></tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const status = getStockStatus(p);
                      const StatusIcon = status.icon;
                      return (
                        <tr key={p.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-gray-900">{p.nom}</div>
                            <div className="text-xs text-gray-500">SKU: {p.sku || '-'}</div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className="text-lg font-bold text-gray-800">{p.stock}</span>
                            <div className="text-xs text-gray-400">Seuil: {p.seuil_alerte}</div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                              <StatusIcon className="w-3 h-3 mr-1" />
                              {status.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center space-x-2">
                            <button 
                              onClick={() => openMovementModal(p, 'IN')}
                              className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-emerald-700 bg-emerald-100 hover:bg-emerald-200"
                              title="Entrée de stock"
                            >
                              <ArrowUpCircle className="w-4 h-4 mr-1" /> Entrée
                            </button>
                            <button 
                              onClick={() => openMovementModal(p, 'OUT')}
                              className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-red-700 bg-red-100 hover:bg-red-200"
                              title="Sortie de stock"
                            >
                              <ArrowDownCircle className="w-4 h-4 mr-1" /> Sortie
                            </button>
                            <button 
                              onClick={() => openMovementModal(p, 'ADJUST')}
                              className="inline-flex items-center px-2 py-1 border border-gray-300 text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50"
                              title="Ajustement manuel"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {/* Rupture */}
          <div className="bg-white shadow rounded-lg border-t-4 border-red-500 overflow-hidden">
            <div className="p-4 bg-red-50 border-b border-red-100 flex justify-between items-center">
              <h3 className="font-bold text-red-900 flex items-center">
                <AlertOctagon className="w-5 h-5 mr-2" /> Rupture de stock
              </h3>
              <span className="bg-white text-red-700 text-xs font-bold px-2 py-1 rounded-full">{outOfStock.length}</span>
            </div>
            <ul className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
              {outOfStock.length === 0 ? <li className="p-4 text-sm text-gray-500 text-center">Aucune rupture.</li> :
              outOfStock.map(p => (
                <li key={p.id} className="p-4 flex justify-between items-center hover:bg-gray-50">
                  <span className="text-sm font-medium text-gray-900">{p.nom}</span>
                  <button onClick={() => openMovementModal(p, 'IN')} className="text-xs text-blue-600 hover:underline">Réapprovisionner</button>
                </li>
              ))}
            </ul>
          </div>

          {/* Stock Bas */}
          <div className="bg-white shadow rounded-lg border-t-4 border-orange-400 overflow-hidden">
             <div className="p-4 bg-orange-50 border-b border-orange-100 flex justify-between items-center">
              <h3 className="font-bold text-orange-900 flex items-center">
                <AlertTriangle className="w-5 h-5 mr-2" /> Stock Critique
              </h3>
              <span className="bg-white text-orange-700 text-xs font-bold px-2 py-1 rounded-full">{lowStock.length}</span>
            </div>
            <ul className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
               {lowStock.length === 0 ? <li className="p-4 text-sm text-gray-500 text-center">Aucune alerte.</li> :
               lowStock.map(p => (
                <li key={p.id} className="p-4 flex justify-between items-center hover:bg-gray-50">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{p.nom}</div>
                    <div className="text-xs text-orange-600">Stock: {p.stock} / Seuil: {p.seuil_alerte}</div>
                  </div>
                  <button onClick={() => openMovementModal(p, 'IN')} className="text-xs text-blue-600 hover:underline">Réapprovisionner</button>
                </li>
              ))}
            </ul>
          </div>

          {/* Expirations */}
          <div className="bg-white shadow rounded-lg border-t-4 border-yellow-400 overflow-hidden">
             <div className="p-4 bg-yellow-50 border-b border-yellow-100 flex justify-between items-center">
              <h3 className="font-bold text-yellow-900 flex items-center">
                <Calendar className="w-5 h-5 mr-2" /> Expirations Proches
              </h3>
              <span className="bg-white text-yellow-700 text-xs font-bold px-2 py-1 rounded-full">{expiringProducts.length}</span>
            </div>
            <ul className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
              {expiringProducts.length === 0 ? <li className="p-4 text-sm text-gray-500 text-center">Aucune expiration proche.</li> :
              expiringProducts.map(p => (
                <li key={p.id} className="p-4 flex justify-between items-center hover:bg-gray-50">
                   <div>
                    <div className="text-sm font-medium text-gray-900">{p.nom}</div>
                    <div className="text-xs text-gray-500">Exp: {new Date(p.expiration_date!).toLocaleDateString('fr-FR')}</div>
                  </div>
                  <button onClick={() => openMovementModal(p, 'OUT')} className="text-xs text-red-600 hover:underline">Retirer</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Movement Modal */}
      {isModalOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" onClick={() => setIsModalOpen(false)}>
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>
            <span className="hidden sm:inline-block sm:align-middle sm:h-screen">&#8203;</span>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Mouvement de Stock : {selectedProduct.nom}
                  </h3>
                  <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-500">
                    <X className="h-6 w-6" />
                  </button>
                </div>

                {error && (
                  <div className="mb-4 bg-red-50 text-red-700 p-3 rounded text-sm flex items-center">
                    <AlertTriangle className="h-4 w-4 mr-2" /> {error}
                  </div>
                )}

                <form id="moveForm" onSubmit={handleMovementSubmit}>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700">Type de mouvement</label>
                    <select
                      value={moveType}
                      onChange={(e) => setMoveType(e.target.value as MovementType)}
                      className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm rounded-md"
                    >
                      <option value="IN">Entrée (Approvisionnement, Retour)</option>
                      <option value="OUT">Sortie (Perte, Vol, Usage interne)</option>
                      <option value="ADJUST">Ajustement Inventaire</option>
                    </select>
                  </div>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700">
                      Quantité {moveType === 'ADJUST' && '(Utilisez - pour réduire)'}
                    </label>
                    <input
                      type="number"
                      required
                      min={moveType === 'ADJUST' ? undefined : "1"}
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                      value={moveQty}
                      onChange={(e) => setMoveQty(e.target.value)}
                    />
                    <p className="mt-1 text-xs text-gray-500">Stock actuel : {selectedProduct.stock}</p>
                  </div>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700">Note / Justification</label>
                    <textarea
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                      rows={3}
                      value={moveNote}
                      onChange={(e) => setMoveNote(e.target.value)}
                      placeholder="Ex: Livraison fournisseur BL-123..."
                    />
                  </div>
                </form>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  type="submit"
                  form="moveForm"
                  disabled={submitting}
                  className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 text-base font-medium text-white sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50
                    ${moveType === 'OUT' ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}
                  `}
                >
                  {submitting ? 'Enregistrement...' : 'Confirmer'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Stock;