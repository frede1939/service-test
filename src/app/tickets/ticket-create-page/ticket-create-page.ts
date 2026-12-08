import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiFehler, CreateTicketDto, TicketPriority, TicketService, TicketStatus } from '../../services/ticket-service';

/** Formular für ein neues Ticket. Speichert per POST direkt auf der API. */
@Component({
  selector: 'app-ticket-create-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './ticket-create-page.html',
  styleUrl: './ticket-create-page.css',
})
export class TicketCreatePage {
  private readonly service = inject(TicketService);
  private readonly router = inject(Router);

  protected readonly prioritaeten: { wert: TicketPriority; label: string }[] = [
    { wert: 1, label: 'High' },
    { wert: 2, label: 'Middle' },
    { wert: 3, label: 'Low' },
  ];
  protected readonly status: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];

  // Gleiche Regeln wie die API (Titel 3–120 Zeichen, Beschreibung höchstens 2000)
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    description: ['', Validators.maxLength(2000)],
    priority: [2 as TicketPriority],
    status: ['OPEN' as TicketStatus],
    assignee: [''],
    labels: [''],
  });

  protected readonly speichert = signal(false);
  protected readonly fehler = signal<string | null>(null);

  protected speichern(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.speichert.set(true);
    this.fehler.set(null);

    this.service.create(this.alsDto()).subscribe({
      next: (ticket) => this.router.navigate(['/tickets', ticket.id]),
      error: (e: unknown) => {
        this.speichert.set(false);
        this.serverFehlerAnzeigen(e);
      },
    });
  }

  /** Fehlertext für ein Feld: zuerst die Meldung des Servers, sonst die eigene Prüfung. */
  protected fehlerText(feld: keyof typeof this.form.controls): string | null {
    const control = this.form.controls[feld];
    if (!control.touched || !control.errors) {
      return null;
    }
    const e = control.errors;
    if (e['server']) return e['server'];
    if (e['required']) return 'Bitte einen Titel eingeben.';
    if (e['minlength']) return `Mindestens ${e['minlength'].requiredLength} Zeichen.`;
    if (e['maxlength']) return `Höchstens ${e['maxlength'].requiredLength} Zeichen.`;
    return 'Ungültige Eingabe.';
  }

  private alsDto(): CreateTicketDto {
    const v = this.form.getRawValue();
    return {
      title: v.title.trim(),
      description: v.description.trim() || null,
      priority: Number(v.priority) as TicketPriority,
      status: v.status,
      assignee: v.assignee.trim() || null,
      labels: v.labels
        .split(',')
        .map((l) => l.trim())
        .filter((l) => l.length > 0),
    };
  }

  /** 422 mit Feldfehlern an die Felder hängen, alles andere als allgemeine Meldung zeigen. */
  private serverFehlerAnzeigen(e: unknown): void {
    const body = e instanceof HttpErrorResponse ? (e.error as ApiFehler | null) : null;
    let unzugeordnet = false;

    for (const f of body?.errors ?? []) {
      const control = this.form.get(f.field);
      if (control) {
        control.setErrors({ server: f.message });
        control.markAsTouched();
      } else {
        unzugeordnet = true;
      }
    }

    if (!body?.errors?.length || unzugeordnet) {
      this.fehler.set(body?.message ?? 'Das Ticket konnte nicht gespeichert werden. Bitte später erneut versuchen.');
    }
  }
}
