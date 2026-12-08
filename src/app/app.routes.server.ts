import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    // Die Ticket-Seite lädt ihre Daten im Browser, damit der Request im Network-Tab sichtbar ist
    path: '',
    renderMode: RenderMode.Client
  },
  {
    // Live-Zahlen: nicht beim Build vorrendern
    path: 'dashboard',
    renderMode: RenderMode.Client
  },
  {
    // Detailseiten: unendlich viele ids, daher nicht vorrendern, sondern im Browser laden
    path: 'tickets/:id',
    renderMode: RenderMode.Client
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
