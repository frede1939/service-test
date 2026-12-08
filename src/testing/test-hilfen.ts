import { TestBed } from '@angular/core/testing';

/**
 * Lässt Effekte, Promises und Router-Navigationen laufen, damit die Komponente
 * ihre nächsten Anfragen abschickt. Nicht fixture.whenStable(): das wartet
 * auch auf offene HTTP-Anfragen, die der Test erst noch beantworten will.
 */
export async function weiterlaufen(runden = 1): Promise<void> {
  for (let i = 0; i < runden; i++) {
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
  }
}

/** Filter und Seite laufen über die URL: erst die Navigation abwarten, dann kommt die Anfrage. */
export const navigiert = () => weiterlaufen(3);

/** Klickt in der Seitenleiste auf die Seite mit dieser Beschriftung. */
export function klickeSeite(wurzel: HTMLElement, label: string): void {
  const button = [...wurzel.querySelectorAll<HTMLButtonElement>('app-pagination .page')].find(
    (b) => b.textContent?.trim() === label,
  );
  if (!button) {
    throw new Error(`Keine Seite „${label}“ in der Seitenleiste`);
  }
  button.click();
}

/** Leere API-Seite mit der angegebenen Gesamtzahl. */
export const seite = (page: number, totalElements = 100, size = 20) => ({ content: [], page, size, totalElements });
