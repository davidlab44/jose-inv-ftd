import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import mqtt, { MqttClient } from 'mqtt';

export interface MntTSnapshot {
  tasks: any[] | null;
  connected: boolean;
  error: string;
}

@Injectable({ providedIn: 'root' })
export class MntTService implements OnDestroy {
  private readonly url = 'wss://trigger.inbemetal.com/mqtt';
  private readonly topic = '/n074/y004/sale_order/mnt_t';
  private client: MqttClient | null = null;
  private timer: any = null;
  private readonly state = new BehaviorSubject<MntTSnapshot>({ tasks: null, connected: false, error: '' });
  readonly snapshot$: Observable<MntTSnapshot> = this.state.asObservable();

  constructor(private zone: NgZone) {}

  private update(patch: Partial<MntTSnapshot>): void {
    this.zone.run(() => this.state.next({ ...this.state.value, ...patch }));
  }

  private clearTimer(): void {
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; }
  }

  private subscribeTopic(client: MqttClient): void {
    this.clearTimer();
    client.subscribe(this.topic, { qos: 1 }, (err, grants) => {
      if (this.client !== client) return;
      if (err || !grants || grants.length !== 1 || grants[0].qos > 2) {
        this.update({ error: 'No fue posible suscribirse al topic MQTT de mnt_t.' });
        return;
      }
      if (this.state.value.tasks === null) {
        this.timer = setTimeout(() => {
          if (this.client === client && this.state.value.tasks === null) {
            this.update({ error: 'Esperando publicación retenida de mnt_t.' });
          }
        }, 15000);
      }
    });
  }

  connect(): void {
    if (this.client) return;
    this.update({ connected: false, error: '' });
    const client = mqtt.connect(this.url, {
      username: 'tcn2',
      password: '12345',
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 10000,
      resubscribe: false
    });
    this.client = client;

    client.on('connect', () => {
      if (this.client !== client) return;
      this.update({ connected: true, error: '' });
      this.subscribeTopic(client);
    });

    client.on('message', (topic, payload) => {
      if (this.client !== client || topic !== this.topic) return;
      try {
        const rows = JSON.parse(payload.toString());
        if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object' || !row.data || typeof row.data !== 'object')) {
          throw new Error('Formato inválido');
        }
        this.clearTimer();
        this.update({ tasks: rows, error: '' });
      } catch (_) {
        this.update({ error: 'Mensaje MQTT inválido: ' + topic });
      }
    });

    client.on('close', () => {
      if (this.client !== client) return;
      this.clearTimer();
      this.update({ connected: false, error: 'MQTT desconectado. Reconectando...' });
    });

    client.on('error', err => {
      if (this.client === client) this.update({ error: 'Error MQTT: ' + err.message });
    });
  }

  refresh(): void {
    if (!this.client) this.connect();
    else if (this.client.connected) this.subscribeTopic(this.client);
  }

  getTasks(): any[] | null { return this.state.value.tasks; }

  disconnect(): void {
    this.clearTimer();
    const client = this.client;
    this.client = null;
    if (client) client.end(true);
    this.update({ connected: false, error: '' });
  }

  ngOnDestroy(): void { this.disconnect(); }
}
