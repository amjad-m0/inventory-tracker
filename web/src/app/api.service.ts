import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface Product {
  id: number; sku: string; name: string; unit: string;
  reorder_level: number; quantity: number; low_stock: boolean;
}
export interface Movement {
  id: number; product_id: number; kind: 'IN' | 'OUT'; quantity: number; note: string | null; created_at: string;
}
export interface Summary { products: number; units_in_stock: number; low_stock: number; }

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  products(lowOnly: boolean) {
    return this.http.get<Product[]>('/api/products', { params: lowOnly ? { low_stock: true } : {} });
  }
  summary() { return this.http.get<Summary>('/api/summary'); }
  addProduct(p: { sku: string; name: string; unit: string; reorder_level: number }) {
    return this.http.post<Product>('/api/products', p);
  }
  deleteProduct(id: number) { return this.http.delete<void>(`/api/products/${id}`); }
  movements(id: number) { return this.http.get<Movement[]>(`/api/products/${id}/movements`); }
  move(id: number, kind: 'IN' | 'OUT', quantity: number, note: string) {
    return this.http.post<Product>(`/api/products/${id}/movements`, { kind, quantity, note: note || null });
  }
}
