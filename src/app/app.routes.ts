import { Routes } from '@angular/router';
import { TicketsPage } from './tickets/tickets-page/tickets-page';

export const routes: Routes = [
  { path: '', component: TicketsPage },
  { path: '**', redirectTo: '' },
];
