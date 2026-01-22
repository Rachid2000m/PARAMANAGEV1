import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { dashboardApi, DashboardPeriod } from '../services/dashboardApi';
import { Product } from '../types';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  TrendingUp, AlertTriangle, Package, DollarSign, 
  ShoppingCart, AlertOctagon, Clock, Filter, Loader2, Trophy, BarChart3
} from 'lucide-react';

const Dashboard: React.FC = () => {
  const { pharmacy } = useAuth();
  
  // Filters
  const [period, setPeriod] = useState<DashboardPeriod>('day');
  const [refDate, setRefDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Data
  const [stats, setStats] = useState({
    salesCount: 0,
    revenue: 0,
    profit: 0,
    topByQty: [] as { name: string, qty: number, revenue: number }[],
    topByRevenue: [] as { name: string, qty: number, revenue: number }[],
    chartData: [] as any[]
  });
  
  const [alerts, setAlerts] = useState({
    outOfStock: [] as Product[],
    lowStock: [] as Product[],
    expiring: [] as Product[]
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pharmacy) {
      setLoading(false);
      return;
    }
    loadDashboardData();
  }, [pharmacy, period, refDate]);

  const loadDashboardData = async () => {
    if (!pharmacy) return;
    setLoading(true);
    try {
      const { start, end } = dashboardApi.getDateRange(period, new Date(refDate));
      
      const [statsData, alertsData] = await Promise.all([
        dashboardApi.fetchStats(pharmacy.id, start, end),
        dashboardApi.fetchAlerts(pharmacy.id)
      ]);

      setStats(statsData);
      setAlerts(alertsData);
    } catch (error) {
      console.error("Erreur Dashboard:", error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ title, value, icon: Icon, color, subValue, subLabel }: any) => (
    <div className="bg-white overflow-hidden shadow rounded-lg border border-gray-100">
      <div className="p-5">
        <div className="flex items-center">
          <div className={`flex-shrink-0 rounded-md p-3 ${color}`}>
            <Icon className="h-6 w-6 text-white" />
          </div>
          <div className="ml-5 w-0 flex-1">
            <dl>
              <dt className="text-sm font-medium text-gray-500 truncate">{title}</dt>
              <dd className="text-2xl font-bold text-gray-900">{value}</dd>
              {subValue && (
                <dd className="text-xs text-gray-400 mt-1 flex items-center">
                  {subValue} {subLabel && <span className="ml-1">{subLabel}</span>}
                </dd>
              )}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );

  if (!pharmacy && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mb-4" />
        <p className="text-gray-600">Configuration de la pharmacie introuvable.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-lg shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Tableau de Bord</h1>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            {['day', 'week', 'month', 'year'].map((p) => (
              <button 
                key={p}
                onClick={() => setPeriod(p as DashboardPeriod)} 
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${period === p ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {p === 'day' ? 'Jour' : p === 'week' ? 'Semaine' : p === 'month' ? 'Mois' : 'Année'}
              </button>
            ))}
          </div>

          <div className="relative">
            <input 
              type="date" 
              value={refDate}
              onChange={(e) => setRefDate(e.target.value)}
              className="pl-3 pr-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          
          <button onClick={loadDashboardData} className="p-2 bg-emerald-50 text-emerald-600 rounded-md hover:bg-emerald-100 transition-colors">
            <Filter className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-lg shadow-sm">
          <Loader2 className="animate-spin h-10 w-10 text-emerald-600 mb-4" />
          <p className="text-gray-500 animate-pulse">Analyse des données en cours...</p>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard 
              title="Chiffre d'Affaires" 
              value={`${stats.revenue.toFixed(2)} Dhs`} 
              icon={DollarSign} 
              color="bg-blue-600"
            />
            <StatCard 
              title="Profit Net Estimé" 
              value={`${stats.profit.toFixed(2)} Dhs`} 
              subValue={stats.revenue > 0 ? ((stats.profit / stats.revenue) * 100).toFixed(1) + '%' : '0%'}
              subLabel="de marge nette"
              icon={TrendingUp} 
              color="bg-emerald-600"
            />
            <StatCard 
              title="Nombre de Ventes" 
              value={stats.salesCount} 
              icon={ShoppingCart} 
              color="bg-purple-600"
            />
            <StatCard 
              title="Alertes Actives" 
              value={alerts.outOfStock.length + alerts.lowStock.length + alerts.expiring.length} 
              icon={AlertTriangle} 
              color="bg-orange-500"
            />
          </div>

          {/* Row 2: Charts & Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Chart */}
            <div className="lg:col-span-2 bg-white shadow rounded-lg p-6 flex flex-col">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center">
                <BarChart3 className="w-5 h-5 mr-2 text-emerald-600" /> Évolution du C.A.
              </h3>
              <div className="h-72 w-full min-w-0 flex-1">
                {stats.chartData.length > 0 ? (
                 <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats.chartData}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9CA3AF', fontSize: 12}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#9CA3AF', fontSize: 12}} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                        formatter={(value) => [`${Number(value).toFixed(2)} MAD`, 'Revenu']} 
                      />
                      <Area type="monotone" dataKey="value" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                    </AreaChart>
                 </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                    <TrendingUp className="h-10 w-10 mb-2 opacity-50" />
                    <p>Pas de données pour cette période</p>
                  </div>
                )}
              </div>
            </div>

            {/* Top Products */}
            <div className="bg-white shadow rounded-lg p-6 flex flex-col">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center">
                <Trophy className="w-5 h-5 mr-2 text-yellow-500" /> Top 5 Produits
              </h3>
              <div className="flex-1 overflow-y-auto">
                {stats.topByQty.length > 0 ? (
                  <div className="space-y-4">
                    {stats.topByQty.map((item, idx) => (
                      <div key={idx} className="relative">
                        <div className="flex justify-between items-center text-sm mb-1 z-10 relative">
                          <span className="font-medium text-gray-700 truncate w-3/5">{idx + 1}. {item.name}</span>
                          <div className="text-right">
                            <span className="font-bold text-gray-900">{item.qty}</span>
                            <span className="text-xs text-gray-400 ml-1">unités</span>
                          </div>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-1.5 mb-1">
                          <div 
                            className="bg-emerald-500 h-1.5 rounded-full" 
                            style={{ width: `${(item.qty / stats.topByQty[0].qty) * 100}%` }}
                          ></div>
                        </div>
                        <div className="text-right text-xs text-emerald-600 font-medium">
                           CA: {item.revenue.toFixed(2)} Dhs
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                    <Package className="h-8 w-8 mb-2 opacity-50" />
                    <p className="text-sm">Aucune vente enregistrée</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 3: Alerts (Full width) */}
          <div className="bg-white shadow rounded-lg p-6 overflow-hidden flex flex-col">
            <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center">
              <AlertTriangle className="w-5 h-5 mr-2 text-orange-500" /> Alertes de Stock et Expiration
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-red-600 uppercase tracking-wider mb-2">Ruptures ({alerts.outOfStock.length})</h4>
                {alerts.outOfStock.length === 0 && <p className="text-sm text-gray-400 italic">Aucune rupture.</p>}
                {alerts.outOfStock.slice(0, 5).map(p => (
                  <div key={p.id} className="flex items-center p-2 bg-red-50 rounded border border-red-100">
                    <AlertOctagon className="w-4 h-4 text-red-600 mr-2 flex-shrink-0" />
                    <span className="text-sm text-red-800 truncate">{p.nom}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-orange-600 uppercase tracking-wider mb-2">Stock Faible ({alerts.lowStock.length})</h4>
                 {alerts.lowStock.length === 0 && <p className="text-sm text-gray-400 italic">Aucun stock faible.</p>}
                 {alerts.lowStock.slice(0, 5).map(p => (
                  <div key={p.id} className="flex items-center p-2 bg-orange-50 rounded border border-orange-100">
                    <Package className="w-4 h-4 text-orange-600 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-orange-800 truncate">{p.nom}</div>
                      <div className="text-xs text-orange-600">Reste: {p.stock}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-yellow-600 uppercase tracking-wider mb-2">Expirations Proches ({alerts.expiring.length})</h4>
                 {alerts.expiring.length === 0 && <p className="text-sm text-gray-400 italic">Aucune expiration &lt; 30j.</p>}
                 {alerts.expiring.slice(0, 5).map(p => (
                  <div key={p.id} className="flex items-center p-2 bg-yellow-50 rounded border border-yellow-100">
                    <Clock className="w-4 h-4 text-yellow-600 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-yellow-800 truncate">{p.nom}</div>
                      <div className="text-xs text-yellow-600">{new Date(p.expiration_date!).toLocaleDateString('fr-FR')}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {(alerts.outOfStock.length > 5 || alerts.lowStock.length > 5 || alerts.expiring.length > 5) && (
              <div className="mt-4 text-center">
                <span className="text-xs text-gray-500">Certaines alertes sont masquées. Consultez l'onglet "Stocks" pour voir la liste complète.</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;