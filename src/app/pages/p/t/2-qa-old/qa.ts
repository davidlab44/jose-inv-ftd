import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { ActionSheetController, AlertController } from '@ionic/angular';
import { PhotoService } from '../../../../services/asset/photo.service';
import { TService } from '../../../../services/p/t.service';
import { Router } from '@angular/router';
interface PhotoEntry { img: string; date: string; status: string; note: string; pending?: boolean; replacesUrl?: string; saving?: boolean; dirty?: boolean; }
interface Annotation { type: 'point' | 'circle' | 'arrow'; x1: number; y1: number; x2?: number; y2?: number; }

@Component({ selector: 'page-qa', standalone: false, templateUrl: 'qa.html', styleUrls: ['./qa.scss'] })
export class QaPage {

  @Input() images: string[] = [];
  @Output() imagesChange = new EventEmitter<string[]>();
  @Input() maxImages = 10;
  @Input() bucket = 'mntdev';
  task: any;
  passedTask: any;
  uploading = false;
  uploadProgress = 0;
  errorMessage = '';
  photoEntries: PhotoEntry[] = [];
  saving = false;
  showObservations = false;
  selectedUrl: string | null = null;
  modalPreviewSrc: string | null = null;
  viewerOpen = false;
  editorMode = false;
  noteModalOpen = false;
  notePhoto: PhotoEntry | null = null;
  selectedPhoto: PhotoEntry | null = null;
  savingEdited = false;
  previewsByUrl: Record<string, string> = {};
  brokenImages: Record<string, boolean> = {};
  activeTool: 'point' | 'circle' | 'arrow' = 'point';
  annotations: Annotation[] = [];
  private annotationsByUrl: Record<string, Annotation[]> = {};
  private dragStart: { x: number; y: number } | null = null;
  draftEnd: { x: number; y: number } | null = null;

  loading = false;
  note = '';
  taskName = '';
  submitted = false;
  private taskId = 0;
  constructor(private router: Router, private photoService: PhotoService,
    private actionSheetController: ActionSheetController, private alertController: AlertController,
    private tService: TService) {}

  async ionViewWillEnter() {
    const item = this.router.getCurrentNavigation()?.extras?.state?.item ?? history.state?.item;
    this.taskId = Number(item?.i);
    this.task = null;
    this.photoEntries = [];
    this.note = '';
    this.submitted = false;
    this.errorMessage = '';
    this.refreshImages();
    this.loading = true;
    try {
      this.task = await this.latestTask();
      this.taskName = this.task.data.name || '';
    } catch (e) { this.errorMessage = String(e); }
    finally { this.loading = false; }
  }
  private async latestTask(): Promise<any> {
    const rows = await this.tService.getByI(this.taskId).toPromise();
    const row = rows?.[0];
    if (!row || this.taskId === 1 || row.data?.status !== 'pr' || row.state === 'apv') {
      throw new Error('La tarea no está pendiente de revisión o es la tarea standby.');
    }
    return row;
  }
  get canAdd(): boolean {
    return !!this.task && !this.busy && !this.loading && !this.submitted && this.orderedPhotos.length < this.maxImages;
  }
  get pendingCount(): number { return this.photoEntries.length; }
  get orderedPhotos(): PhotoEntry[] { return this.photoEntries.filter(e => e.status === 'c'); }
  private now(): string { return new Date().toISOString(); }
  private refreshImages(): void { this.setImages(this.orderedPhotos.map(e => e.img)); }
  imagenes: any[] = [];

  async addImage(): Promise<void> {
    if (!this.canAdd) return;
    console.log('imgs3',this.imagenes);
    const sheet = await this.actionSheetController.create({
      header: 'Agregar fotografía',
      buttons: [
        { text: 'Tomar foto', icon: 'camera-outline', handler: () => { void this.upload('camera'); } },
        { text: 'Elegir de galería', icon: 'images-outline', handler: () => { void this.upload('gallery'); } },
        { text: 'Cancelar', icon: 'close', role: 'cancel' }
      ]
    });
    await sheet.present();
  }

