import { Component, OnDestroy } from '@angular/core';
import { MenuController,AlertController,Config,LoadingController,ModalController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Subject,Subscription } from 'rxjs';
import { ConferenceData } from '../../../../providers/conference-data';
import { UtilService } from '../../../../services/util.service';
import { CcoMap } from '../../../../interfaces/cco';
import { CcoService } from '../../../../services/cc/cco.service';
import { LlService } from '../../../../services/replenishment/ll.service';

type LocationKey='sai'|'tsai'|'ctg'|'port'|'inb';
type LoadState='empty'|'full';
interface LocationEvent {
  key:LocationKey;
  date:string;
  timestamp:number;
  source:'io'|'wdn';
  record:any;
}

interface LocationData {
  sai:boolean;
  tsai:boolean;
  port:boolean;
  inb:boolean;
  ctg:boolean;
}

@Component({ selector:'app-getall',templateUrl:'./getall.html',styleUrls:['./getall.scss'] })

export class GetallPage implements OnDestroy {
  private mqttSub:Subscription|null=null;
  private ccoSub:Subscription|null=null;
  private ccoReady=false;
  private mqttReady=false;
  private ccoError='';
  private mqttError='';
  mqttConnected=false;
  private clock:any=null;
  private previousStates=new Map<string,{key:LocationKey;loadState:LoadState}>();
  private changes=new Map<string,{kind:'move'|'load';direction:number;distance:number;timer:any}>();
  private baselineReady=false;

  ccoMap:CcoMap={};
  ios:boolean=false;
  showSearchbar:boolean=true;
  searchSubject=new Subject<string>();
  ccoList:any[]=[];
  ioList:any[]=[];
  wdnList:any[]=[];
  fltCcoList:any[]=[];
  hash:string|null=null;
  loading=false;
  errorMessage='';
  
  readonly columns:{key:LocationKey;label:string}[]=[
    {key:'ctg',label:'CTG'},
    {key:'inb',label:'INBEMETAL'},
    {key:'port',label:'Puerto / muelle'},
    {key:'tsai',label:'En tránsito SAI'},
    {key:'sai',label:'SAI'}
  ];

  constructor(
    public alertCtrl:AlertController,
    public confData:ConferenceData,
    public loadingCtrl:LoadingController,
    public modalCtrl:ModalController,
    public router:Router,
    public config:Config,
    private utilService:UtilService,
    private ccoService:CcoService,
    private llService:LlService,
    public menu:MenuController
  ) {}

  ionViewWillEnter():void {
    if (!this.mqttSub) {
      this.mqttSub=this.llService.snapshot$.subscribe(snapshot=>{
        this.mqttConnected=snapshot.connected;
        this.mqttError=snapshot.error;
        this.mqttReady=snapshot.io!==null && snapshot.wdn!==null;
        if (snapshot.io!==null) this.ioList=snapshot.io;
        if (snapshot.wdn!==null) this.wdnList=snapshot.wdn;
        this.updateView();
      });
      this.llService.connect();
      this.clock=setInterval(()=>{ if(this.ccoReady && this.mqttReady) this.rebuildList(); },60000);
    }
    this.loadCco();
  }

  ionViewWillLeave():void { this.release(); }
  ngOnDestroy():void { this.release(); this.searchSubject.complete(); }
  private release():void {
    if(this.mqttSub) { this.mqttSub.unsubscribe(); this.mqttSub=null; }
    if(this.ccoSub) { this.ccoSub.unsubscribe(); this.ccoSub=null; }
    if(this.clock!==null) { clearInterval(this.clock); this.clock=null; }
    this.llService.disconnect();
    this.changes.forEach(change=>clearTimeout(change.timer));
    this.changes.clear();
    this.previousStates.clear();
    this.baselineReady=false;
  }

  private updateView():void {
    this.errorMessage=[this.ccoError,this.mqttError].filter(Boolean).join(' ');
    this.loading=(!this.ccoReady || !this.mqttReady) && !this.errorMessage;
    if(this.ccoReady && this.mqttReady) this.rebuildList();
  }

