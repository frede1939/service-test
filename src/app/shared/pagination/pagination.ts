import { Component, computed, input, output } from '@angular/core';

/** Ein Eintrag in der Seitenleiste: eine Seitenzahl (0-basiert) oder eine Lücke „…“. */
export type PageItem = number | 'gap';

/**
 * Dumme Komponente: zeigt Seitenzahlen an und meldet per pageChange, welche Seite gewählt wurde.
 * Seiten sind intern 0-basiert (wie die API), angezeigt wird ab 1.
 */
@Component({
  selector: 'app-pagination',
  styleUrl: './pagination.css',
  templateUrl: './pagination.html',
})
export class Pagination {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly pageChange = output<number>();

  /** Wie viele Seiten links und rechts der aktuellen Seite angezeigt werden. */
  private readonly neighbours = 2;

  protected readonly items = computed<PageItem[]>(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 0) {
      return [];
    }

    const visible = new Set<number>([0, total - 1]);
    for (let p = current - this.neighbours; p <= current + this.neighbours; p++) {
      if (p >= 0 && p < total) {
        visible.add(p);
      }
    }

    const sorted = [...visible].sort((a, b) => a - b);
    const items: PageItem[] = [];
    sorted.forEach((p, i) => {
      const previous = sorted[i - 1];
      if (i > 0 && p - previous === 2) {
        items.push(p - 1); // nur eine Seite dazwischen: lieber die Zahl als „…“
      } else if (i > 0 && p - previous > 2) {
        items.push('gap');
      }
      items.push(p);
    });
    return items;
  });

  protected select(p: number): void {
    if (p !== this.page() && p >= 0 && p < this.totalPages()) {
      this.pageChange.emit(p);
    }
  }
}
