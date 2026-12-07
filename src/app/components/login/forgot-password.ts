import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../../api/auth.service';
import { initialDarkMode, syncThemeColor } from '../../library/theme';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  template: `
    <main class="recovery-page" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [class.dark]="darkMode()">
      <section class="recovery-story" aria-labelledby="recovery-brand-title">
        <div class="recovery-story-top"><span class="brand-mark" aria-hidden="true">S</span></div>
        <div class="recovery-story-copy">
          <h1 id="recovery-brand-title">Sissy Hairstyle<br />Agenda</h1>
          <p>Reimposta la password per tornare alla gestione dell’agenda e del salone.</p>
        </div>
        <p class="recovery-story-foot">Agenda riservata · Accesso con account autorizzato</p>
      </section>
      <section class="recovery-panel" aria-labelledby="recovery-title">
        <div class="recovery-card">
          <a class="back" href="/login">← Torna all’accesso</a>
          <h2 id="recovery-title">Password dimenticata?</h2>
          <p class="intro">Inserisci l’email associata al tuo account. Ti invieremo un link per reimpostare la password.</p>
          <form animate.enter="ui-fade-in" animate.leave="ui-fade-out" (submit)="submit($event)">
            <label for="recovery-email">Email</label>
            <input id="recovery-email" name="email" type="email" autocomplete="email" required [value]="email()" (input)="email.set(inputValue($event))" />
            @if(error()){<p class="error" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="alert">{{ error() }}</p>}
            @if(status()){<p class="status" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="status">{{ status() }}</p>}
            <button type="submit">Invia il link</button>
          </form>
        </div>
      </section>
    </main>
  `,
  styleUrl: './forgot-password.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPassword {
  protected readonly email = signal('');
  protected readonly error = signal('');
  protected readonly status = signal('');
  protected readonly darkMode = signal(initialDarkMode());
  private readonly auth = inject(AuthService);

  constructor() { syncThemeColor(this.darkMode()); }

  protected inputValue(event: Event): string { return (event.target as HTMLInputElement).value; }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set('');
    this.status.set('');
    const ok = await this.auth.requestPasswordReset(this.email(), `${window.location.origin}/login?recovery=1`);
    if (ok) {
      this.status.set('Se l’email corrisponde a un account, riceverai un link per reimpostare la password. Controlla anche la cartella Spam.');
    } else {
      this.error.set(this.auth.isConfigured() ? 'Non è stato possibile inviare la richiesta. Riprova più tardi.' : 'Collegamento a Supabase non configurato.');
    }
  }
}