  loadCco():void {
    this.ccoError='';
    this.loading=true;
    if(this.ccoSub) this.ccoSub.unsubscribe();
    this.llService.refresh();
    this.ccoSub=this.ccoService.getAll().subscribe({
      next:r=>{
        this.ccoList = Array.isArray(r) ? r : [];
        this.ccoList = this.ccoList.filter(
          it => it.data?.id_cc === 1
        );
        this.ccoReady = true;
        this.updateView();
      },
      error:err=>{
        this.ccoError='No fue posible cargar el catálogo de contenedores.';
        console.error('Error loading cco',err);
        this.updateView();
      }
    });
  }
  loadIo():void { this.llService.refresh(); }
  loadWdn():void { this.llService.refresh(); }

  onSearch(text:string):void {
    this.hash=text||null;
    this.searchSubject.next(text||'');
    this.rebuildList();
  }

  private emptyLocation():LocationData {
    return {sai:false,tsai:false,ctg:false,port:false,inb:false};
  }

  private sameCco(value:any,id:any):boolean {
    return value!=null && id!=null && String(value).trim()===String(id).trim();
  }

  private getTimestamp(value:any):number {
    if (typeof value!=='string' || !value.trim()) return 0;
    const timestamp=new Date(value).getTime();
    return Number.isFinite(timestamp)?timestamp:0;
  }

  private getLatestRecord(list:any[],id:any,field:'name'|'id_cco'):any|null {
    const records=list.filter(item=>this.sameCco(item?.data?.[field],id));
    if (!records.length) return null;
    return [...records].sort((a,b)=>{
      const dateA=this.getTimestamp(a?.created_at);
      const dateB=this.getTimestamp(b?.created_at);
      if (dateA!==dateB) return dateB-dateA;
      return Number(b?.id??b?.i??0)-Number(a?.id??a?.i??0);
    })[0];
  }

  private event(key:LocationKey,value:any,source:'io'|'wdn',record:any):LocationEvent|null {
    const timestamp=this.getTimestamp(value);
    if (!timestamp) return null;
    return {key,date:String(value),timestamp,source,record};
  }

  private isFilled(wdn:any):boolean {
    // Nueva regla: la existencia de data.date válida es suficiente para
    // considerar que el isotanque fue llenado dentro del ciclo actual.
    return this.getTimestamp(wdn?.data?.date)>0;
  }

  private getCycle(id:any):{wdn:any|null;io:any|null} {
    const wdn=this.getLatestRecord(this.wdnList,id,'name');
    const latestIo=this.getLatestRecord(this.ioList,id,'id_cco');
    // Un IO anterior al registro Withdrawn actual pertenece a un ciclo anterior.
    const cycleStart=this.getTimestamp(wdn?.created_at);
    const io=latestIo && (!wdn || this.getTimestamp(latestIo.created_at)>=cycleStart)
      ?latestIo:null;
    return {wdn,io};
  }

  private getLastPreSailTimestamp(wdn:any):number {
    if (!wdn) return 0;
    const data=wdn.data||{};
    // No se comparan cronológicamente entre sí. La etapa logística manda:
    // dateout > date > datein > created_at.
    return this.getTimestamp(data.dateout) ||
      this.getTimestamp(data.date) ||
      this.getTimestamp(data.datein) ||
      this.getTimestamp(wdn.created_at);
  }

