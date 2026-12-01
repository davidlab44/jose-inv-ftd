import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { CcService } from '../../../../services/cc/cc.service';
import { CcoService } from '../../../../services/cc/cco.service';
@Component({ selector: 'app-getall', templateUrl: './getall.page.html', styleUrls: ['./getall.page.scss'],
    standalone: false })
export class GetallPage {
  ccList: any[] = [];
  hash = '';
  showSearchbar = false;

  onSearch(value: string | null | undefined) {
    this.hash = value || '';
  }
  busy = false;
  error = '';
  parent: any;
  pending: any = null;
  constructor(
    private service: CcService, 
    private router: Router, 
    private alert: AlertController, 
    private ccoService: CcoService
  ) {
    this.parent = this.router.getCurrentNavigation()?.extras?.state?.item || history.state?.item;
  }
  ionViewWillEnter() {

    this.getAll();
  }
  get filteredList(): any[] {
    const q = this.hash.trim().toLowerCase();
    return this.ccList.filter(p => String(p.i ?? '').includes(q) || String(p.data?.name ?? ''
        ).toLowerCase().includes(q));
  }
  trackById(index: number, p: any) { return p.id; }
  async getAll() {
    if (this.busy) return;

    this.busy = true; this.error = '';
    try {
      const rows = await this.service.getAll().toPromise();
      this.ccList = (rows || []).sort((a,b) => Number(a.i) - Number(b.i));
    } catch (e) { this.fail(e); } finally { this.busy = false; }
  }
  fail(e: any) { this.error = e?.error?.message || e?.message || 'No se pudo completar la operación.'; }
  async edit(p?: any) {
    if (this.busy || this.pending) return;

    const modal = await this.alert.create({
      header: p ? 'Editar nombre' : 'Nuevo CC',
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
        const res = await this.service.post({ name }).toPromise();
        const cc = Array.isArray(res) ? res[0] : res;
        if (!cc || cc.i == null) throw new Error(
            'CC posiblemente creado, pero POST no devolvió i. Verifique antes de repetir.');
        this.pending = { name, id_cc: cc.i };
        await this.ccoService.post(this.pending).toPromise();
        this.pending = null;
      }
    } catch (e) { this.fail(e); } finally { this.busy = false; }
    const error = this.error; await this.getAll(); if (error) this.error = error;
  }
  async retry() {
    if (!this.pending || this.busy) return;
    this.busy = true; this.error = '';
    try {
      const rows = await this.ccoService.getAll().toPromise();
      if (!(rows || []).some(p => Number(p.data?.id_cc) === Number(this.pending.id_cc) && p.data?.name ===
          this.pending.name)) await this.ccoService.post(this.pending).toPromise();
      this.pending = null;
    } catch (e) { this.fail(e); } finally { this.busy = false; }
  }
  async remove(p: any) {
    if (this.busy || this.pending) return;
    const modal = await this.alert.create({ header: 'Eliminar CC', message:
        '¿Eliminar el registro seleccionado? Esta acción no se puede deshacer.', buttons: [{ text: 'Cancelar',
        role: 'cancel' }, { text: 'Eliminar', role: 'destructive', handler: () => { void this.deleteItem(p); } }]
        });
    await modal.present();
  }
  async deleteItem(p: any) {
    if (this.busy || this.pending) return;
    this.busy = true; this.error = '';
    try {
      const children = await this.ccoService.getAll().toPromise();
      if ((children || []).some(x => Number(x.data?.id_cc) === Number(p.i))) throw new Error(
          'El CC tiene CCO asociados. Elimínelos o reasígnelos primero.');
      await this.service.delete(p.id).toPromise();
    } catch (e) { this.fail(e); } finally { this.busy = false; }
    const error = this.error; await this.getAll(); if (error) this.error = error;
  }
  goToCcoGetall(p: any) {
    if (!this.busy && !this.pending) this.router.navigate(['/app/tabs/p-cco-getall'], { state: { item: p } });
  }
}
