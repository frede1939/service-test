import { Component, computed, inject, resource } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { ListOptions, STATUS_REIHENFOLGE, TicketService, TicketStatus } from '../services/ticket-service';
import { PriorityBadge, StatusBadge } from '../tickets/ticket-badges/ticket-badges';
import { ladeStatusZahlen, zaehleNachPrioritaet } from './dashboard-daten';

const zahlFormat = new Intl.NumberFormat('de-CH');

interface Segment {
  status: TicketStatus;
  anzahl: number;
  anteil: number;
}

interface PrioZeile {
  label: string;
  open: number;
  inProgress: number;
  summe: number;
}

/** Übersicht über den Ticketbestand. Alle Zahlen kommen live von der API. */
@Component({
  selector: 'app-dashboard-page',
  imports: [DatePipe, RouterLink, StatusBadge, PriorityBadge],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.css',
})
export class DashboardPage {
  private readonly service = inject(TicketService);
  private readonly laden = (opts: ListOptions) => this.service.list(opts);

  protected readonly statusFolge = STATUS_REIHENFOLGE;

  /** Beschriftung der Status-Kacheln; ein Klick öffnet die Liste mit diesem Status. */
  protected readonly statusKachel: Record<TicketStatus, { label: string; title: string }> = {
    OPEN: { label: 'Offen', title: 'Offene Tickets anzeigen' },
    IN_PROGRESS: { label: 'In Arbeit', title: 'Tickets in Arbeit anzeigen' },
    DONE: { label: 'Erledigt', title: 'Erledigte Tickets anzeigen' },
  };

  /** Anzahl pro Status (4 kleine Anfragen). */
  protected readonly zahlen = rxResource({ stream: () => ladeStatusZahlen(this.laden) });

  /** value() wirft im Fehlerzustand; diese Variante liefert dann einfach undefined. */
  protected readonly z = computed(() => (this.zahlen.hasValue() ? this.zahlen.value() : undefined));

  /** Prioritäten der unerledigten Tickets; startet, sobald die Status-Zahlen da sind. */
  protected readonly prioritaeten = resource({
    params: () => this.z(),
    loader: async ({ params: z }) => {
      const [open, inProgress] = await Promise.all([
        zaehleNachPrioritaet(this.laden, 'OPEN', z.OPEN),
        zaehleNachPrioritaet(this.laden, 'IN_PROGRESS', z.IN_PROGRESS),
      ]);
      return { open, inProgress };
    },
  });

  protected readonly aeltesteOffene = rxResource({
    stream: () => this.service.list({ status: 'OPEN', sort: 'createdAt', size: 5 }),
  });

  protected readonly neueste = rxResource({
    stream: () => this.service.list({ sort: 'createdAt,desc', size: 5 }),
  });

  protected readonly aeltesteListe = computed(() => (this.aeltesteOffene.hasValue() ? this.aeltesteOffene.value().content : []));
  protected readonly neuesteListe = computed(() => (this.neueste.hasValue() ? this.neueste.value().content : []));

  protected readonly segmente = computed<Segment[]>(() => {
    const z = this.z();
    if (!z || z.gesamt === 0) {
      return [];
    }
    return this.statusFolge.map((status) => ({ status, anzahl: z[status], anteil: z[status] / z.gesamt }));
  });

  protected readonly erledigtQuote = computed(() => {
    const z = this.z();
    return z && z.gesamt > 0 ? z.DONE / z.gesamt : 0;
  });

  protected readonly erledigtProzent = computed(() => Math.round(this.erledigtQuote() * 100));

  protected readonly segmentBeschreibung = computed(
    () =>
      'Statusverteilung: ' +
      this.segmente()
        .map((s) => `${s.status} ${this.zahl(s.anzahl)} (${this.prozent(s.anteil)})`)
        .join(', '),
  );

  private readonly prio = computed(() => (this.prioritaeten.hasValue() ? this.prioritaeten.value() : undefined));

  protected readonly dringendOffen = computed(() => this.prio()?.open[1]);

  protected readonly prioZeilen = computed<PrioZeile[]>(() => {
    const p = this.prio();
    if (!p) {
      return [];
    }
    return ([1, 2, 3] as const).map((prio) => ({
      label: { 1: 'High', 2: 'Middle', 3: 'Low' }[prio],
      open: p.open[prio],
      inProgress: p.inProgress[prio],
      summe: p.open[prio] + p.inProgress[prio],
    }));
  });

  /** Grösste Zeile = volle Breite; alle Balken teilen sich diese eine Skala. */
  protected readonly prioMax = computed(() => Math.max(1, ...this.prioZeilen().map((z) => z.summe)));

  protected zahl(n: number | undefined): string {
    return n === undefined ? '–' : zahlFormat.format(n);
  }

  protected prozent(anteil: number): string {
    return `${Math.round(anteil * 100)} %`;
  }

  protected aktualisieren(): void {
    this.zahlen.reload();
    this.aeltesteOffene.reload();
    this.neueste.reload();
  }
}