  private getEvents(id:any):LocationEvent[] {
    const events:LocationEvent[]=[];
    const {wdn,io}=this.getCycle(id);
    const add=(key:LocationKey,value:any,source:'io'|'wdn',record:any):void=>{
      const result=this.event(key,value,source,record);
      if (result) events.push(result);
    };

    if (!wdn) {
      if (io) add('inb',io.created_at,'io',io);
      return events;
    }

    const data=wdn.data||{};
    const datein=this.getTimestamp(data.datein);
    const filled=this.isFilled(wdn);
    const dateout=this.getTimestamp(data.dateout);
    const datezarpe=this.getTimestamp(data.datezarpe);
    const day=24*60*60*1000;

    // datezarpe es el punto de no retorno. Desde aquí mnt_io ya no puede
    // devolver este ciclo a INBEMETAL.
    if (datezarpe>0 && datezarpe<=Date.now()) {
      const elapsed=Date.now()-datezarpe;
      add(elapsed<2*day?'tsai':'sai',data.datezarpe,'wdn',wdn);
      return events;
    }

    // Antes del zarpe, mnt_io sólo gana cuando es cronológicamente posterior
    // al último hito aplicable del ciclo (dateout > date > datein).
    const ioTimestamp=this.getTimestamp(io?.created_at);
    const lastPreSail=this.getLastPreSailTimestamp(wdn);
    if (io && ioTimestamp>lastPreSail) {
      add('inb',io.created_at,'io',io);
      return events;
    }

    // Para withdrawn no se comparan timestamps entre etapas: la existencia
    // del campo posterior define el avance lógico del ciclo.
    if (dateout>0) {
      add('port',data.dateout,'wdn',wdn);
    } else if (filled) {
      add('ctg',data.date,'wdn',wdn);
    } else if (datein>0) {
      add('ctg',data.datein,'wdn',wdn);
    } else {
      // Mantener created_at como respaldo para un ciclo recién creado.
      add('ctg',wdn.created_at,'wdn',wdn);
    }

    return events;
  }

  private getLoadState(key:LocationKey|null,wdn:any|null,latest:LocationEvent|null):LoadState {
    const filled=this.isFilled(wdn);

    // Las inferencias posteriores al zarpe conservan la lógica existente:
    // a los 6 días el isotanque se considera vacío.
    if ((key==='tsai'||key==='sai') && latest?.source==='wdn') {
      const zarpe=this.getTimestamp(wdn?.data?.datezarpe);
      if (zarpe>0 && Date.now()-zarpe>=6*24*60*60*1000) return 'empty';
    }

    // Sólo existen full/empty. Si data.date válida demuestra llenado, full;
    // en cualquier otro caso, empty.
    return filled?'full':'empty';
  }

  rebuildList():void {
    if (!this.ccoReady || !this.mqttReady) return;
    const term=(this.hash||'').trim().toLowerCase();
    // Comparar todo el catálogo, independientemente del buscador.
    const nextStates=new Map<string,{key:LocationKey;loadState:LoadState}>();
    const all=this.ccoList.map(item=>{
      const {wdn}=this.getCycle(item.id);
      const events=this.getEvents(item.id);
      // getEvents ya resuelve la prioridad lógica del ciclo y devuelve el estado vigente.
      const latest=events[0]||null;
      const lct=this.emptyLocation();
      // Mantener SAI como estado de espera si aún no existe un nuevo ciclo.
      const key:LocationKey=latest?.key||'sai';
      lct[key]=true;
      const loadState=this.getLoadState(key,wdn,latest);
      const id=String(item.id);
      const previous=this.previousStates.get(id);
      nextStates.set(id,{key,loadState});
      if(this.baselineReady && previous && (previous.key!==key || previous.loadState!==loadState)) {
        const old=this.changes.get(id);
        if(old) clearTimeout(old.timer);
        const distance=this.columns.findIndex(c=>c.key===previous.key)-this.columns.findIndex(c=>c.key===key);
        const change={kind:(distance?'move':'load') as 'move'|'load',direction:Math.sign(distance),distance,timer:null as any};
        change.timer=setTimeout(()=>{
          if(this.changes.get(id)===change) {
            this.changes.delete(id);
            this.fltCcoList=this.fltCcoList.map(row=>String(row.id)===id?{...row,locationDiff:null}:row);
          }
        },1400);
        this.changes.set(id,change);
      }
      const change=this.changes.get(id);
      return {...item,locationDiff:change?{kind:change.kind,direction:change.direction,distance:change.distance}:null,
        data:{...item.data,lct,lctEvents:events,lctLatest:latest,loadState,isFull:loadState==='full'}};
    });
    this.previousStates=nextStates;
    this.baselineReady=true;
    this.fltCcoList=all.filter((item,index)=>!term || Object.values(this.ccoList[index]?.data||{}).some(value=>String(value).toLowerCase().includes(term)));
    console.log('fltCcoList rebuilded',this.fltCcoList);
  }

  getCount(key:LocationKey):number {
    return this.fltCcoList.filter(item=>item.data.lct[key]).length;
  }

  trackById(index:number,item:any):any { return item.id??index; }

  patchItem(item:any):void { console.log('item to patch',item); }
}



