import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { TService } from '../../../../services/p/t.service';
import { UserService } from '../../../../services/user.service';

@Component({
  selector: 'app-dtl',
  templateUrl: './dtl.page.html',
  styleUrls: ['./dtl.page.scss'],
  standalone: false
})
export class DtlPage {
  item: any = null;
  busy = false;
  error = '';
  users: any[] = [];

  constructor(
    private router: Router,
    private tService: TService,
    private userService: UserService
  ) {}

  ionViewWillEnter(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.busy = true;
    this.error = '';
    try {
      await this.loadUsers();
      const state: any = history.state || {};
      const stateItem = state.item;
      const id = Number(stateItem?.i ?? state.id ?? sessionStorage.getItem('hst:dtl:id'));

      if (stateItem?.i) {
        this.item = stateItem;
        sessionStorage.setItem('hst:dtl:id', String(stateItem.i));
      }

      // Permite recargar /p/hst/dtl sin perder el detalle.
      if (!this.item && Number.isInteger(id) && id > 0) {
        const rows: any = await this.tService.getAll().toPromise();
        this.item = (Array.isArray(rows) ? rows : []).find((p: any) => Number(p?.i) === id) || null;
      }

      if (!this.item) throw new Error('No se encontró la tarea seleccionada.');
    } catch (e) {
      this.error = this.message(e);
    } finally {
      this.busy = false;
    }
  }

  private async loadUsers(): Promise<void> {
    try {
      const rows: any = await this.userService.getAll().toPromise();
      this.users = Array.isArray(rows) ? rows : [];
    } catch {
      this.users = [];
    }
  }

  get attempts(): any[] {
    return Array.isArray(this.item?.data?.end) ? this.item.data.end : [];
  }

  get approvals(): any[] {
    const apv = this.item?.data?.apv;
    if (Array.isArray(apv)) return apv;
    return apv && typeof apv === 'object' ? [apv] : [];
  }

  userLabel(value: any): string {
    const id = Number(value?.usr ?? value?.user ?? value?.id_usr ?? value);
    if (!Number.isInteger(id) || id <= 0) return 'Usuario no registrado';
    const user = this.users.find((u: any) => Number(u?.i ?? u?.id) === id);
    return user?.data?.name || `Usuario #${id}`;
  }

  statusLabel(status: any): string {
    const value = String(status || '').toLowerCase();
    if (value === 'apv') return 'Aprobado';
    if (value === 'pr') return 'En revisión';
    if (value === 'c') return 'Cerrado';
    if (value === 'rj' || value === 'rej') return 'Rechazado';
    return status ? String(status) : 'Sin estado';
  }

  photoUrls(entry: any): string[] {
    const urls = new Set<string>();
    const add = (v: any) => {
      if (typeof v !== 'string' || !/^https?:\/\//i.test(v)) return;
      if (/\.(jpe?g|png|webp|gif|bmp|heic)(\?|#|$)/i.test(v)) urls.add(v);
    };
    (Array.isArray(entry?.imgs) ? entry.imgs : []).forEach(add);
    (Array.isArray(entry?.photos) ? entry.photos : []).forEach((p: any) => add(p?.img ?? p?.url ?? p));
    add(entry?.img);
    return Array.from(urls);
  }

  attachmentUrls(entry: any): string[] {
    const photos = new Set(this.photoUrls(entry));
    const urls = new Set<string>();
    const visit = (v: any, depth = 0) => {
      if (depth > 4 || v == null) return;
      if (typeof v === 'string') {
        if (/^https?:\/\//i.test(v) && !photos.has(v)) urls.add(v);
        return;
      }
      if (Array.isArray(v)) { v.forEach(x => visit(x, depth + 1)); return; }
      if (typeof v === 'object') Object.values(v).forEach(x => visit(x, depth + 1));
    };
    visit(entry);
    return Array.from(urls);
  }

  fileName(url: string): string {
    try {
      const name = decodeURIComponent(url.split('?')[0].split('/').pop() || 'Archivo adjunto');
      return name || 'Archivo adjunto';
    } catch { return 'Archivo adjunto'; }
  }

  dateLabel(value: any): string {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? 'Sin fecha' : d.toLocaleString();
  }

  back(): void {
    this.router.navigate(['/app/tabs/p/hst/apv'], {
      state: { id_cco: this.item?.data?.id_cco }
    });
  }

  private message(e: any): string {
    return e?.error?.message || e?.message || 'Ocurrió un error.';
  }
}
