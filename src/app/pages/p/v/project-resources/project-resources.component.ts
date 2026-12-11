import { Component } from '@angular/core';

@Component({
  selector: 'app-project-resources',
  templateUrl: './project-resources.component.html',
  styleUrls: ['./project-resources.component.scss']
})
export class ProjectResourcesComponent {
  items = this.defaults();

  private defaults() {
    return [
      { name: 'Rápido', value: 33, color: '#2563eb' },
      { name: 'Calidad', value: 34, color: '#0d9488' },
      { name: 'Barato', value: 33, color: '#d97706' }
    ];
  }

  get total(): number {
    return this.items.reduce((sum, item) => sum + item.value, 0);
  }

  rename(index: number, event: any): void {
    const value = event.detail.value;
    this.items[index].name = typeof value === 'string' ? value : '';
  }

  change(index: number, event: any): void {
    const raw = event.detail.value;
    if (typeof raw !== 'number' || !isFinite(raw)) { return; }
    const value = Math.max(0, Math.min(100, Math.round(raw)));
    if (value === this.items[index].value) { return; }
    const others = [0, 1, 2].filter(i => i !== index);
    const a = this.items[others[0]].value;
    const b = this.items[others[1]].value;
    const remaining = 100 - value;
    const first = Math.round(remaining * (a + b ? a / (a + b) : 0.5));
    this.items[index].value = value;
    this.items[others[0]].value = first;
    this.items[others[1]].value = remaining - first;
  }

  reset(): void { this.items = this.defaults(); }
  trackByIndex(index: number): number { return index; }
}
