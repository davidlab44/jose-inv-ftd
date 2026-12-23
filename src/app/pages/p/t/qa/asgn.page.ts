import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { UserService } from '../../../../services/user.service';
import { CcService } from '../../../../services/cc/cc.service';
import { CcoService } from '../../../../services/cc/cco.service';
import { StgService } from '../../../../services/p/stg.service';
import { TService } from '../../../../services/p/t.service';
import { PhotoService } from '../../../../services/asset/photo.service';
import { PtService } from '../../../../services/p/p_t.service';
import { Subscription } from 'rxjs';
import { filter, take, timeout } from 'rxjs/operators';

@Component({
  selector: 'app-asgn',
  templateUrl: './asgn.page.html',
  styleUrls: ['./asgn.page.scss'],
  standalone: false
})

export class AsgnPage implements OnDestroy {

  private mqttSub: Subscription | null = null;
  mqttConnected = false;
  private mqttReady = false;
  private catalogsReady = false;
  private mqttError = '';
  private catalogsError = '';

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
  private readonly tankKey = 'asgn:tank-draft';

  // QA alerts
  qaAlertsEnabled = false;
  qaPendingCount = 0;
  private qaAlertAudio: HTMLAudioElement | null = null;
  private qaAlertTimer: any = null;
  private qaKnownPendingIds = new Set<number>();
  private readonly qaAlertIntervalMs = 12000;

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
    private userService: UserService,
    private ccService: CcService,
    private ccoService: CcoService,
    private stgService: StgService,
    private ptService: PtService
  ) {

  }

  ionViewWillEnter() {
    this.restoreTankDraft();
    this.page = 0;
    this.bindMqtt();
    void this.load();
    void this.loadUsers();
  }

  ionViewWillLeave() {
    this.releaseMqtt();
    this.stopQaAlertLoop();
  }

  ngOnDestroy() {
    this.releaseMqtt();
    this.stopQaAlertLoop();
    if (this.qaAlertAudio) {
      this.qaAlertAudio.pause();
      this.qaAlertAudio.src = '';
      this.qaAlertAudio = null;
    }
  }


  async enableQaAlerts(): Promise<void> {
    try {
      if (!this.qaAlertAudio) {
        this.qaAlertAudio = new Audio('assets/audio/qa-alert.mp3');
        this.qaAlertAudio.preload = 'auto';
      }

      // User gesture unlocks audio playback in Chrome.
      this.qaAlertAudio.currentTime = 0;
      this.qaAlertAudio.volume = 1;
      await this.qaAlertAudio.play();
      this.qaAlertAudio.pause();
      this.qaAlertAudio.currentTime = 0;

      if ('Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission();
      }

      this.qaAlertsEnabled = true;
      this.checkQaAlerts(true);
    } catch (e) {
      this.qaAlertsEnabled = false;
      console.error('No se pudieron activar las alertas QA:', e);
    }
  }

  disableQaAlerts(): void {
    this.qaAlertsEnabled = false;
    this.stopQaAlertLoop();
  }

  private checkQaAlerts(force = false): void {
    const pending = this.allTasks.filter(task => task?.data?.status === 'pr');
    this.qaPendingCount = pending.length;

    const pendingIds = new Set<number>(
      pending
        .map(task => Number(task?.i))
        .filter(id => Number.isInteger(id) && id > 0)
    );

    const newIds = [...pendingIds].filter(id => !this.qaKnownPendingIds.has(id));
    this.qaKnownPendingIds = pendingIds;

    if (!this.qaAlertsEnabled) {
      this.stopQaAlertLoop();
      return;
    }

    if (pending.length === 0) {
      this.stopQaAlertLoop();
      return;
    }

    if (force || newIds.length > 0) {
      void this.playQaAlert();
      if (newIds.length > 0) this.showQaNotification(newIds.length);
    }

    this.startQaAlertLoop();
  }

  private startQaAlertLoop(): void {
    if (this.qaAlertTimer || !this.qaAlertsEnabled || this.qaPendingCount === 0) return;

    this.qaAlertTimer = setInterval(() => {
      if (!this.qaAlertsEnabled || this.qaPendingCount === 0) {
        this.stopQaAlertLoop();
        return;
      }
      void this.playQaAlert();
    }, this.qaAlertIntervalMs);
  }

  private stopQaAlertLoop(): void {
    if (this.qaAlertTimer) {
      clearInterval(this.qaAlertTimer);
      this.qaAlertTimer = null;
    }
    if (this.qaAlertAudio) {
      this.qaAlertAudio.pause();
      this.qaAlertAudio.currentTime = 0;
    }
  }

  private async playQaAlert(): Promise<void> {
    if (!this.qaAlertsEnabled) return;
    try {
      if (!this.qaAlertAudio) {
        this.qaAlertAudio = new Audio('assets/audio/qa-alert.mp3');
        this.qaAlertAudio.preload = 'auto';
        this.qaAlertAudio.volume = 1;
      }
      this.qaAlertAudio.currentTime = 0;
      await this.qaAlertAudio.play();
    } catch (e) {
      console.warn('Chrome bloqueó o no pudo reproducir la alerta QA:', e);
    }
  }

  private showQaNotification(newCount: number): void {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      new Notification('QA - Revisión pendiente', {
        body: newCount === 1
          ? 'Hay una nueva tarea esperando revisión QA.'
          : `Hay ${newCount} nuevas tareas esperando revisión QA.`,
        tag: 'qa-review-pending'
      });
    } catch (e) {
      console.warn('No se pudo mostrar la notificación QA:', e);
    }
  }

  private bindMqtt(): void {
    if (this.mqttSub) return;
    this.mqttSub = this.ptService.snapshot$.subscribe(snapshot => {
      this.mqttConnected = snapshot.connected;
      this.mqttError = snapshot.error;
      this.mqttReady = snapshot.tasks !== null;
      if (snapshot.tasks !== null) {
        this.allTasks = snapshot.tasks.slice().sort((a: any, b: any) => Number(b.i) - Number(a.i));
        console.log('allTask mqtt response',this.allTasks);
        this.checkQaAlerts();
        this.applyPage();
      }
      this.updateLoadState();
    });
    this.ptService.connect();
  }

  private releaseMqtt(): void {
    if (this.mqttSub) { this.mqttSub.unsubscribe(); this.mqttSub = null; }
    this.ptService.disconnect();
  }

  private updateLoadState(): void {
    this.error = [this.catalogsError, this.mqttError].filter(Boolean).join(' ');
    this.busy = (!this.catalogsReady || !this.mqttReady) && !this.error;
  }

  private allTasks: any[] = [];
  private ccMap = new Map<number, any>();
  private ccoMap = new Map<number, any>();
  private stgMap = new Map<number, any>();

  private index(rows: any[]): Map<number, any> {
    return new Map((rows || []).map(r => [Number(r.i), r] as [number, any]));
  }

  contextLabel(p: any): string {
    const d = p?.data || p || {};
    const cco = this.ccoMap.get(Number(d.id_cco));
    const ccId = d.id_cc ?? cco?.data?.id_cc;
    const cc = this.ccMap.get(Number(ccId));
    const stg = this.stgMap.get(Number(d.id_p_stg));
    return [cc?.data?.name || `CC #${ccId ?? '?'}`,
      cco?.data?.name || `CCO #${d.id_cco ?? '?'}`,
      stg?.data?.name || `STG #${d.id_p_stg ?? '?'}`].join(' / ');
  }

  async load() {
    const seq = ++this.request;
    this.catalogsReady = false;
    this.catalogsError = '';
    this.updateLoadState();
    this.ptService.refresh();
    try {
      // mnt_t llega por MQTT. Estos catálogos conservan su consulta REST tradicional.
      const [cc, cco, stg] = await Promise.all([
        this.ccService.getAll().toPromise(),
        this.ccoService.getAll().toPromise(),
        this.stgService.getAll().toPromise()
      ]);
      if (seq !== this.request) return;
      this.ccMap = this.index(cc || []);
      this.ccoMap = this.index(cco || []);
      this.stgMap = this.index(stg || []);
      this.catalogsReady = true;
      this.applyPage();
    } catch (e) {
      if (seq === this.request) this.catalogsError = this.message(e);
    } finally {
      if (seq === this.request) this.updateLoadState();
    }
  }



  private applyPage() {
    const hash = this.hash.trim().toLowerCase();
    const rows = this.allTasks
      .filter(p => [
        p.i,
        p.data?.name,
        this.contextLabel(p),
        ...this.assignmentIds(p.data).map(id => this.userLabel(id))
      ]
        .join(' ')
        .toLowerCase()
        .includes(hash)
      )
      .sort((a, b) => {
        const aAssigned = this.assignmentIds(a.data).length > 0;
        const bAssigned = this.assignmentIds(b.data).length > 0;
        // Con usuario asignado primero
        if (aAssigned && !bAssigned) return -1;
        if (!aAssigned && bAssigned) return 1;
        // Mantener el orden existente dentro de cada grupo
        return 0;
      });
    this.page = Math.min(
      this.page,
      Math.max(0, Math.ceil(rows.length / 20) - 1)
    );
    this.more = rows.length > (this.page + 1) * 20;
    this.tList = rows.slice(
      this.page * 20,
      (this.page + 1) * 20
    );
  }

  createTask() {
    if (this.busy || this.draft) return;
    void this.router.navigate(['/app/tabs/p-cc-getall']);
  }

  onSearch(value: string | null | undefined) {
    this.hash = value || '';
    this.page = 0;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.applyPage(), 350);
  }

  move(delta: number) {
    if (this.busy || this.page + delta < 0 || (delta > 0 && !this.more)) return;
    this.page += delta;
    this.applyPage();
  }

  trackById(index: number, p: any) { return p.i; }

  message(e: any): string {
    return e?.error?.message || e?.message || 'No se pudo completar la operación.';
  }

  open(p?: any, clone = false) {
    if (this.busy || !p) return;
    this.editing = clone ? null : p || null;
    const data = p ? JSON.parse(JSON.stringify(p.data)) : {};
    this.draft = { asgn: [], ini: [], end: [], apv: [], ...data };
    this.userHash = '';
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
      // MQTT mantiene el snapshot completo de mnt_t; no releer mnt_t por HTTP.
      const rows = this.ptService.getTasks();
      if (!Array.isArray(rows)) throw new Error('Aún no se ha recibido el listado mnt_t por MQTT.');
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



  goToEnd(p: any) {
    this.router.navigate(['/app/tabs/p-t-apv'], { state: { item: p } });
  }





}
