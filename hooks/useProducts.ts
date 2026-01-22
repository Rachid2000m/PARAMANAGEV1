import { useState, useEffect, useCallback } from 'react';
import { productsApi, ProductInput } from '../services/productsApi';
import { Product } from '../types';

export const useProducts = (pharmacyId: string | undefined) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    if (!pharmacyId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await productsApi.fetchAll(pharmacyId);
      setProducts(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [pharmacyId]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const addProduct = async (product: ProductInput) => {
    try {
      const newProduct = await productsApi.create(product);
      setProducts(prev => [...prev, newProduct]);
      return newProduct;
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  const updateProduct = async (id: string, product: Partial<ProductInput>) => {
    try {
      const updated = await productsApi.update(id, product);
      setProducts(prev => prev.map(p => p.id === id ? updated : p));
      return updated;
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await productsApi.delete(id);
      setProducts(prev => prev.filter(p => p.id !== id));
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  return {
    products,
    loading,
    error,
    refresh: fetchProducts,
    addProduct,
    updateProduct,
    deleteProduct
  };
};