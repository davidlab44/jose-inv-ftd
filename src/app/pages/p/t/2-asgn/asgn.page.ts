import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { UserService } from '../../../../services/user.service';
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
    return !!this.draft?.asgn?.includes(id);
  }

  toggleUser(id: number, checked: boolean) {
    if (!this.draft || this.busy || this.uploading) return;
    const ids = new Set<number>(this.draft.asgn);
    if (checked) ids.add(id);
    else ids.delete(id);
    this.draft.asgn = Array.from(ids);
  }

  userLabel(id: number): string {
    const user = this.users.find(u => this.userId(u) === id);
    return user?.data?.name || `Usuario #${id}`;
  }

  private actorId(): number {
    const user = JSON.parse(localStorage.getItem('storedObject') || 'null');
    const id = this.userId(user);
    if (!Number.isInteger(id) || id <= 0) throw new Error('No se pudo identificar al usuario de la sesión.');
    return id;
  }

  private request = 0;
  private timer: any;

  constructor(
    private router: Router,
    private tService: TService,
    private photoService: PhotoService,
    private alert: AlertController,
    private userService: UserService
  ) {
    this.item = router.getCurrentNavigation()?.extras?.state?.item || history.state?.item;
  }

  ionViewWillEnter() {
    this.item = history.state?.item || this.item;
    this.restoreTankDraft();
    this.page = 0;
    void this.load();
    void this.loadUsers();
  }

  get valid(): boolean {
    return ['id_stg', 'id_cco', 'id_cc'].every(k => {
      const n = Number(this.item?.[k]);
      return Number.isInteger(n) && n > 0;
    });
  }

  get context() {
    return {
      id_p_stg: Number(this.item.id_stg),
      id_cco: Number(this.item.id_cco),
      id_cc: Number(this.item.id_cc)
    };
  }

  async load() {
    const seq = ++this.request;
    if (!this.valid) {
      this.error = 'No se recibió el contexto CC / CCO / STG.';
      this.tList = [];
      return;
    }
    this.busy = true;
    this.error = '';
    try {
      const rows = await this.tService.getPage(this.context, this.hash.trim(), this.page * 20).toPromise();
      if (seq !== this.request) return;
      this.more = (rows || []).length > 20;
      this.tList = (rows || []).slice(0, 20);
    } catch (e) {
      if (seq === this.request) this.error = this.message(e);
    } finally {
      if (seq === this.request) this.busy = false;
    }
  }

  onSearch(value: string | null | undefined) {
    this.hash = value || '';
    this.page = 0;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.load(), 350);
  }

  move(delta: number) {
    if (this.busy || this.page + delta < 0 || (delta > 0 && !this.more)) return;
    this.page += delta;
    void this.load();
  }

  trackById(index: number, p: any) { return p.i; }

  message(e: any): string {
    return e?.error?.message || e?.message || 'No se pudo completar la operación.';
  }

  open(p?: any, clone = false) {
    if (this.busy || !this.valid) return;
    this.editing = clone ? null : p || null;
    const data = p ? JSON.parse(JSON.stringify(p.data)) : {};
    this.draft = { asgn: [], ini: [], end: [], apv: [], ...data, ...this.context };
    this.userHash = '';
    this.draft.asgn = Array.from(new Set<number>((Array.isArray(data.asgn) ? data.asgn : [])
      .map(Number).filter((id: number) => Number.isInteger(id) && id > 0)));
    this.draft.blame = Array.isArray(data.blame) ? data.blame : [];
    this.draft.name = data.name || '';
    if (!Array.isArray(this.draft.ini)) this.draft.ini = [];
    // A clone retains initial evidence and parameters, but starts a new execution.
    if (clone) {
      this.draft.asgn = [];
      this.draft.blame = [];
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

  async save() {
    if (!this.draft || this.busy || this.uploading || !this.valid) return;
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
      data.blame = [...(Array.isArray(data.blame) ? data.blame : []), { time: new Date().toISOString(), usr }];
      if (this.editing) await this.tService.patch(this.editing.i, data).toPromise();
      else await this.tService.post(data).toPromise();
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

  goTo(level: string) {
    if (this.busy || this.draft) return;
    const cc = { i: this.item.id_cc };
    const cco = this.item.cco || { id: this.item.id_cco, data: { id_cc: this.item.id_cc } };
    if (level === 'cc') this.router.navigate(['/app/tabs/p-cc-getall']);
    if (level === 'cco') this.router.navigate(['/app/tabs/p-cco-getall'], { state: { item: cc } });
    if (level === 'stg') this.router.navigate(['/app/tabs/mnt-t-getall'], { state: { item: cco } });
  }
}
