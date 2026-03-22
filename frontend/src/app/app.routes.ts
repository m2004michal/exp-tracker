import { Routes } from '@angular/router';
import { DashboardComponent } from './dashboard/dashboard';
import { UploadComponent } from './upload/upload';
import { PaymentsComponent } from './payments/payments';

export const routes: Routes = [
  { path: '', component: DashboardComponent },
  { path: 'upload', component: UploadComponent },
  { path: 'payments/:accountId', component: PaymentsComponent },
];