  /** La imagen JPEG comprimida al 25 % será la única fuente original en MinIO. */
  private async compressOriginalImage(base64: string): Promise<string> {
    const source = this.asImageSrc(base64);
    return new Promise<string>((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('No se pudo crear el contexto del canvas');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(image, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.25));
        } catch (error) { reject(error); }
      };
      image.onerror = () => reject(new Error('No se pudo decodificar la imagen seleccionada'));
      image.src = source;
    });
  }

  async upload(source: 'camera' | 'gallery'): Promise<void> {
    if (!this.canAdd) return;
    this.uploading = true;
    this.uploadProgress = 0;
    this.errorMessage = '';
    try {
      const base64 = source === 'camera'
        ? await this.photoService.takePicture()
        : await this.photoService.pickImage();
      if (!base64) return;
      // Comprimir ANTES de subir: la versión JPEG 25 % es nuestra fuente de verdad.
      const compressedBase64 = await this.compressOriginalImage(base64);
      console.log('[Fotografía] JPEG original comprimido a calidad 0.25');
      this.showObservations = true;
      console.log('[Fotografía] Imagen seleccionada.');
      console.log('[Fotografía] Bucket:', this.bucket);
      console.log('[Fotografía] Endpoint: s3mnt');
      const { progress$, url$ } =
        this.photoService.uploadBase64Image(compressedBase64, this.bucket, 's3mnt');
      console.log('[Fotografía] Servicio uploadBase64Image iniciado.');
      const progressSub = progress$.subscribe({
        next: (p: number) => {
          this.uploadProgress = p;
          console.log(`[Fotografía] Progreso: ${p}%`);
        },
        error: err => {
          console.error('[Fotografía] Error de progreso:', err);
        },
        complete: () => {
          console.log('[Fotografía] Observable progress$ completado.');
        }
      });
      try {
               const url = await new Promise<string>((resolve, reject) => {
           let received = false;
           url$.subscribe({
             next: value => {
               // El servicio puede emitir inicialmente una cadena vacía.
               if (!received && typeof value === 'string' && value.trim().length > 2) {
                 received = true;
                 resolve(value);
               }
             },
             error: reject,
             complete: () => { if (!received) reject(new Error('La subida terminó sin URL')); }
           });
         });
        // URL definitiva generada por el servicio
        //console.log('======================================');
        //console.log('[Fotografía] URL FINAL MINIO:', url);
        //console.log('======================================');
        // La URL remota se conserva en images.
        // La imagen local se utiliza únicamente para visualizar.
        this.previewsByUrl[url] = compressedBase64;
        this.photoEntries.push({ img: url, date: this.now(), status: 'c', note: '', pending: true });
        this.refreshImages();
        console.log('[Fotografía] URLs almacenadas:', this.images);
        //console.log('[Fotografía] Subida completada correctamente.');
      } finally {
        progressSub.unsubscribe();
      }
    } catch (err) {
      console.error('[Fotografía] Error subiendo:', err);
      this.errorMessage =
        'No fue posible subir la fotografía. Inténtalo nuevamente.';
    } finally {
      this.uploading = false;
      console.log('[Fotografía] Proceso upload() finalizado.');
    }
  }

   /*removeImage(index: number): void {*/
    /*if (this.uploading) return;*/
    /*const url = this.images[index];*/
    /*if (url) { delete this.annotationsByUrl[url]; delete this.previewsByUrl[url]; delete this.brokenImages[url]; }*/
    /*this.setImages(this.images.filter((_, i) => i !== index));*/
    /*console.log('[Fotografía] Eliminada de la lista local:', url);*/
  /*}*/

  private setImages(images: string[]): void {
    this.images = [...images];
    this.imagenes = [...images];
    this.imagesChange.emit([...images]);
  }

  // Solo para la cuadrícula: la URL original sigue siendo la fuente de datos.
  thumbnailUrl(url: string): string {
    if (!url || /^(data:|blob:)/i.test(url)) return url;
    const match = url.match(/^([^?#]+)([?#].*)?$/);
    if (!match) return url;
    const path = match[1];
    if (/_thumbnail\.jpg$/i.test(path)) return url;
    return path.replace(/\.[^/.]+$/, '_thumbnail.jpg') + (match[2] || '');
  }

  // El editor mantiene la imagen original en resolución completa.
  imageSrc(url: string): string { return this.previewsByUrl[url] || url; }

  // Cada operación sobre ini escribe el arreglo completo; bloquear operaciones simultáneas.
  private get busy(): boolean { return this.saving || this.uploading || this.savingEdited; }

  onNoteChange(photo: PhotoEntry, value: string | null | undefined): void { photo.note = value || ''; }
  async removeImage(url: string): Promise<void> {
    if (this.busy) return;
    const dialog = await this.alertController.create({ header: 'Quitar fotografía', buttons: [
      { text: 'Cancelar', role: 'cancel' }, { text: 'Quitar', handler: () => {
        this.photoEntries = this.photoEntries.filter(e => e.img !== url); this.refreshImages();
      } }
    ] });
    await dialog.present();
  }
  showNote(photo: PhotoEntry): void {
    this.notePhoto = photo;
    this.noteModalOpen = true;
  }

  closeNote(): void { this.noteModalOpen = false; this.notePhoto = null; }

  openEditor(url: string): void { this.openViewer(url, true); }

  imageFailed(url: string): void {
    this.brokenImages[url] = true;
    console.warn('[Fotografía] No se pudo visualizar la URL remota. Revisar permisos públicos de lectura de MinIO, URL y CORS:', url);
  }

  private asImageSrc(value: string): string {
    // Capacitor/PhotoService pueden devolver data URL o base64 sin prefijo.
    if (/^(data:image\/|blob:|https?:\/\/|capacitor:|file:)/i.test(value)) return value;
    return `data:image/jpeg;base64,${value.replace(/\s/g, '')}`;
  }

  openViewer(url: string, edit = false): void {
    this.selectedPhoto = this.photoEntries.find(e => e.img === url) || null;
    this.editorMode = edit;
    this.selectedUrl = url;
    this.modalPreviewSrc = this.imageSrc(url);
    console.log('[Editor] Abriendo vista previa local:', { url, local: !!this.previewsByUrl[url] });
    this.annotations = [...(this.annotationsByUrl[url] || [])];
    this.activeTool = 'point';
    this.viewerOpen = true;
  }

  closeViewer(): void {
    if (this.dragStart && this.draftEnd) this.finishStroke(this.draftEnd);
    this.viewerOpen = false;
    this.editorMode = false;
    this.selectedPhoto = null;
    this.selectedUrl = null;
    this.modalPreviewSrc = null;
    this.dragStart = null;
    this.draftEnd = null;
  }

  selectTool(tool: 'point' | 'circle' | 'arrow'): void {
    this.activeTool = tool;
    console.log('[Anotación] Herramienta seleccionada:', tool);
  }

  private getPosition(event: PointerEvent, element: HTMLElement): { x: number; y: number } {
    const rect = element.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100))
    };
  }

  // El elemento HTML recibe los eventos; SVG queda reservado exclusivamente al dibujo.
  // Esto evita que los elementos SVG intercepten los gestos en Ionic/WebView.
  pointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.currentTarget as HTMLElement;
    event.preventDefault();
    this.dragStart = this.getPosition(event, target);
    this.draftEnd = { ...this.dragStart };
    try { target.setPointerCapture(event.pointerId); } catch (_) {}
    console.log('[Editor] Inicio de trazo:', this.activeTool, this.dragStart);
  }

  pointerMove(event: PointerEvent): void {
    if (!this.dragStart) return;
    event.preventDefault();
    this.draftEnd = this.getPosition(event, event.currentTarget as HTMLElement);
  }

  // Finalizar antes de limpiar el borrador: el trazo pasa a annotations,
  // que es la colección permanente usada tanto por SVG como por Canvas/S3.
  private finishStroke(end: { x: number; y: number }): void {
    if (!this.dragStart || this.selectedUrl === null) return;
    const start = this.dragStart;
    const annotation: Annotation = this.activeTool === 'point'
      ? { type: 'point', x1: end.x, y1: end.y }
      : { type: this.activeTool, x1: start.x, y1: start.y, x2: end.x, y2: end.y };
    this.annotations = [...this.annotations, annotation];
    this.annotationsByUrl[this.selectedUrl] = [...this.annotations];
    this.dragStart = null;
    this.draftEnd = null;
    console.log('[Editor] Forma fijada (permanente):', annotation, 'Total:', this.annotations.length);
  }

  pointerUp(event: PointerEvent): void {
    if (!this.dragStart) return;
    event.preventDefault();
    this.finishStroke(this.getPosition(event, event.currentTarget as HTMLElement));
  }

  // Respaldo para WebViews que entregan pointerup fuera del elemento.
  @HostListener('document:pointerup', ['$event'])
  onDocumentPointerUp(event: PointerEvent): void {
    if (!this.viewerOpen || !this.dragStart) return;
    const surface = document.querySelector('.photo-editor-modal .drawing-surface') as HTMLElement | null;
    if (surface) this.finishStroke(this.getPosition(event, surface));
  }

  // pointercancel es una cancelación real del sistema; conservar el último
  // trazo visible en vez de descartarlo silenciosamente.
  cancelPointer(): void {
    if (this.dragStart && this.draftEnd) this.finishStroke(this.draftEnd);
  }

  get draftAnnotation(): Annotation | null {
    if (!this.dragStart || !this.draftEnd) return null;
    return this.activeTool === 'point'
      ? { type: 'point', x1: this.draftEnd.x, y1: this.draftEnd.y }
      : { type: this.activeTool, x1: this.dragStart.x, y1: this.dragStart.y,
          x2: this.draftEnd.x, y2: this.draftEnd.y };
  }

  undoAnnotation(): void {
    if (this.selectedUrl === null || !this.annotations.length) return;
    const removed = this.annotations[this.annotations.length - 1];
    this.annotations = this.annotations.slice(0, -1);
    this.annotationsByUrl[this.selectedUrl] = [...this.annotations];
    console.log('[Anotación] Deshacer:', removed);
  }

  async saveEditedImage(): Promise<void> {
    if (this.selectedUrl === null || !this.annotations.length || this.savingEdited || this.uploading) return;
    const originalUrl = this.selectedUrl;
    this.savingEdited = true;
    this.errorMessage = '';
    try {
      // Siempre usa la misma fuente local que funciona en la miniatura.
      const source = this.imageSrc(originalUrl);
      const photo = new Image();
      await new Promise<void>((resolve, reject) => {
        photo.onload = () => resolve();
        photo.onerror = () => reject(new Error('No se pudo abrir la fotografía para editar.'));
        photo.src = source;
      });
      const canvas = document.createElement('canvas');
      canvas.width = photo.naturalWidth;
      canvas.height = photo.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D no disponible');
      ctx.drawImage(photo, 0, 0);
      const sx = canvas.width / 100;
      const sy = canvas.height / 100;
      const stroke = Math.max(3, Math.min(canvas.width, canvas.height) * 0.006);
      ctx.strokeStyle = '#ff3838';
      ctx.fillStyle = '#ff3838';
      ctx.lineWidth = stroke;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const a of this.annotations) {
        const x1 = a.x1 * sx, y1 = a.y1 * sy;
        const x2 = (a.x2 ?? a.x1) * sx, y2 = (a.y2 ?? a.y1) * sy;
        if (a.type === 'point') {
          ctx.beginPath(); ctx.arc(x1, y1, stroke * 2, 0, Math.PI * 2); ctx.fill();
        } else if (a.type === 'circle') {
          ctx.beginPath();
          ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.max(1, Math.abs(x2 - x1) / 2), Math.max(1, Math.abs(y2 - y1) / 2), 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const head = stroke * 6;
          ctx.beginPath(); ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
          ctx.stroke();
        }
      }
      const editedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      console.log('[Editor] Subiendo imagen editada como NUEVO objeto:', { originalUrl, annotations: this.annotations });
      this.uploadProgress = 0;
      const { progress$, url$ } = this.photoService.uploadBase64Image(editedDataUrl, this.bucket, 's3mnt');
      const sub = progress$.subscribe(p => {
        this.uploadProgress = p;
        console.log(`[Editor] Subida de imagen editada: ${p}%`);
      });
      try {
                 const newUrl = await new Promise<string>((resolve, reject) => {
           let gotUrl = false;
           url$.subscribe({
             next: url => {
               if (!gotUrl && typeof url === 'string' && url.trim().length > 2) {
                 gotUrl = true;
                 resolve(url);
               }
             },
             error: reject,
             complete: () => { if (!gotUrl) reject(new Error('Subida finalizada sin URL')); }
           });
         });
         // Sustituir URL solo después de subir correctamente a MinIO.
         const entry = this.photoEntries.find(e => e.img === originalUrl);
         if (!entry) throw new Error('La imagen original ya no está en la lista.');
         this.previewsByUrl[newUrl] = editedDataUrl;
         delete this.previewsByUrl[originalUrl];
         delete this.annotationsByUrl[originalUrl];
         this.annotationsByUrl[newUrl] = [];
         if (!entry.pending) entry.replacesUrl = originalUrl;
         entry.img = newUrl;
         entry.pending = true;
         entry.date = this.now();
         this.refreshImages();
console.log('[Editor] ÉXITO: imagen modificada almacenada en MinIO:', { bucket: this.bucket, endpoint: 's3mnt', url: newUrl, originalUrl, taskId: this.task?.i ?? null, annotations: this.annotations.map(a => ({...a})), totalAnotaciones: this.annotations.length });
        console.log('[Editor] URL de imagen EDITADA subida:', newUrl);
        console.log('[Editor] URL original reemplazada en la lista:', originalUrl);
        this.closeViewer();
      } finally { sub.unsubscribe(); }
    } catch (error) {
      console.error('[Editor] FALLO al almacenar imagen editada en MinIO:', { bucket: this.bucket, endpoint: 's3mnt', error });
      this.errorMessage = 'No se pudo guardar la imagen editada.';
    } finally { this.savingEdited = false; }
  }

  sendAnnotations(): void {
    // Construir un payload independiente de la vista; nunca perder las formas al cerrar.
    const image = this.selectedUrl;
    const annotations = this.annotations.map(a => ({ ...a }));
    const payload = {
      taskId: this.task?.i ?? null,
      image,
      bucket: this.bucket,
      endpoint: 's3mnt',
      annotations,
      totalAnnotations: annotations.length,
      createdAt: new Date().toISOString()
    };
    console.log('[Anotaciones] Enviar al backend (payload):', payload);
    if (image === null) console.warn('[Anotaciones] No hay imagen seleccionada.');
    if (!annotations.length) console.warn('[Anotaciones] No hay anotaciones guardadas para esta imagen.');
    // El modal permanece abierto para permitir guardar también el JPEG editado.
  }

  onSearch(_value: any): void {}


