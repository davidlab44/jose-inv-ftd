import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { StgService } from '../../../../services/p/stg.service';

@Component({
  selector: 'app-g',
  templateUrl: './g.page.html',
  styleUrls: ['./g.page.scss'],
  standalone: false
})
export class GPage {
  stgList: any[] = [];
  parent: any;
  hash = '';
  showSearchbar = false;
  busy = false;
  error = '';

  constructor(
    private stgService: StgService,
    private router: Router,
    private alert: AlertController
  ) {
    this.parent = this.router.getCurrentNavigation()?.extras?.state?.item || history.state?.item;
  }

  ionViewWillEnter() {
    this.parent = history.state?.item || this.parent;
    void this.getAll();
  }

  get idCc(): number {
    return Number(this.parent?.data?.id_cc);
  }

  get validParent(): boolean {
    return Number.isInteger(this.idCc) && this.idCc > 0;
  }

  onSearch(value: string | null | undefined) {
    this.hash = value || '';
  }

  get filteredList(): any[] {
    const q = this.hash.trim().toLowerCase();
    return this.stgList.filter(p => String(p.i ?? '').includes(q) ||
      String(p.data?.name ?? '').toLowerCase().includes(q));
  }

  trackById(index: number, p: any) {
    return p.id;
  }

  fail(e: any) {
    this.error = e?.error?.message || e?.message || 'No se pudo completar la operación.';
  }

  async getAll() {
    if (this.busy) return;
    if (!this.validParent) {
      this.stgList = [];
      this.error = 'No se recibió un CCO válido.';
      return;
    }
    this.busy = true;
    this.error = '';
    try {
      const rows = await this.stgService.getAll().toPromise();
      this.stgList = (rows || []).filter(p => Number(p.data?.id_cc) === this.idCc)
        .sort((a, b) => Number(a.data.order) - Number(b.data.order) || a.id - b.id);
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy = false;
    }
  }

  async reorder(event: any) {
    const { from, to } = event.detail;
    event.detail.complete(false);
    if (this.busy || this.hash.trim() || from === to || !this.validParent) return;
    if (from < 0 || to < 0 || from >= this.stgList.length || to >= this.stgList.length) return;
    const previous = this.stgList;
    const next = [...previous];
    const moved = next.splice(from, 1)[0];
    next.splice(to, 0, moved);
    const changes = next.map((p, index) => ({ id: p.id, order: index + 1 }))
      .filter((p, index) => p.order !== Number(next[index].data.order));
    this.stgList = next.map((p, index) => ({ ...p, data: { ...p.data, order: index + 1 } }));
    this.busy = true;
    this.error = '';
    try {
      if (changes.length) await this.stgService.updateOrderBulk(this.idCc, changes).toPromise();
    } catch (e) {
      this.stgList = previous;
      this.fail(e);
    } finally {
      this.busy = false;
    }
    const error = this.error;
    await this.getAll();
    if (error) this.error = error;
  }

  async edit(p?: any) {
    if (this.busy || !this.validParent) return;
    const modal = await this.alert.create({
      header: p ? 'Editar etapa' : 'Nueva etapa',
      inputs: [{ name: 'name', type: 'text', value: p?.data?.name || '', placeholder: 'Nombre' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Guardar', handler: v => {
          const name = String(v.name || '').trim();
          if (!name) return false;
          void this.save(name, p);
          return true;
        } }
      ]
    });
    await modal.present();
  }

  async save(name: string, p?: any) {
    if (this.busy || !this.validParent) return;
    this.busy = true;
    this.error = '';
    try {
      if (p) {
        await this.stgService.patch(p.id, { ...p.data, name }).toPromise();
      } else {
        const order = Math.max(0, ...this.stgList.map(x => Number(x.data.order) || 0)) + 1;
        await this.stgService.post({ name, id_cc: this.idCc, order, paralel: [] }).toPromise();
      }
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy = false;
    }
    const error = this.error;
    await this.getAll();
    if (error) this.error = error;
  }

  async remove(p: any) {
    if (this.busy) return;
    const modal = await this.alert.create({
      header: 'Eliminar etapa',
      message: '¿Eliminar la etapa seleccionada?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'destructive', handler: () => { void this.deleteItem(p); } }
      ]
    });
    await modal.present();
  }

  async deleteItem(p: any) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      await this.stgService.delete(p.id).toPromise();
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy = false;
    }
    const error = this.error;
    await this.getAll();
    if (error) this.error = error;
  }

  goToCco() {
    if (this.busy || !this.validParent) return;
    this.router.navigate(['/app/tabs/p-cco-getall'], { state: { item: { i: this.idCc } } });
  }

  goToTask(p: any) {
    if (this.busy || !this.validParent) return;
    this.router.navigate(['/app/tabs/p-t-g'], {
      state: {
        item: {
          id_stg: p.i,
          id_cco: this.parent.i,
          id_cc: this.idCc,
          stg: p,
          cco: this.parent
        }
      }
    });
  }





  /*goToTask(p: any) {*/
    /*if (this.busy) return;*/
    /*this.router.navigate(['/app/tabs/p-task/g'], { state: { item: p, cco: this.parent } });*/
  /*}*/


}
