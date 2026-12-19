import { Component, OnDestroy } from '@angular/core';
import { PtService, PtSnapshot } from '../../../../services/p/p_t.service';
import { UserService } from '../../../../services/user.service';
import { CcService } from '../../../../services/cc/cc.service';
import { CcoService } from '../../../../services/cc/cco.service';
import { StgService } from '../../../../services/p/stg.service';
import { forkJoin, Subscription } from 'rxjs';
import { timeout } from 'rxjs/operators';

interface Worker {
  usr: number;
  name: string;
  img: string;
  since: number | null;
  approximate: boolean;
  elapsed: string;
}
interface TaskRow {
  i: number;
  name: string;
  photos: string[];
  workers: Worker[];
}

@Component({
  selector: 'app-dsb',
  templateUrl: './dsb.page.html',
  styleUrls: ['./dsb.page.scss'],
  standalone: false
})
export class DsbPage implements OnDestroy {
  hash = '';
  rows: TaskRow[] = [];
  visible: TaskRow[] = [];
  busy = false;
  error = '';
  conflicts = 0;
  userCount = 0;
  private active = false;
  private clock?: ReturnType<typeof setInterval>;
  private request?: Subscription;
  private mqttRequest?: Subscription;
  private users = new Map<number, any>();
  private tasks: any[] = [];
  private contextRequest?: Subscription;
  private contextError = '';
  private context: { cc: any[]; cco: any[]; stg: any[] } = { cc: [], cco: [], stg: [] };

  constructor(
    private ptService: PtService,
    private userService: UserService,
    private ccService: CcService,
    private ccoService: CcoService,
    private stgService: StgService
  ) {}

  ionViewWillEnter() {
    this.stop();
    this.active = true;
    this.loadContext();
    this.listenTasks();
    this.ptService.connect();
    this.load();
    this.clock = setInterval(() => this.tick(), 1000);
  }

  ionViewWillLeave() { this.stop(); }
  ngOnDestroy() { this.stop(); }

  private stop() {
    this.active = false;
    clearInterval(this.clock);
    this.request?.unsubscribe();
    this.contextRequest?.unsubscribe();
    this.mqttRequest?.unsubscribe();
    this.ptService.disconnect();
    this.busy = false;
  }

  private listenTasks(): void {
    this.mqttRequest?.unsubscribe();
    this.mqttRequest = this.ptService.snapshot$.subscribe((snapshot: PtSnapshot) => {
      if (!this.active) return;
      if (snapshot.tasks !== null) {
        this.tasks = snapshot.tasks;
        this.compose(this.tasks);
      }
      this.error = snapshot.error || '';
    });
  }

  private loadContext() {
    this.contextError = '';
    this.contextRequest = forkJoin({
      cc: this.ccService.getAll(),
      cco: this.ccoService.getAll(),
      stg: this.stgService.getAll()
    }).pipe(timeout(20000)).subscribe({
      next: result => { this.context = result; },
      error: () => { this.contextError = 'No se pudieron cargar los catálogos CC / CCO / STG.'; }
    });
  }

  get catalogWarning(): string { return this.contextError; }
  get catalogCount(): number { return this.context.cc.length + this.context.cco.length + this.context.stg.length; }

  // Las tareas ya NO se consultan por HTTP. Solo los usuarios continúan por HTTP.
  // El botón/refresher vuelve a pedir el snapshot retenido MQTT y actualiza usuarios.
  load(event?: any) {
    if (!this.active || this.busy) { event?.target?.complete(); return; }
    this.busy = true;
    this.ptService.refresh();
    this.request?.unsubscribe();
    this.request = this.userService.getAll().pipe(timeout(20000)).subscribe({
      next: (users: any[]) => {
        this.users = new Map((users || []).map((u: any) => [Number(u.i ?? u.id), u]));
        this.compose(this.tasks);
        this.busy = false;
        event?.target?.complete();
      },
      error: () => {
        this.error = 'No se pudieron actualizar los usuarios. Las tareas continúan llegando por MQTT.';
        this.busy = false;
        event?.target?.complete();
      }
    });
  }

  private compose(tasks: any[]) {
    const rows: TaskRow[] = [];
    const seen = new Set<number>();
    const now = Date.now();
    this.conflicts = 0;
    for (const task of tasks) {
      const data = task?.data || {};
      const i = Number(task.i);
      if (!Number.isInteger(i) || i <= 0 || !Array.isArray(data.asgn)) continue;
      const workers: Worker[] = [];
      const local = new Set<number>();
      for (const entry of data.asgn) {
        const usr = Number(typeof entry === 'object' ? entry?.usr : entry);
        if (!Number.isInteger(usr) || usr <= 0 || local.has(usr)) continue;
        local.add(usr);
        if (seen.has(usr)) this.conflicts++;
        seen.add(usr);
        const user = this.users.get(usr);
        const exact = this.parseTime(entry?.time ?? data.asgn_since?.[usr], now);
        const since = exact ?? this.parseTime(task.updated_at, now) ?? this.parseTime(task.created_at, now);
        workers.push({
          usr, name: user?.data?.name || `Usuario #${usr}`,
          img: this.imageUrl(user?.data?.img), since, approximate: exact === null,
          elapsed: this.format(since, now)
        });
      }
      if (!workers.length) continue;
      const photos = (Array.isArray(data.ini) ? data.ini : [])
        .filter((x: any) => x?.status !== 'deleted')
        .map((x: any) => this.imageUrl(x?.img)).filter(Boolean);
      rows.push({ i, name: data.name || `Tarea #${i}`, photos: Array.from(new Set<string>(photos)), workers });
    }
    this.rows = rows.sort((a, b) => a.i === 1 ? 1 : b.i === 1 ? -1 : b.i - a.i);
    this.userCount = seen.size;
    this.applySearch();
  }

  private imageUrl(value: any): string {
    return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : '';
  }

  private parseTime(value: any, now: number): number | null {
    const ms = typeof value === 'string' ? Date.parse(value) : NaN;
    return Number.isFinite(ms) && ms <= now ? ms : null;
  }

  private format(since: number | null, now: number): string {
    if (since === null) return '--:--:--';
    const seconds = Math.max(0, Math.floor((now - since) / 1000));
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
  }

  private tick() {
    const now = Date.now();
    for (const row of this.rows) {
      for (const worker of row.workers) worker.elapsed = this.format(worker.since, now);
    }
  }

  onSearch(value: string | null | undefined) {
    this.hash = value || '';
    this.applySearch();
  }

  private applySearch() {
    const hash = this.hash.trim().toLowerCase();
    this.visible = this.rows.filter(row => [row.i, row.name, ...row.workers.map(w => w.name)]
      .join(' ').toLowerCase().includes(hash));
  }

  trackTask(_: number, row: TaskRow) { return row.i; }
  trackWorker(_: number, worker: Worker) { return worker.usr; }
  hideImage(event: Event) { (event.target as HTMLImageElement).style.display = 'none'; }
}
