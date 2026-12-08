import { Routes } from '@angular/router';
import { TicketsPage } from './tickets/tickets-page/tickets-page';
import { TicketDetailPage } from './tickets/ticket-detail-page/ticket-detail-page';
import { TicketCreatePage } from './tickets/ticket-create-page/ticket-create-page';
import { DashboardPage } from './dashboard/dashboard-page';

export const routes: Routes = [
  { path: '', component: TicketsPage },
  { path: 'dashboard', component: DashboardPage },
  // muss vor tickets/:id stehen, sonst würde "neu" als id gelesen
  { path: 'tickets/neu', component: TicketCreatePage },
  { path: 'tickets/:id', component: TicketDetailPage },
  { path: '**', redirectTo: '' },
];
