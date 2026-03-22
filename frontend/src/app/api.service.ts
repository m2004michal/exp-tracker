import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';

export interface Account {
  id: number;
  account_number: string;
  account_type: string | null;
  currency: string;
  card_number: string | null;
}

export interface User {
  id: number;
  name: string;
  accounts: Account[];
}

export interface Category {
  id: number;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  is_default: boolean;
}

export interface Payment {
  id: number;
  booking_date: string;
  operation_date: string;
  operation_type: string;
  title: string | null;
  sender_receiver: string | null;
  counterparty_account: string | null;
  card_used: string | null;
  amount: number;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
}

export interface UploadResult {
  user_name: string;
  account_number: string;
  total_in_file: number;
  inserted: number;
  skipped_duplicates: number;
}

export interface CategoryBreakdown {
  category_id: number;
  name: string;
  color: string;
  icon: string;
  count: number;
  total: number;
}

export interface PaymentSummary {
  total_count: number;
  total_income: number;
  total_expenses: number;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = 'http://localhost:8000/api';

  getUsers() {
    return this.http.get<User[]>(`${this.base}/users`);
  }

  getCategories() {
    return this.http.get<Category[]>(`${this.base}/categories`);
  }

  getPayments(accountId: number, offset = 0, limit = 50, sort = 'booking_date', order = 'desc', search = '', categoryId: number | null = null, dateFrom: string | null = null, dateTo: string | null = null) {
    let params = new HttpParams()
      .set('offset', offset)
      .set('limit', limit)
      .set('sort', sort)
      .set('order', order);
    if (search) params = params.set('search', search);
    if (categoryId !== null) params = params.set('category_id', categoryId);
    if (dateFrom) params = params.set('date_from', dateFrom);
    if (dateTo) params = params.set('date_to', dateTo);
    return this.http.get<Payment[]>(`${this.base}/accounts/${accountId}/payments`, { params });
  }

  getPaymentCount(accountId: number, search = '', categoryId: number | null = null, dateFrom: string | null = null, dateTo: string | null = null) {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    if (categoryId !== null) params = params.set('category_id', categoryId);
    if (dateFrom) params = params.set('date_from', dateFrom);
    if (dateTo) params = params.set('date_to', dateTo);
    return this.http.get<{ count: number }>(`${this.base}/accounts/${accountId}/payments/count`, { params });
  }

  getPaymentSummary(accountId: number, dateFrom: string | null = null, dateTo: string | null = null) {
    let params = new HttpParams();
    if (dateFrom) params = params.set('date_from', dateFrom);
    if (dateTo) params = params.set('date_to', dateTo);
    return this.http.get<PaymentSummary>(`${this.base}/accounts/${accountId}/payments/summary`, { params });
  }

  getCategoryBreakdown(accountId: number, dateFrom: string | null = null, dateTo: string | null = null) {
    let params = new HttpParams();
    if (dateFrom) params = params.set('date_from', dateFrom);
    if (dateTo) params = params.set('date_to', dateTo);
    return this.http.get<CategoryBreakdown[]>(`${this.base}/accounts/${accountId}/payments/by-category`, { params });
  }

  assignCategory(paymentId: number, categoryId: number) {
    return this.http.put<{ payment: Payment; retrained_count: number }>(`${this.base}/payments/${paymentId}/category`, { category_id: categoryId });
  }

  uploadCsv(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<UploadResult>(`${this.base}/upload`, fd);
  }

  deletePayment(paymentId: number) {
    return this.http.delete<{ deleted: number }>(`${this.base}/payments/${paymentId}`);
  }

  deleteAccount(accountId: number) {
    return this.http.delete<{ deleted: number }>(`${this.base}/accounts/${accountId}`);
  }
}
