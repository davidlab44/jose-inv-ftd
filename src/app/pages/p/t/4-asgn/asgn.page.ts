import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { UserService } from '../../../../services/user.service';
import { CcService } from '../../../../services/cc/cc.service';
import { CcoService } from '../../../../services/cc/cco.service';
import { StgService } from '../../../../services/p/stg.service';
import { TService } from '../../../../services/p/t.service';
import { PhotoService } from '../../../../services/asset/photo.service';
import { filter, take, timeout } from 'rxjs/operators';

@Component({
  selector: 'app-asgn',
  templateUrl: './asgn.page.html',
  styleUrls: ['./asgn.page.scss'],
  standalone: false
})
export class AsgnPage {
  item: any;
  tList: any[] = [];
  hash = '';
  showSearchbar = false;
  page = 0;
  more = false;
  busy = false;
  uploading = false;
  error = '';
  formError = '';
  draft: any = null;
  editing: any = null;
  location: any = null;
  selectingTank = false;
  private readonly tankKey = 'p-t-g:tank-draft';

  get locationLabel(): string {
    if (!this.location) return 'Sin ubicación seleccionada';
    if (typeof this.location === 'string') return this.location;
    return (this.location.zones || []).map((z: any) => z.id).join(', ');
  }

  async selectTank() {
    if (!this.draft || this.busy || this.uploading || this.selectingTank) return;
    this.selectingTank = true;
    try {
      sessionStorage.setItem(this.tankKey, JSON.stringify({
        item: this.item, draft: this.draft, editing: this.editing,
        location: this.location, returnUrl: this.router.url
      }));
      const ok = await this.router.navigate(['/app/tabs/p-tank-post']);
      if (!ok) throw new Error('No se pudo abrir el selector.');
    } catch (e) {
      sessionStorage.removeItem(this.tankKey);
      this.selectingTank = false;
      this.formError = this.message(e);
    }
  }

