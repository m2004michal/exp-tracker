import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { ApiService, User, PaymentSummary } from '../api.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  template: `
    <div class="dashboard">
      @if (users().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>
            </svg>
          </div>
          <h2>No data yet</h2>
          <p>Upload an mBank CSV export to start tracking your expenses.</p>
          <a routerLink="/upload" class="btn-primary">Upload CSV</a>
        </div>
      } @else {
        @for (user of users(); track user.id) {
          <div class="user-section">
            <div class="section-header">
              <div class="user-badge">
                <div class="avatar">{{ user.name.charAt(0) }}</div>
                <div>
                  <h2>{{ user.name }}</h2>
                  <span class="account-count">{{ user.accounts.length }} account{{ user.accounts.length > 1 ? 's' : '' }}</span>
                </div>
              </div>
            </div>

            @if (getUserTotal(user); as t) {
              <div class="stats-row">
                <div class="stat-card" style="animation-delay: 0.05s">
                  <span class="stat-label">Transactions</span>
                  <span class="stat-value">{{ t.total_count | number }}</span>
                </div>
                <div class="stat-card income" style="animation-delay: 0.1s">
                  <span class="stat-label">Income</span>
                  <span class="stat-value">{{ t.total_income | number:'1.2-2' }} <small>PLN</small></span>
                </div>
                <div class="stat-card expense" style="animation-delay: 0.15s">
                  <span class="stat-label">Expenses</span>
                  <span class="stat-value">{{ t.total_expenses | number:'1.2-2' }} <small>PLN</small></span>
                </div>
              </div>
            }

            <div class="accounts-grid">
              @for (acc of user.accounts; track acc.id; let i = $index) {
                <a [routerLink]="['/payments', acc.id]" class="account-card" [style.animation-delay]="(0.2 + i * 0.05) + 's'">
                  <div class="card-top">
                    <span class="account-type-badge">{{ acc.account_type }}</span>
                    <span class="currency-badge">{{ acc.currency }}</span>
                  </div>
                  <div class="account-number">{{ acc.account_number }}</div>
                  @if (acc.card_number) {
                    <div class="card-number">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>
                      </svg>
                      {{ acc.card_number }}
                    </div>
                  }
                  <div class="card-actions">
                    <button class="btn-delete" title="Delete account and all its payments" (click)="deleteAccount($event, acc.id)">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                      </svg>
                    </button>
                    <div class="card-arrow">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                      </svg>
                    </div>
                  </div>
                </a>
              }
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .dashboard {
      animation: fadeIn 0.3s ease;
    }

    /* Empty State */
    .empty-state {
      text-align: center;
      padding: 5rem 2rem;
      animation: fadeSlideUp 0.4s ease both;
    }
    .empty-icon {
      color: var(--text-muted);
      margin-bottom: 1.5rem;
    }
    .empty-state h2 {
      font-size: 1.3rem;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }
    .empty-state p {
      color: var(--text-secondary);
      margin-bottom: 1.5rem;
      font-size: 0.95rem;
    }
    .btn-primary {
      display: inline-block;
      padding: 0.6rem 1.5rem;
      background: var(--accent);
      color: white;
      text-decoration: none;
      border-radius: var(--radius-sm);
      font-weight: 500;
      font-size: 0.9rem;
      transition: background 0.15s;
    }
    .btn-primary:hover { background: var(--accent-hover); }

    /* User Section */
    .section-header {
      margin-bottom: 1.5rem;
    }
    .user-badge {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .avatar {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--accent), #6366f1);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 1rem;
      color: white;
    }
    .user-badge h2 {
      font-size: 1.15rem;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .account-count {
      font-size: 0.8rem;
      color: var(--text-muted);
    }

    /* Stats */
    .stats-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.75rem;
      margin-bottom: 1.5rem;
    }
    .stat-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1rem 1.2rem;
      animation: fadeSlideUp 0.4s ease both;
    }
    .stat-card.income { border-left: 3px solid var(--income); }
    .stat-card.expense { border-left: 3px solid var(--expense); }
    .stat-label {
      display: block;
      font-size: 0.75rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 0.4rem;
    }
    .stat-value {
      font-family: var(--font-mono);
      font-size: 1.15rem;
      font-weight: 600;
      letter-spacing: -0.02em;
    }
    .stat-value small {
      font-size: 0.75rem;
      color: var(--text-muted);
      font-weight: 400;
    }
    .stat-card.income .stat-value { color: var(--income); }
    .stat-card.expense .stat-value { color: var(--expense); }

    /* Account Cards */
    .accounts-grid {
      display: grid;
      gap: 0.75rem;
    }
    .account-card {
      display: block;
      position: relative;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1.2rem;
      text-decoration: none;
      color: inherit;
      transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
      animation: fadeSlideUp 0.4s ease both;
    }
    .account-card:hover {
      border-color: var(--accent);
      box-shadow: 0 0 0 1px var(--accent), 0 4px 20px rgba(59, 130, 246, 0.08);
      transform: translateY(-1px);
    }
    .card-top {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
    }
    .account-type-badge {
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.2rem 0.6rem;
      background: rgba(59, 130, 246, 0.1);
      color: var(--accent);
      border-radius: 4px;
      letter-spacing: 0.02em;
    }
    .currency-badge {
      font-size: 0.7rem;
      font-weight: 600;
      padding: 0.15rem 0.45rem;
      background: var(--bg-hover);
      color: var(--text-secondary);
      border-radius: 4px;
    }
    .account-number {
      font-family: var(--font-mono);
      font-size: 0.85rem;
      color: var(--text-secondary);
      letter-spacing: 0.03em;
    }
    .card-number {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      margin-top: 0.5rem;
      font-size: 0.8rem;
      color: var(--text-muted);
    }
    .card-actions {
      position: absolute;
      right: 1.2rem;
      top: 50%;
      transform: translateY(-50%);
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .btn-delete {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 30px;
      height: 30px;
      background: none;
      border: 1px solid transparent;
      border-radius: var(--radius-sm);
      color: var(--text-muted);
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.15s, color 0.15s, background 0.15s, border-color 0.15s;
    }
    .account-card:hover .btn-delete {
      opacity: 1;
    }
    .btn-delete:hover {
      color: var(--expense);
      background: var(--expense-bg);
      border-color: rgba(239, 68, 68, 0.2);
    }
    .card-arrow {
      color: var(--text-muted);
      transition: color 0.15s, transform 0.15s;
    }
    .account-card:hover .card-arrow {
      color: var(--accent);
      transform: translateX(3px);
    }
  `,
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  users = signal<User[]>([]);
  summaries = signal<Record<number, PaymentSummary>>({});

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.api.getUsers().subscribe((data) => {
      this.users.set(data);
      for (const user of data) {
        for (const acc of user.accounts) {
          this.api.getPaymentSummary(acc.id).subscribe((s) => {
            this.summaries.update((prev) => ({ ...prev, [acc.id]: s }));
          });
        }
      }
    });
  }

  getUserTotal(user: User): PaymentSummary | null {
    const sums = this.summaries();
    let total_count = 0, total_income = 0, total_expenses = 0;
    let hasAny = false;
    for (const acc of user.accounts) {
      const s = sums[acc.id];
      if (s) {
        total_count += s.total_count;
        total_income += s.total_income;
        total_expenses += s.total_expenses;
        hasAny = true;
      }
    }
    return hasAny ? { total_count, total_income, total_expenses } : null;
  }

  deleteAccount(event: Event, accountId: number) {
    event.preventDefault();
    event.stopPropagation();
    if (!confirm('Delete this account and all its payments? This cannot be undone.')) return;
    this.api.deleteAccount(accountId).subscribe(() => this.loadUsers());
  }
}
