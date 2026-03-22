import { Component, inject, signal, OnInit, HostListener, ElementRef } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ApiService, Payment, PaymentSummary, Category, CategoryBreakdown } from '../api.service';

@Component({
  selector: 'app-payments',
  standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink],
  template: `
    <div class="payments-page">
      <!-- Summary Bar -->
      @if (summary()) {
        <div class="summary-bar">
          <div class="summary-item">
            <span class="label">Transactions</span>
            <span class="value">{{ summary()!.total_count | number }}</span>
          </div>
          <div class="summary-sep"></div>
          <div class="summary-item">
            <span class="label">Income</span>
            <span class="value income">+{{ summary()!.total_income | number:'1.2-2' }}</span>
          </div>
          <div class="summary-sep"></div>
          <div class="summary-item">
            <span class="label">Expenses</span>
            <span class="value expense">{{ summary()!.total_expenses | number:'1.2-2' }}</span>
          </div>
          <div class="summary-sep"></div>
          <div class="summary-item">
            <span class="label">Balance</span>
            <span class="value" [class.income]="summary()!.total_income + summary()!.total_expenses >= 0" [class.expense]="summary()!.total_income + summary()!.total_expenses < 0">
              {{ summary()!.total_income + summary()!.total_expenses | number:'1.2-2' }}
            </span>
          </div>
        </div>
      }

      <!-- Category Breakdown -->
      @if (categoryBreakdown().length > 0) {
        <div class="category-grid">
          @for (cb of categoryBreakdown(); track cb.category_id) {
            <button class="category-card" [class.active]="categoryFilter() === cb.category_id" (click)="toggleCategoryFilter(cb.category_id)">
              <div class="cc-header">
                <span class="cc-dot" [style.background]="cb.color"></span>
                <span class="cc-name">{{ cb.name }}</span>
              </div>
              <div class="cc-stats">
                <span class="cc-count">{{ cb.count }}</span>
                <span class="cc-total" [class.positive]="cb.total > 0" [class.negative]="cb.total < 0">{{ cb.total | number:'1.2-2' }}</span>
              </div>
            </button>
          }
        </div>
      }

      <!-- Header -->
      <div class="page-header">
        <h2>Payments</h2>
        <div class="header-actions">
          @if (totalCount() > 0) {
            <span class="page-info">{{ page() * pageSize + 1 }}–{{ page() * pageSize + payments().length }} of {{ totalCount() | number }}</span>
          }
          <a routerLink="/upload" class="btn-secondary">Upload CSV</a>
        </div>
      </div>

      <!-- Filters -->
      <div class="filter-bar">
        <div class="search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" placeholder="Search..." [value]="searchQuery()" (input)="onSearchInput($event)" (keydown.enter)="applySearch()" />
          @if (searchQuery()) {
            <button class="search-clear" (click)="clearSearch()">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          }
        </div>
        <div class="date-presets">
          <button [class.active]="datePreset() === '1m'" (click)="setDatePreset('1m')">1M</button>
          <button [class.active]="datePreset() === '3m'" (click)="setDatePreset('3m')">3M</button>
          <button [class.active]="datePreset() === '6m'" (click)="setDatePreset('6m')">6M</button>
          <button [class.active]="datePreset() === '1y'" (click)="setDatePreset('1y')">1Y</button>
          <button [class.active]="datePreset() === 'all'" (click)="setDatePreset('all')">All</button>
        </div>
        <div class="date-range">
          <input type="date" [value]="dateFrom()" (change)="onDateFrom($event)" />
          <span class="date-sep">–</span>
          <input type="date" [value]="dateTo()" (change)="onDateTo($event)" />
        </div>
        @if (hasActiveFilters()) {
          <button class="btn-reset" (click)="resetFilters()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
            Reset
          </button>
        }
      </div>

      @if (payments().length === 0 && !loading()) {
        <div class="empty">No payments matching your filters.</div>
      }

      @if (payments().length > 0) {
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th class="col-date sortable" (click)="toggleSort('booking_date')">Date <span class="sort-icon" [class.active]="sortCol() === 'booking_date'" [class.asc]="sortCol() === 'booking_date' && sortOrder() === 'asc'"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span></th>
                <th class="col-category">Category</th>
                <th class="col-title sortable" (click)="toggleSort('title')">Description <span class="sort-icon" [class.active]="sortCol() === 'title'" [class.asc]="sortCol() === 'title' && sortOrder() === 'asc'"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span></th>
                <th class="col-amount sortable" (click)="toggleSort('amount')">Amount <span class="sort-icon" [class.active]="sortCol() === 'amount'" [class.asc]="sortCol() === 'amount' && sortOrder() === 'asc'"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span></th>
                <th class="col-actions"></th>
              </tr>
            </thead>
            <tbody>
              @for (p of payments(); track p.id; let i = $index) {
                <tr [style.animation-delay]="(i * 0.02) + 's'">
                  <td class="col-date">
                    <span class="date-primary">{{ p.booking_date | date:'dd MMM' }}</span>
                    <span class="date-year">{{ p.booking_date | date:'yyyy' }}</span>
                  </td>
                  <td class="col-category">
                    <button class="cat-cell" (click)="openCategoryDropdown(p.id, $event)">
                      <span class="cat-dot" [style.background]="p.category_color || '#9ca3af'"></span>
                      <span class="cat-name">{{ p.category_name || 'Other' }}</span>
                    </button>
                  </td>
                  <td class="col-title">
                    <div class="title-text">{{ p.title || p.sender_receiver || '—' }}</div>
                  </td>
                  <td class="col-amount">
                    <span class="amount-badge" [class.positive]="p.amount > 0" [class.negative]="p.amount < 0">
                      {{ p.amount > 0 ? '+' : '' }}{{ p.amount | number:'1.2-2' }} <small>PLN</small>
                    </span>
                  </td>
                  <td class="col-actions">
                    <button class="btn-delete-row" title="Delete payment" (click)="deletePayment(p.id)">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="pagination">
          <button [disabled]="page() === 0" (click)="goToPage(page() - 1)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg> Prev</button>
          <div class="page-pills">
            @for (p of getVisiblePages(); track p) {
              <button class="pill" [class.active]="p === page()" (click)="goToPage(p)">{{ p + 1 }}</button>
            }
          </div>
          <button [disabled]="payments().length < pageSize" (click)="goToPage(page() + 1)">Next <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button>
        </div>
      }
    </div>

    <!-- Fixed-position category dropdown -->
    @if (dropdownPaymentId() !== null) {
      <div class="cat-dropdown-overlay" (click)="dropdownPaymentId.set(null)"></div>
      <div class="cat-dropdown" [style.top.px]="dropdownTop()" [style.left.px]="dropdownLeft()">
        <div class="cat-dropdown-hint">Wrong category? Pick the correct one — all similar payments will be updated too.</div>
        @for (c of categories(); track c.id) {
          <button class="cat-option" [class.selected]="c.id === dropdownCurrentCatId()" (click)="assignCategory(dropdownPaymentId()!, c.id)">
            <span class="cat-dot" [style.background]="c.color"></span>
            {{ c.name }}
          </button>
        }
      </div>
    }

    <!-- Toast -->
    @if (toast()) {
      <div class="toast">{{ toast() }}</div>
    }
  `,
  styles: `
    .payments-page { animation: fadeIn 0.3s ease; }

    .summary-bar {
      display: flex; align-items: center; gap: 1.25rem;
      padding: 1rem 1.5rem; background: var(--bg-card);
      border: 1px solid var(--border); border-radius: var(--radius-md);
      margin-bottom: 1rem; animation: fadeSlideUp 0.3s ease both;
    }
    .summary-sep { width: 1px; height: 28px; background: var(--border); }
    .summary-item .label { display: block; font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.15rem; }
    .summary-item .value { font-family: var(--font-mono); font-size: 0.95rem; font-weight: 600; }
    .summary-item .value.income { color: var(--income); }
    .summary-item .value.expense { color: var(--expense); }

    .category-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 0.5rem; margin-bottom: 1.5rem; animation: fadeSlideUp 0.35s ease both;
    }
    .category-card {
      display: flex; flex-direction: column; gap: 0.4rem; padding: 0.65rem 0.8rem;
      background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-sm);
      cursor: pointer; font-family: var(--font-ui); text-align: left;
      transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
    }
    .category-card:hover { border-color: var(--border-hover); background: var(--bg-hover); }
    .category-card.active { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); background: rgba(59,130,246,0.05); }
    .cc-header { display: flex; align-items: center; gap: 0.4rem; }
    .cc-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .cc-name { font-size: 0.75rem; font-weight: 500; color: var(--text-secondary); }
    .cc-stats { display: flex; justify-content: space-between; align-items: baseline; }
    .cc-count { font-family: var(--font-mono); font-size: 0.95rem; font-weight: 600; color: var(--text-primary); }
    .cc-total { font-family: var(--font-mono); font-size: 0.75rem; font-weight: 500; }
    .cc-total.positive { color: var(--income); }
    .cc-total.negative { color: var(--expense); }

    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-header h2 { font-size: 1.15rem; font-weight: 600; }
    .header-actions { display: flex; align-items: center; gap: 1rem; }
    .page-info { font-size: 0.8rem; color: var(--text-muted); font-family: var(--font-mono); }

    .filter-bar { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .search-box {
      display: flex; align-items: center; gap: 0.5rem; flex: 1; min-width: 180px;
      padding: 0.45rem 0.7rem; background: var(--bg-card);
      border: 1px solid var(--border); border-radius: var(--radius-sm); transition: border-color 0.15s;
    }
    .search-box:focus-within { border-color: var(--accent); }
    .search-box svg { color: var(--text-muted); flex-shrink: 0; }
    .search-box input { flex: 1; border: none; outline: none; background: none; color: var(--text-primary); font-family: var(--font-ui); font-size: 0.85rem; }
    .search-box input::placeholder { color: var(--text-muted); }
    .search-clear { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; background: none; border: none; color: var(--text-muted); cursor: pointer; border-radius: 50%; transition: color 0.15s, background 0.15s; }
    .search-clear:hover { color: var(--text-primary); background: var(--bg-hover); }

    .date-presets {
      display: flex; gap: 0.15rem; background: var(--bg-card); border: 1px solid var(--border);
      border-radius: var(--radius-sm); padding: 0.15rem;
    }
    .date-presets button {
      padding: 0.3rem 0.55rem; font-family: var(--font-mono); font-size: 0.7rem; font-weight: 600;
      background: none; border: none; border-radius: 3px; color: var(--text-muted);
      cursor: pointer; transition: color 0.12s, background 0.12s;
    }
    .date-presets button:hover { color: var(--text-primary); background: var(--bg-hover); }
    .date-presets button.active { color: var(--accent); background: rgba(59,130,246,0.1); }

    .date-range { display: flex; align-items: center; gap: 0.3rem; }
    .date-range input {
      padding: 0.35rem 0.5rem; font-family: var(--font-mono); font-size: 0.75rem;
      background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border);
      border-radius: var(--radius-sm); transition: border-color 0.15s;
    }
    .date-range input:focus { border-color: var(--accent); outline: none; }
    .date-sep { color: var(--text-muted); font-size: 0.8rem; }

    .btn-reset {
      display: flex; align-items: center; gap: 0.35rem; padding: 0.45rem 0.75rem;
      font-family: var(--font-ui); font-size: 0.8rem; font-weight: 500; color: var(--text-secondary);
      background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-sm);
      cursor: pointer; white-space: nowrap; transition: border-color 0.15s, color 0.15s;
    }
    .btn-reset:hover { border-color: var(--border-hover); color: var(--text-primary); }
    .btn-secondary {
      padding: 0.4rem 0.9rem; font-size: 0.8rem; font-weight: 500; color: var(--text-secondary);
      background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-sm);
      text-decoration: none; transition: border-color 0.15s, color 0.15s;
    }
    .btn-secondary:hover { border-color: var(--border-hover); color: var(--text-primary); }
    .empty { text-align: center; color: var(--text-muted); padding: 3rem; }

    .table-container { background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); overflow: hidden; }
    table { width: 100%; border-collapse: collapse; }
    thead tr { background: var(--bg-surface); }
    th { text-align: left; padding: 0.7rem 1rem; font-size: 0.7rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 1px solid var(--border); background: var(--bg-surface); }
    th.sortable { cursor: pointer; user-select: none; transition: color 0.15s; }
    th.sortable:hover { color: var(--text-primary); }
    .sort-icon { display: inline-block; margin-left: 0.3rem; opacity: 0.25; transition: opacity 0.15s, transform 0.15s; vertical-align: middle; }
    .sort-icon.active { opacity: 1; color: var(--accent); }
    .sort-icon.asc { transform: rotate(180deg); }
    tbody tr { animation: fadeSlideUp 0.3s ease both; transition: background 0.12s; }
    tbody tr:hover { background: var(--bg-hover); }
    td { padding: 0.65rem 1rem; border-bottom: 1px solid var(--border); font-size: 0.875rem; }
    tbody tr:last-child td { border-bottom: none; }

    .col-date { width: 100px; white-space: nowrap; }
    .date-primary { font-family: var(--font-mono); font-size: 0.825rem; font-weight: 500; }
    .date-year { font-family: var(--font-mono); font-size: 0.7rem; color: var(--text-muted); margin-left: 0.35rem; }

    .col-category { width: 145px; }
    .cat-cell {
      display: inline-flex; align-items: center; gap: 0.35rem;
      padding: 0.15rem 0.4rem; border-radius: 4px; cursor: pointer;
      transition: background 0.12s; font-size: 0.78rem; font-weight: 500;
      border: 1px solid transparent; background: none; font-family: var(--font-ui);
      color: var(--text-primary);
    }
    .cat-cell:hover { background: var(--bg-hover); border-color: var(--border); }
    .cat-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    .cat-name { color: var(--text-secondary); white-space: nowrap; }

    /* Fixed dropdown rendered outside the table */
    .cat-dropdown-overlay { position: fixed; inset: 0; z-index: 999; }
    .cat-dropdown {
      position: fixed; z-index: 1000; width: 210px; max-height: 340px; overflow-y: auto;
      background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-md);
      box-shadow: 0 12px 32px rgba(0,0,0,0.25), 0 2px 8px rgba(0,0,0,0.1); padding: 0.3rem;
    }
    .cat-option {
      display: flex; align-items: center; gap: 0.5rem; width: 100%;
      padding: 0.45rem 0.6rem; border: none; background: none;
      color: var(--text-primary); font-family: var(--font-ui); font-size: 0.82rem;
      cursor: pointer; border-radius: var(--radius-sm); text-align: left; transition: background 0.1s;
    }
    .cat-option:hover { background: var(--bg-hover); }
    .cat-option.selected { background: rgba(59,130,246,0.1); color: var(--accent); font-weight: 600; }
    .cat-option .cat-dot { width: 8px; height: 8px; }
    .cat-dropdown-hint {
      padding: 0.5rem 0.6rem 0.4rem; font-size: 0.72rem; color: var(--text-muted);
      border-bottom: 1px solid var(--border); margin-bottom: 0.2rem; line-height: 1.4;
    }

    /* Toast */
    .toast {
      position: fixed; bottom: 1.5rem; left: 50%; transform: translateX(-50%);
      padding: 0.6rem 1.2rem; background: var(--bg-surface); color: var(--text-primary);
      border: 1px solid var(--border); border-radius: var(--radius-md);
      box-shadow: 0 8px 24px rgba(0,0,0,0.2); font-size: 0.85rem; font-weight: 500;
      z-index: 2000; animation: fadeSlideUp 0.25s ease both;
    }

    .col-title { }
    .title-text { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 300px; }
    .col-amount { text-align: right; width: 140px; }
    .amount-badge { display: inline-block; font-family: var(--font-mono); font-size: 0.85rem; font-weight: 600; padding: 0.2rem 0.6rem; border-radius: 4px; white-space: nowrap; }
    .amount-badge small { font-size: 0.65rem; font-weight: 400; opacity: 0.6; margin-left: 0.15rem; }
    .amount-badge.positive { color: var(--income); background: var(--income-bg); }
    .amount-badge.negative { color: var(--expense); background: var(--expense-bg); }

    .pagination { display: flex; align-items: center; justify-content: center; gap: 0.75rem; margin-top: 1.25rem; padding: 0.5rem 0; }
    .pagination > button { display: flex; align-items: center; gap: 0.35rem; padding: 0.4rem 0.8rem; font-family: var(--font-ui); font-size: 0.8rem; font-weight: 500; color: var(--text-secondary); background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-sm); cursor: pointer; transition: border-color 0.15s, color 0.15s; }
    .pagination > button:hover:not(:disabled) { border-color: var(--border-hover); color: var(--text-primary); }
    .pagination > button:disabled { opacity: 0.3; cursor: not-allowed; }
    .page-pills { display: flex; gap: 0.25rem; }
    .pill { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 0.8rem; font-weight: 500; color: var(--text-muted); background: none; border: 1px solid transparent; border-radius: var(--radius-sm); cursor: pointer; transition: all 0.15s; }
    .pill:hover { color: var(--text-primary); background: var(--bg-hover); }
    .pill.active { color: var(--accent); background: rgba(59,130,246,0.1); border-color: rgba(59,130,246,0.2); }

    .col-actions { width: 40px; text-align: center; }
    .btn-delete-row { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; background: none; border: 1px solid transparent; border-radius: var(--radius-sm); color: var(--text-muted); cursor: pointer; opacity: 0; transition: opacity 0.15s, color 0.15s, background 0.15s, border-color 0.15s; }
    tr:hover .btn-delete-row { opacity: 1; }
    .btn-delete-row:hover { color: var(--expense); background: var(--expense-bg); border-color: rgba(239,68,68,0.2); }

    @media (max-width: 768px) {
      .summary-bar { flex-wrap: wrap; gap: 0.75rem; }
      .summary-sep { display: none; }
      .category-grid { grid-template-columns: repeat(2, 1fr); }
      .col-category { display: none; }
      th.col-category { display: none; }
      .title-text { max-width: 180px; }
      .date-range { display: none; }
    }
  `,
})
export class PaymentsComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);

  payments = signal<Payment[]>([]);
  totalCount = signal(0);
  summary = signal<PaymentSummary | null>(null);
  categories = signal<Category[]>([]);
  categoryBreakdown = signal<CategoryBreakdown[]>([]);
  page = signal(0);
  loading = signal(false);
  sortCol = signal('booking_date');
  sortOrder = signal<'asc' | 'desc'>('desc');
  searchQuery = signal('');
  activeSearch = signal('');
  categoryFilter = signal<number | null>(null);
  dateFrom = signal<string | null>(null);
  dateTo = signal<string | null>(null);
  datePreset = signal<string>('all');

  // Dropdown state (fixed positioning)
  dropdownPaymentId = signal<number | null>(null);
  dropdownCurrentCatId = signal<number | null>(null);
  dropdownTop = signal(0);
  dropdownLeft = signal(0);
  toast = signal<string | null>(null);

  pageSize = 50;
  private accountId = 0;
  private searchDebounce: ReturnType<typeof setTimeout> | null = null;

  ngOnInit() {
    this.accountId = +this.route.snapshot.params['accountId'];
    this.api.getCategories().subscribe((c) => this.categories.set(c));
    this.loadPayments();
    this.loadCount();
    this.loadSummaryAndBreakdown();
  }

  loadSummaryAndBreakdown() {
    this.api.getPaymentSummary(this.accountId, this.dateFrom(), this.dateTo()).subscribe((s) => this.summary.set(s));
    this.api.getCategoryBreakdown(this.accountId, this.dateFrom(), this.dateTo()).subscribe((b) => this.categoryBreakdown.set(b));
  }

  loadPayments() {
    this.loading.set(true);
    this.api
      .getPayments(this.accountId, this.page() * this.pageSize, this.pageSize, this.sortCol(), this.sortOrder(), this.activeSearch(), this.categoryFilter(), this.dateFrom(), this.dateTo())
      .subscribe((data) => { this.payments.set(data); this.loading.set(false); });
  }

  loadCount() {
    this.api.getPaymentCount(this.accountId, this.activeSearch(), this.categoryFilter(), this.dateFrom(), this.dateTo())
      .subscribe((r) => this.totalCount.set(r.count));
  }

  onSearchInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    if (this.searchDebounce) clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.applySearch(), 350);
  }

  applySearch() {
    if (this.searchDebounce) clearTimeout(this.searchDebounce);
    this.activeSearch.set(this.searchQuery());
    this.page.set(0);
    this.loadPayments();
    this.loadCount();
  }

  clearSearch() {
    this.searchQuery.set(''); this.activeSearch.set('');
    this.page.set(0); this.loadPayments(); this.loadCount();
  }

  setDatePreset(preset: string) {
    if (this.datePreset() === preset && preset !== 'all') {
      this.datePreset.set('all');
      this.dateFrom.set(null);
      this.dateTo.set(null);
    } else {
      this.datePreset.set(preset);
      const now = new Date();
      const to = now.toISOString().slice(0, 10);
      let from: string | null = null;
      if (preset === '1m') { const d = new Date(now); d.setMonth(d.getMonth() - 1); from = d.toISOString().slice(0, 10); }
      else if (preset === '3m') { const d = new Date(now); d.setMonth(d.getMonth() - 3); from = d.toISOString().slice(0, 10); }
      else if (preset === '6m') { const d = new Date(now); d.setMonth(d.getMonth() - 6); from = d.toISOString().slice(0, 10); }
      else if (preset === '1y') { const d = new Date(now); d.setFullYear(d.getFullYear() - 1); from = d.toISOString().slice(0, 10); }
      this.dateFrom.set(preset === 'all' ? null : from);
      this.dateTo.set(preset === 'all' ? null : to);
    }
    this.page.set(0); this.loadPayments(); this.loadCount(); this.loadSummaryAndBreakdown();
  }

  onDateFrom(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.dateFrom.set(val || null);
    this.datePreset.set('custom');
    this.page.set(0); this.loadPayments(); this.loadCount(); this.loadSummaryAndBreakdown();
  }

  onDateTo(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.dateTo.set(val || null);
    this.datePreset.set('custom');
    this.page.set(0); this.loadPayments(); this.loadCount(); this.loadSummaryAndBreakdown();
  }

  toggleCategoryFilter(categoryId: number) {
    this.categoryFilter.set(this.categoryFilter() === categoryId ? null : categoryId);
    this.page.set(0); this.loadPayments(); this.loadCount();
  }

  hasActiveFilters(): boolean {
    return this.sortCol() !== 'booking_date' || this.sortOrder() !== 'desc' || !!this.activeSearch() || this.categoryFilter() !== null || this.datePreset() !== 'all';
  }

  resetFilters() {
    this.sortCol.set('booking_date'); this.sortOrder.set('desc');
    this.searchQuery.set(''); this.activeSearch.set('');
    this.categoryFilter.set(null);
    this.dateFrom.set(null); this.dateTo.set(null); this.datePreset.set('all');
    this.page.set(0); this.loadPayments(); this.loadCount();
  }

  toggleSort(col: string) {
    if (this.sortCol() === col) { this.sortOrder.set(this.sortOrder() === 'desc' ? 'asc' : 'desc'); }
    else { this.sortCol.set(col); this.sortOrder.set('desc'); }
    this.page.set(0); this.loadPayments();
  }

  openCategoryDropdown(paymentId: number, event: Event) {
    event.stopPropagation();
    if (this.dropdownPaymentId() === paymentId) {
      this.dropdownPaymentId.set(null);
      return;
    }
    const el = event.target as HTMLElement;
    const btn = el.closest('.cat-cell') as HTMLElement;
    const rect = btn.getBoundingClientRect();
    this.dropdownTop.set(rect.bottom + 4);
    this.dropdownLeft.set(rect.left);
    this.dropdownCurrentCatId.set(this.payments().find(p => p.id === paymentId)?.category_id ?? null);
    this.dropdownPaymentId.set(paymentId);
  }

  assignCategory(paymentId: number, categoryId: number) {
    this.dropdownPaymentId.set(null);
    this.api.assignCategory(paymentId, categoryId).subscribe((res) => {
      const updated = res.payment;
      const title = updated.title || 'Payment';
      const catName = updated.category_name || 'Other';
      const extra = res.retrained_count > 1 ? ` (${res.retrained_count} similar updated)` : '';
      this.showToast(`"${title}" → ${catName}${extra}`);

      // Reload everything to reflect all server-side changes
      this.loadPayments();
      this.loadSummaryAndBreakdown();
    });
  }

  private toastTimeout: ReturnType<typeof setTimeout> | null = null;
  private showToast(msg: string) {
    this.toast.set(msg);
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => this.toast.set(null), 3000);
  }

  goToPage(p: number) { this.page.set(p); this.loadPayments(); }

  getVisiblePages(): number[] {
    const total = Math.ceil(this.totalCount() / this.pageSize);
    const current = this.page();
    const pages: number[] = [];
    for (let i = Math.max(0, current - 2); i <= Math.min(total - 1, current + 2); i++) pages.push(i);
    return pages;
  }

  deletePayment(paymentId: number) {
    this.api.deletePayment(paymentId).subscribe(() => {
      this.payments.update((list) => list.filter((p) => p.id !== paymentId));
      this.totalCount.update((c) => c - 1);
      this.loadSummaryAndBreakdown();
    });
  }
}