  private restoreTankDraft() {
    const raw = sessionStorage.getItem(this.tankKey);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      if (saved.returnUrl !== this.router.url) return;
      this.item = saved.item;
      this.draft = saved.draft;
      this.editing = saved.editing;
      this.location = saved.location;
      this.selectingTank = false;
      sessionStorage.removeItem(this.tankKey);
    } catch (e) {
      sessionStorage.removeItem(this.tankKey);
      this.selectingTank = false;
      this.formError = this.message(e);
    }
  }
  users: any[] = [];
  usersLoading = false;
  usersError = '';
  userHash = '';

  userId(user: any): number {
    return Number(user?.i ?? user?.id);
  }

  get filteredUsers(): any[] {
    const hash = this.userHash.trim().toLowerCase();
    return this.users.filter(u => String(u?.data?.name || '').toLowerCase().includes(hash)
      || String(this.userId(u)).includes(hash));
  }

  async loadUsers() {
    if (this.usersLoading) return;
    this.usersLoading = true;
    this.usersError = '';
    try {
      const rows = await this.userService.getAll().toPromise();
      this.users = (Array.isArray(rows) ? rows : []).filter(u => {
        const id = this.userId(u);
        return Number.isInteger(id) && id > 0;
      });
    } catch (e) {
      this.usersError = this.message(e);
    } finally {
      this.usersLoading = false;
    }
  }

  assigned(id: number): boolean {
    return this.assignmentIds(this.draft).includes(id);
  }

  toggleUser(id: number, checked: boolean) {
    if (!this.draft || this.busy || this.uploading) return;
    const ids = new Set<number>(this.assignmentIds(this.draft));
    if (checked) ids.add(id);
    else ids.delete(id);
    this.draft.asgn = this.assignmentIds(data);
    this.draft.blame = Array.isArray(data.blame) ? data.blame : [];
    this.draft.exc = Array.isArray(data.exc) ? data.exc : [];
    this.draft.name = data.name || '';
    if (!Array.isArray(this.draft.ini)) this.draft.ini = [];
    // A clone retains initial evidence and parameters, but starts a new execution.
    if (clone) {
      this.draft.asgn = [];
      this.draft.blame = [];
      this.draft.exc = [];
      this.draft.end = [];
      this.draft.apv = [];
    }
    this.location = this.draft.ini.find((x: any) => x?.location)?.location || null;
    this.formError = '';
  }

  close() {
    if (this.uploading || this.busy) return;
    this.draft = null;
    this.editing = null;
  }

  async addPhoto(source: 'camera' | 'gallery') {
    if (!this.draft || this.uploading || this.busy) return;
    this.uploading = true;
    this.formError = '';
    try {
      const base64 = source === 'camera'
        ? await this.photoService.takePicture() : await this.photoService.pickImage();
      if (!base64) return;
      const { url$ } = this.photoService.uploadBase64Image(base64, 'mntdev', 's3mnt');
      const url = await url$.pipe(
        filter((v: any) => typeof v === 'string' && v.trim().length > 2),
        take(1),
        timeout(120000)
      ).toPromise();
      if (!url) throw new Error('La subida terminó sin URL.');
      this.draft.ini.push({ img: url, date: new Date().toISOString(), status: 'c', note: '' });
    } catch (e) {
      this.formError = this.message(e);
    } finally {
      this.uploading = false;
    }
  }

  assignmentIds(data: any): number[] {
    return Array.from(new Set<number>((Array.isArray(data?.asgn) ? data.asgn : [])
      .map((a: any) => Number(typeof a === 'object' ? a?.usr : a))
      .filter((id: number) => Number.isInteger(id) && id > 0)));
  }

  private executionData(data: any, previous: any, ids: number[], now: string, fallback: any): any {
    const oldIds = this.assignmentIds(previous);
    const exc = Array.isArray(previous?.exc) ? [...previous.exc] : [];
    const start = (id: number): string => {
      const entry = (Array.isArray(previous?.asgn) ? previous.asgn : [])
        .find((a: any) => a && typeof a === 'object' && Number(a.usr) === id);
      // Read legacy timestamps only for migration; never persist the old key.
      const candidates = [entry?.time, previous?.asgn_since?.[id], fallback?.updated_at, fallback?.created_at];
      for (const value of candidates) {
        const ms = Date.parse(value || '');
        if (Number.isFinite(ms) && ms <= Date.parse(now)) return new Date(ms).toISOString();
      }
      return now;
    };
    for (const id of oldIds) {
      if (ids.includes(id)) continue;
      const minutes = Math.floor((Date.parse(now) - Date.parse(start(id))) / 60000);
      exc.push({ usr: id, hours: Math.floor(minutes / 60), min: minutes % 60 });
    }
    const asgn = ids.map(usr => ({ usr, time: oldIds.includes(usr) ? start(usr) : now }));
    const result = { ...data, asgn, exc };
    delete result.asgn_since;
    return result;
  }

  private withBlame(data: any, previous: any, time: string, usr: number): any {
    return { ...data, blame: [...(Array.isArray(previous?.blame) ? previous.blame : []), { time, usr }] };
  }

  async save() {
    if (!this.draft || this.busy || this.uploading) return;
    const name = String(this.draft.name || '').trim();
    if (!name) { this.formError = 'El nombre es obligatorio.'; return; }
    const data = JSON.parse(JSON.stringify(this.draft));
    data.name = name;
    const loc = this.location;
    data.ini = data.ini.map((x: any) => {
      if (!x || typeof x !== 'object' || !('location' in x)) return x;
      const copy = { ...x };
      delete copy.location;
      return copy;
    }).filter((x: any) => !x || typeof x !== 'object' || Object.keys(x).length > 0);
    if (loc) data.ini.push({ location: loc });
    this.busy = true;
    this.formError = '';
    try {
      const usr = this.actorId();
      // Read the complete backend list, not just the current page or search results.
      const rows = await this.tService.getAll().toPromise();
      if (!Array.isArray(rows)) throw new Error('No se pudo verificar la asignación de usuarios.');
      const current = this.editing ? rows.find((p: any) => Number(p.i) === Number(this.editing.i)) : null;
      if (this.editing && !current) throw new Error('La tarea ya no existe.');
      const ids = this.assignmentIds(data);
      const now = new Date().toISOString();
      let transferred = 0;
      try {
        for (const row of rows) {
          if (current && Number(row.i) === Number(current.i)) continue;
          const oldIds = this.assignmentIds(row.data);
          const remaining = oldIds.filter(id => !ids.includes(id));
          if (remaining.length === oldIds.length) continue;
          const updated = this.executionData(row.data, row.data, remaining, now, row);
          await this.tService.patch(row.i, this.withBlame(updated, row.data, now, usr)).toPromise();
          transferred++;
        }
        const updated = this.executionData(data, current?.data, ids, now, current);
        const payload = this.withBlame(updated, current?.data, now, usr);
        if (current) await this.tService.patch(current.i, payload).toPromise();
        else await this.tService.post(payload).toPromise();
      } catch (e) {
        if (transferred) {
          throw new Error(`${this.message(e)} Se actualizaron ${transferred} tareas de origen. ` +
            'Reintente guardar para completar la asignación.');
        }
        throw e;
      }
      this.draft = null;
      this.editing = null;
      this.page = 0;
    } catch (e) {
      this.formError = this.message(e);
    } finally {
      this.busy = false;
    }
    if (!this.draft) await this.load();
  }

  async remove(p: any) {
    if (this.busy) return;
    const dialog = await this.alert.create({
      header: 'Eliminar tarea',
      message: '¿Eliminar la tarea seleccionada?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'destructive', handler: () => { void this.deleteItem(p); } }
      ]
    });
    await dialog.present();
  }

  async deleteItem(p: any) {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.tService.delete(p.i).toPromise();
      if (this.tList.length === 1 && this.page > 0) this.page--;
    } catch (e) {
      this.error = this.message(e);
      return;
    } finally {
      this.busy = false;
    }
    await this.load();
  }

}