/*// Compatibilidad: no existe guardado global. Cada foto tiene su propio botón.*/
/*patch(): void {*/
  /*this.errorMessage = 'Utiliza el botón Guardar de la fotografía correspondiente.';*/
/*}*/

  patchModified(): void { void this.saveEditedImage(); }

  private list(value: any): any[] { return Array.isArray(value) ? value : []; }

  private assignments(row: any, now: string): { usr: number; time: string }[] {
    const data = row.data;
    const result = new Map<number, { usr: number; time: string }>();
    for (const a of this.list(data.asgn)) {
      const usr = Number(typeof a === 'object' ? a?.usr : a);
      if (!Number.isInteger(usr) || usr <= 0) throw new Error('Asignación inválida.');
      const candidates = [a?.time, data.asgn_since?.[usr], row.updated_at, row.created_at, now];
      const start = candidates.map(v => Date.parse(v || '')).find(v => Number.isFinite(v));
      const time = new Date(Math.min(start ?? Date.parse(now), Date.parse(now))).toISOString();
      if (!result.has(usr)) result.set(usr, { usr, time });
    }
    return Array.from(result.values());
  }

  private async approveFrontend(usr: number, photos: any[]): Promise<void> {
    const src = await this.latestTask();
    const rows = await this.tService.getByI(1).toPromise();
    const standby = rows?.[0];
    if (!standby?.data || standby.state === 'apv' || standby.data.status === 'apv') {
      throw new Error('La tarea standby (i = 1) no está disponible.');
    }
    if (!photos.length || photos.some(p => !p.img?.trim())) throw new Error('Fotografía requerida.');
    const now = this.now();
    const active = this.assignments(src, now);
    const dest = this.assignments(standby, now);
    const history = active.map(a => {
      const minutes = Math.max(0, Math.floor((Date.parse(now) - Date.parse(a.time)) / 60000));
      return { usr: a.usr, hours: Math.floor(minutes / 60), min: minutes % 60 };
    });
    const blame = { usr, time: now };
    const event = { date: now, usr, status: 'apv', note: this.note.trim(),
      photos, imgs: photos.map(p => p.img) };
    const data = { ...src.data, asgn: [], status: 'apv',
      exc: [...this.list(src.data.exc), ...history],
      apv: [...this.list(src.data.apv), event], blame: [...this.list(src.data.blame), blame] };
    delete data.asgn_since;
    const additions = active.filter(a => !dest.some(d => d.usr === a.usr));
    if (additions.length) {
      const sd = { ...standby.data, asgn: [...dest, ...additions.map(a => ({ usr: a.usr, time: now }))],
        exc: this.list(standby.data.exc), blame: [...this.list(standby.data.blame), blame] };
      delete sd.asgn_since;
      const updated = await this.tService.patchApproval(1, sd).toPromise();
      if (!Array.isArray(updated) || updated.length !== 1) throw new Error('No se confirmó standby.');
    }
    try {
      const updated = await this.tService.patchApproval(src.i, data, 'apv').toPromise();
      if (!Array.isArray(updated) || updated.length !== 1) throw new Error('No se confirmó aprobación.');
    } catch (e: any) {
      // No revertir standby a ciegas: el PATCH de aprobación podría haber llegado al servidor.
      throw new Error('Aprobación no confirmada. Standby puede estar actualizado. ' +
        'Verifica ambos registros antes de reintentar. ' + (e?.error?.message || e?.message || ''));
    }
  }

  async approve(): Promise<void> {
    if (this.busy || this.loading || !this.task || this.submitted || !this.orderedPhotos.length) return;
    this.saving = true;
    this.errorMessage = '';
    try {
      const user = JSON.parse(localStorage.getItem('storedObject') || 'null');
      const usr = Number(user?.i ?? user?.id);
      if (!Number.isInteger(usr) || usr <= 0) throw new Error('Usuario de sesión no identificado.');
      const photos = this.orderedPhotos.map(p => ({ img: p.img, date: p.date, note: p.note, status: 'c' }));
      await this.approveFrontend(usr, photos);
      this.submitted = true;
      await this.router.navigate(['/app/tabs/p-t-asgn']);
    } catch (e: any) { this.errorMessage = e?.error?.message || e?.message || String(e); }
    finally { this.saving = false; }
  }
  back(): void { if (!this.busy) void this.router.navigate(['/app/tabs/p-t-asgn']); }
}
