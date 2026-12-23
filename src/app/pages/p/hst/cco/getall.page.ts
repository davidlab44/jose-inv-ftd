import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { CcoService } from '../../../../services/cc/cco.service';
@Component({ selector: 'app-getall', templateUrl: './getall.page.html', styleUrls: ['./getall.page.scss'],
    standalone: false })
export class GetallPage {
  ccoList: any[] = [];
  hash = '';
  showSearchbar = false;

  onSearch(value: string | null | undefined) {
    this.hash = value || '';
  }
  busy = false;
  error = '';
  parent: any;
  pending: any = null;
  constructor(private service: CcoService, private router: Router, private alert: AlertController) {
    this.parent = this.router.getCurrentNavigation()?.extras?.state?.item || history.state?.item;
  }
  ionViewWillEnter() {
    this.parent = history.state?.item || this.parent;
    this.getAll();
  }
  get filteredList(): any[] {
    const q = this.hash.trim().toLowerCase();
    return this.ccoList.filter(p => String(p.i ?? '').includes(q) || String(p.data?.name ?? ''
        ).toLowerCase().includes(q));
  }
  trackById(index: number, p: any) { return p.id; }
  async getAll() {
    if (this.busy) return;
    if (!this.parent || this.parent.i == null) { this.error = 'No se recibió un CC válido.'; this.ccoList = [];
        return; }
    this.busy = true; this.error = '';
    try {
      const rows = await this.service.getAll().toPromise();
      this.ccoList = (rows || []).filter(p => Number(p.data?.id_cc) === Number(this.parent.i)).sort((a,b) =>
          Number(a.i) - Number(b.i));
    } catch (e) { this.fail(e); } finally { this.busy = false; }
  }
  fail(e: any) { this.error = e?.error?.message || e?.message || 'No se pudo completar la operación.'; }
  async edit(p?: any) {
    if (this.busy || this.pending) return;
    if (!this.parent || this.parent.i == null) return;
    const modal = await this.alert.create({
      header: p ? 'Editar nombre' : 'Nuevo CCO',
      inputs: [{ name: 'name', type: 'text', value: p?.data?.name || '', placeholder: 'Nombre' }],
      buttons: [{ text: 'Cancelar', role: 'cancel' }, { text: 'Guardar', handler: v => {
        const name = String(v.name || '').trim();
        if (!name) return false;
        void this.save(name, p); return true;
      } }]
    }); await modal.present();
  }
  async save(name: string, p?: any) {
    if (this.busy || this.pending) return;
    this.busy = true; this.error = '';
    try {
      if (p) await this.service.patch(p.id, { ...p.data, name }).toPromise();
      else {
        await this.service.post({ name, id_cc: this.parent.i }).toPromise();
      }
    } catch (e) { this.fail(e); } finally { this.busy = false; }
    const error = this.error; await this.getAll(); if (error) this.error = error;
  }
  async remove(p: any) {
    if (this.busy || this.pending) return;
    const modal = await this.alert.create({ header: 'Eliminar CCO', message:
        '¿Eliminar el registro seleccionado? Esta acción no se puede deshacer.', buttons: [{ text: 'Cancelar',
        role: 'cancel' }, { text: 'Eliminar', role: 'destructive', handler: () => { void this.deleteItem(p); } }]
        });
    await modal.present();
  }
  async deleteItem(p: any) {
    if (this.busy || this.pending) return;
    this.busy = true; this.error = '';
    try {
      await this.service.delete(p.id).toPromise();
    } catch (e) { this.fail(e); } finally { this.busy = false; }
    const error = this.error; await this.getAll(); if (error) this.error = error;
  }
  goToStg(p: any) {
    if (!this.busy && !this.pending) this.router.navigate(['/app/tabs/p-hst-apv'], { state: { item: p } });
  }
}
