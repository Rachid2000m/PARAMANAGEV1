import { supabase } from '../lib/supabase';
import { Product } from '../types';

export type DashboardPeriod = 'day' | 'week' | 'month' | 'year';

export const dashboardApi = {
  // Calculer les dates de début et fin selon la période
  getDateRange: (period: DashboardPeriod, refDate: Date) => {
    const start = new Date(refDate);
    const end = new Date(refDate);

    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    switch (period) {
      case 'week':
        // Lundi comme début de semaine
        const day = start.getDay() || 7;
        if (day !== 1) start.setHours(-24 * (day - 1));
        end.setDate(start.getDate() + 6);
        end.setHours(23, 59, 59, 999);
        break;
      case 'month':
        start.setDate(1);
        end.setMonth(end.getMonth() + 1, 0);
        end.setHours(23, 59, 59, 999);
        break;
      case 'year':
        start.setMonth(0, 1);
        end.setMonth(11, 31);
        end.setHours(23, 59, 59, 999);
        break;
    }

    return { start: start.toISOString(), end: end.toISOString() };
  },

  fetchStats: async (pharmacyId: string, startDate: string, endDate: string) => {
    // 1. Récupérer les ventes et les items sur la période
    const { data: sales, error } = await supabase
      .from('sales')
      .select(`
        id, created_at, net_a_payer, remise,
        sale_items (
          quantite,
          prix_unitaire,
          prix_achat_unitaire,
          total_ligne,
          product:products (id, nom)
        )
      `)
      .eq('pharmacy_id', pharmacyId)
      .gte('created_at', startDate)
      .lte('created_at', endDate);

    if (error) throw error;

    // 2. Calculer KPI
    let totalRevenue = 0; // Chiffre d'affaires (Net à payer)
    let grossProfit = 0;  // Marge brute sur les produits
    let totalRemises = 0; // Somme des remises globales
    
    // Map pour agréger les produits (Top 5)
    const productStats = new Map<string, { name: string, qty: number, revenue: number }>();
    const chartData = new Map<string, number>();

    sales?.forEach(sale => {
      totalRevenue += sale.net_a_payer;
      totalRemises += sale.remise;

      // Chart Data (Group by day)
      const dayKey = new Date(sale.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
      chartData.set(dayKey, (chartData.get(dayKey) || 0) + sale.net_a_payer);

      sale.sale_items.forEach((item: any) => {
        // Profit Brut Produit: (Prix vente unitaire - Prix achat snapshot) * Quantité
        // Note: Le prix unitaire ici est le prix catalogue au moment de la vente, avant remise globale
        const coutAchat = item.prix_achat_unitaire || 0;
        const margeLigne = (item.prix_unitaire - coutAchat) * item.quantite;
        grossProfit += margeLigne;

        // Top Products Aggregation
        if (item.product) {
            const pid = item.product.id;
            const current = productStats.get(pid) || { name: item.product.nom, qty: 0, revenue: 0 };
            productStats.set(pid, {
              name: item.product.nom,
              qty: current.qty + item.quantite,
              revenue: current.revenue + item.total_ligne
            });
        }
      });
    });

    // Profit Net = Marge Brute - Remises globales accordées
    const netProfit = grossProfit - totalRemises;

    // 3. Extraction Top Produits (Top 5 par Quantité)
    const allProducts = Array.from(productStats.values());
    // Tri par quantité décroissante
    const topByQty = [...allProducts].sort((a, b) => b.qty - a.qty).slice(0, 5);
    // On garde aussi le tri par revenu si besoin plus tard
    const topByRevenue = [...allProducts].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    // Format Chart Data
    const formattedChartData = Array.from(chartData).map(([name, value]) => ({ name, value }));

    return {
      salesCount: sales?.length || 0,
      revenue: totalRevenue,
      profit: netProfit,
      topByQty,
      topByRevenue,
      chartData: formattedChartData
    };
  },

  fetchAlerts: async (pharmacyId: string) => {
    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    const nextMonthStr = nextMonth.toISOString().split('T')[0];

    const { data: products, error } = await supabase
      .from('products')
      .select('id, nom, stock, seuil_alerte, expiration_date')
      .eq('pharmacy_id', pharmacyId);
    
    if (error) throw error;

    const alerts = {
      outOfStock: [] as Product[],
      lowStock: [] as Product[],
      expiring: [] as Product[]
    };

    products?.forEach((p: any) => {
      if (p.stock === 0) {
        alerts.outOfStock.push(p);
      } else if (p.stock <= p.seuil_alerte) {
        alerts.lowStock.push(p);
      }

      if (p.expiration_date && p.expiration_date <= nextMonthStr) {
        alerts.expiring.push(p);
      }
    });

    return alerts;
  }
};