import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
//import { connect, MqttClient } from 'mqtt';
import mqtt, { MqttClient } from 'mqtt';

export interface LlSnapshot {
  io: any[] | null;
  wdn: any[] | null;
  connected: boolean;
  error: string;
}

@Injectable({providedIn: 'root'})
export class LlService implements OnDestroy {
  private readonly url = 'wss://trigger.inbemetal.com/mqtt';
  private readonly ioTopic = '/n074/y004/sale_order/mnt_io';
  private readonly wdnTopic = '/n074/y004/sale_order/withdrawn';
  private client: MqttClient | null = null;
  private readonly state = new BehaviorSubject<LlSnapshot>({io:null, wdn:null, connected:false, error:''});
  readonly snapshot$: Observable<LlSnapshot> = this.state.asObservable();
  private timer: any = null;
  constructor(private zone: NgZone) {}

  private update(patch: Partial<LlSnapshot>): void {
    this.zone.run(() => this.state.next({...this.state.value, ...patch}));
  }
  private clearTimer(): void { if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; } }
  private subscribeTopics(client: MqttClient): void {
    this.clearTimer();
    client.subscribe([this.ioTopic, this.wdnTopic], {qos:1}, (err, grants) => {
      if (this.client !== client) return;
      if (err || !grants || grants.length !== 2 || grants.some(g => g.qos > 2)) {
        this.update({error:'No fue posible suscribirse a los dos topics MQTT.'});
        return;
      }
      if (this.state.value.io === null || this.state.value.wdn === null) {
        this.timer = setTimeout(() => {
          if (this.client === client && (this.state.value.io === null || this.state.value.wdn === null))
            this.update({error:'Esperando publicaciones de mnt_io y withdrawn.'});
        }, 15000);
      }
    });
  }
  connect(): void {
    if (this.client) return;
    this.update({connected:false, error:''});
    const client = mqtt.connect(this.url, {
      username:'tcn2', password:'12345', clean:true,
      reconnectPeriod:3000, connectTimeout:10000, resubscribe:false
    });
    this.client = client;
    client.on('connect', () => {
      if (this.client !== client) return;
      this.update({connected:true, error:''});
      this.subscribeTopics(client);
    });
    client.on('message', (topic, payload) => {
      if (this.client !== client || (topic !== this.ioTopic && topic !== this.wdnTopic)) return;
      try {
        const rows = JSON.parse(payload.toString());
        if (!Array.isArray(rows) || rows.some(r => !r || typeof r !== 'object' || !r.data || typeof r.data !== 'object')) throw new Error('Formato inválido');
        this.update(topic === this.ioTopic ? {io:rows, error:''} : {wdn:rows, error:''});
        if (this.state.value.io !== null && this.state.value.wdn !== null) this.clearTimer();
      } catch (err) { this.update({error:'Mensaje MQTT inválido: ' + topic}); }
    });
    client.on('close', () => {
      if (this.client !== client) return;
      this.clearTimer();
      this.update({connected:false, error:'MQTT desconectado. Reconectando...'});
    });
    client.on('error', err => {
      if (this.client === client) this.update({error:'Error MQTT: ' + err.message});
    });
  }
  refresh(): void {
    if (!this.client) this.connect();
    else if (this.client.connected) this.subscribeTopics(this.client);
  }
  getIo(): any[] | null { return this.state.value.io; }
  getWdn(): any[] | null { return this.state.value.wdn; }
  disconnect(): void {
    this.clearTimer();
    const client = this.client;
    this.client = null;
    if (client) client.end(true);
    this.update({connected:false, error:''});
  }
  ngOnDestroy(): void { this.disconnect(); }
}
