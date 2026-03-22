import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { ApiService, UploadResult } from '../api.service';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="upload-page">
      <div class="upload-card">
        <h2>Upload Statement</h2>
        <p class="subtitle">Import your mBank CSV export to track expenses</p>

        <div
          class="drop-zone"
          [class.drag-over]="dragOver()"
          [class.has-file]="!!selectedFile()"
          (dragover)="onDragOver($event)"
          (dragleave)="dragOver.set(false)"
          (drop)="onDrop($event)"
          (click)="fileInput.click()"
        >
          <input #fileInput type="file" accept=".csv" hidden (change)="onFileSelected($event)" />

          @if (!selectedFile()) {
            <div class="drop-icon">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
            </div>
            <p class="drop-text">Drop your CSV file here</p>
            <p class="drop-hint">or click to browse</p>
          } @else {
            <div class="file-selected">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
              </svg>
              <span>{{ selectedFile() }}</span>
            </div>
          }
        </div>

        @if (selectedFile() && !uploading() && !result()) {
          <button class="btn-upload" (click)="upload()">
            Upload & Import
          </button>
        }

        @if (uploading()) {
          <div class="status-bar uploading">
            <div class="spinner"></div>
            Processing transactions...
          </div>
        }

        @if (result(); as r) {
          <div class="result-card">
            <div class="result-header">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--income)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
              Import Complete
            </div>
            <div class="result-grid">
              <div class="result-row">
                <span class="result-label">Account</span>
                <span class="result-value mono">{{ r.account_number }}</span>
              </div>
              <div class="result-row">
                <span class="result-label">In file</span>
                <span class="result-value">{{ r.total_in_file | number }}</span>
              </div>
              <div class="result-row">
                <span class="result-label">New</span>
                <span class="result-value inserted">{{ r.inserted | number }}</span>
              </div>
              <div class="result-row">
                <span class="result-label">Duplicates skipped</span>
                <span class="result-value skipped">{{ r.skipped_duplicates | number }}</span>
              </div>
            </div>
            <button class="btn-primary" (click)="goToPayments()">View Payments</button>
          </div>
        }

        @if (error()) {
          <div class="status-bar error">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            {{ error() }}
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .upload-page {
      display: flex;
      justify-content: center;
      padding-top: 2rem;
      animation: fadeIn 0.3s ease;
    }
    .upload-card {
      width: 100%;
      max-width: 520px;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 2rem;
      animation: fadeSlideUp 0.4s ease both;
    }
    .upload-card h2 {
      font-size: 1.2rem;
      font-weight: 600;
      margin-bottom: 0.25rem;
    }
    .subtitle {
      color: var(--text-muted);
      font-size: 0.875rem;
      margin-bottom: 1.5rem;
    }

    /* Drop Zone */
    .drop-zone {
      border: 2px dashed var(--border);
      border-radius: var(--radius-md);
      padding: 2.5rem 1.5rem;
      text-align: center;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
    }
    .drop-zone:hover {
      border-color: var(--border-hover);
      background: var(--bg-hover);
    }
    .drop-zone.drag-over {
      border-color: var(--accent);
      background: rgba(59, 130, 246, 0.05);
      box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
    }
    .drop-zone.has-file {
      border-style: solid;
      border-color: var(--accent);
      background: rgba(59, 130, 246, 0.05);
    }
    .drop-icon {
      color: var(--text-muted);
      margin-bottom: 0.75rem;
    }
    .drop-text {
      font-weight: 500;
      font-size: 0.95rem;
      margin-bottom: 0.3rem;
    }
    .drop-hint {
      font-size: 0.8rem;
      color: var(--text-muted);
    }
    .file-selected {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      color: var(--accent);
      font-weight: 500;
      font-size: 0.9rem;
    }

    /* Upload Button */
    .btn-upload {
      display: block;
      width: 100%;
      margin-top: 1rem;
      padding: 0.7rem;
      background: var(--accent);
      color: white;
      border: none;
      border-radius: var(--radius-sm);
      font-family: var(--font-ui);
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }
    .btn-upload:hover { background: var(--accent-hover); }

    /* Status */
    .status-bar {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      margin-top: 1rem;
      padding: 0.75rem 1rem;
      border-radius: var(--radius-sm);
      font-size: 0.875rem;
    }
    .status-bar.uploading {
      background: rgba(59, 130, 246, 0.08);
      color: var(--accent);
    }
    .status-bar.error {
      background: var(--expense-bg);
      color: var(--expense);
    }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(59, 130, 246, 0.2);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Result */
    .result-card {
      margin-top: 1.25rem;
      padding: 1.25rem;
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      animation: fadeSlideUp 0.3s ease both;
    }
    .result-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-weight: 600;
      font-size: 0.95rem;
      color: var(--income);
      margin-bottom: 1rem;
    }
    .result-grid {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .result-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.35rem 0;
    }
    .result-label {
      font-size: 0.825rem;
      color: var(--text-muted);
    }
    .result-value {
      font-size: 0.875rem;
      font-weight: 600;
    }
    .result-value.mono {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      font-weight: 400;
      color: var(--text-secondary);
    }
    .result-value.inserted { color: var(--income); }
    .result-value.skipped { color: var(--warning); }

    .btn-primary {
      display: block;
      width: 100%;
      padding: 0.6rem;
      background: var(--accent);
      color: white;
      border: none;
      border-radius: var(--radius-sm);
      font-family: var(--font-ui);
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
      text-align: center;
    }
    .btn-primary:hover { background: var(--accent-hover); }
  `,
})
export class UploadComponent {
  private api = inject(ApiService);
  private router = inject(Router);

  dragOver = signal(false);
  uploading = signal(false);
  result = signal<UploadResult | null>(null);
  error = signal<string | null>(null);
  selectedFile = signal<string | null>(null);

  private file: File | null = null;

  onDragOver(e: DragEvent) {
    e.preventDefault();
    this.dragOver.set(true);
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.dragOver.set(false);
    const file = e.dataTransfer?.files[0];
    if (file) {
      this.file = file;
      this.selectedFile.set(file.name);
    }
  }

  onFileSelected(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.file = file;
      this.selectedFile.set(file.name);
    }
  }

  upload() {
    if (!this.file) return;
    this.uploading.set(true);
    this.result.set(null);
    this.error.set(null);

    this.api.uploadCsv(this.file).subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.result.set(res);
      },
      error: (err) => {
        this.uploading.set(false);
        this.error.set(err.error?.detail || 'Upload failed');
      },
    });
  }

  goToPayments() {
    this.api.getUsers().subscribe((users) => {
      if (users.length && users[0].accounts.length) {
        this.router.navigate(['/payments', users[0].accounts[0].id]);
      }
    });
  }
}
