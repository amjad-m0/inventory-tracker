import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, Movement, Product, Summary } from './api.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <header class="top">
      <div class="wrap head">
        <h1>Inventory Tracker</h1>
        <label class="low"><input type="checkbox" [ngModel]="lowOnly()" (ngModelChange)="setLow($event)" /> Low stock only</label>
      </div>
    </header>

    <main class="wrap">
      @if (summary(); as s) {
        <section class="cards">
          <div class="card"><span>Products</span><strong>{{ s.products }}</strong></div>
          <div class="card"><span>Units in stock</span><strong>{{ s.units_in_stock }}</strong></div>
          <div class="card" [class.warn]="s.low_stock > 0"><span>Low stock</span><strong>{{ s.low_stock }}</strong></div>
        </section>
      }

      <section class="panel">
        <h2>Add product</h2>
        <form (ngSubmit)="addProduct()" class="row">
          <input name="sku" placeholder="SKU" [(ngModel)]="np.sku" maxlength="32" />
          <input name="name" placeholder="Name" [(ngModel)]="np.name" maxlength="80" />
          <input name="unit" placeholder="Unit" [(ngModel)]="np.unit" maxlength="16" />
          <input name="rl" type="number" min="0" placeholder="Reorder at" [(ngModel)]="np.reorder_level" />
          <button type="submit">Add</button>
        </form>
        @if (error()) { <p class="err">{{ error() }}</p> }
      </section>

      <section class="panel list">
        <h2>Stock</h2>
        @for (p of products(); track p.id) {
          <div class="item">
            <div class="main">
              <div>
                <b>{{ p.name }}</b>
                <small>{{ p.sku }} · reorder at {{ p.reorder_level }}</small>
              </div>
              <div class="qty" [class.low]="p.low_stock">
                <strong>{{ p.quantity }}</strong> <small>{{ p.unit }}</small>
                @if (p.low_stock) { <em>Low</em> }
              </div>
            </div>
            <form class="move" (ngSubmit)="move(p)">
              <input [name]="'q' + p.id" type="number" min="1" placeholder="Qty" [(ngModel)]="qty[p.id]" />
              <input [name]="'n' + p.id" placeholder="Note (optional)" [(ngModel)]="note[p.id]" maxlength="120" />
              <button type="submit" (click)="kind = 'IN'" class="in">Stock in</button>
              <button type="submit" (click)="kind = 'OUT'" class="out">Stock out</button>
              <button type="button" class="ghost" (click)="toggle(p)">{{ open() === p.id ? 'Hide' : 'History' }}</button>
              <button type="button" class="ghost del" (click)="remove(p)" aria-label="Delete product">×</button>
            </form>
            @if (rowError()[p.id]) { <p class="err">{{ rowError()[p.id] }}</p> }
            @if (open() === p.id) {
              <ul class="hist">
                @for (m of history(); track m.id) {
                  <li><span [class]="m.kind === 'IN' ? 'pos' : 'neg'">{{ m.kind === 'IN' ? '+' : '-' }}{{ m.quantity }}</span>
                    <span>{{ m.note || '' }}</span><small>{{ m.created_at | date: 'd MMM, HH:mm' }}</small></li>
                }
              </ul>
            }
          </div>
        } @empty {
          <p class="muted">No products to show.</p>
        }
      </section>
    </main>
  `,
  styles: [`
    :host { display:block; min-height:100vh; background:#f4f6f5; color:#18211d; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
    .wrap { max-width: 960px; margin: 0 auto; padding: 0 16px; }
    .top { background:#fff; border-bottom:1px solid #e1e7e4; }
    .head { display:flex; justify-content:space-between; align-items:center; height:64px; }
    h1 { font-size:20px; margin:0; } h2 { font-size:16px; margin:0 0 14px; }
    .low { font-size:14px; color:#4b5a53; display:flex; gap:6px; align-items:center; }
    main.wrap { padding-top:20px; padding-bottom:40px; display:grid; gap:16px; }
    input, button { font:inherit; padding:9px 11px; border:1px solid #d2dad6; border-radius:8px; background:#fff; min-width:0; box-sizing:border-box; }
    .cards { display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:12px; }
    .card { background:#fff; border:1px solid #e1e7e4; border-radius:12px; padding:16px; display:grid; gap:4px; }
    .card span { color:#66756e; font-size:13px; } .card strong { font-size:26px; }
    .card.warn strong { color:#c2410c; }
    .panel { background:#fff; border:1px solid #e1e7e4; border-radius:12px; padding:18px; min-width:0; }
    .row { display:grid; grid-template-columns:1fr 2fr 1fr 1fr auto; gap:10px; }
    button { cursor:pointer; }
    button[type=submit]:not(.in):not(.out) { background:#0f766e; color:#fff; border-color:#0f766e; font-weight:600; }
    .err { color:#d93a3a; margin:8px 0 0; font-size:13px; }
    .item { border-top:1px solid #edf1ef; padding:14px 0; }
    .item:first-of-type { border-top:0; }
    .main { display:flex; justify-content:space-between; align-items:center; gap:12px; }
    .main b { display:block; } small { color:#7a8983; }
    .qty strong { font-size:22px; } .qty.low strong { color:#c2410c; }
    .qty em { font-style:normal; font-size:11px; font-weight:700; background:#ffedd5; color:#c2410c; border-radius:99px; padding:2px 8px; margin-left:6px; text-transform:uppercase; }
    .move { display:grid; grid-template-columns:90px 1fr auto auto auto auto; gap:8px; margin-top:10px; }
    .in { background:#e6f6ee; border-color:#bfe5d1; color:#166534; font-weight:600; }
    .out { background:#fdeceb; border-color:#f3c5c2; color:#b42318; font-weight:600; }
    .ghost { background:#fff; color:#52605a; } .del { padding:9px 13px; }
    .hist { list-style:none; margin:10px 0 0; padding:10px 12px; background:#f6f8f7; border-radius:8px; display:grid; gap:6px; font-size:14px; }
    .hist li { display:grid; grid-template-columns:60px 1fr auto; gap:10px; }
    .pos { color:#0f9d58; font-weight:600; } .neg { color:#d93a3a; font-weight:600; }
    .muted { color:#7a8983; }
    @media (max-width: 720px) {
      .cards { grid-template-columns:minmax(0,1fr); } .row { grid-template-columns:minmax(0,1fr) minmax(0,1fr); }
      .move { grid-template-columns:minmax(0,1fr) minmax(0,1fr); } .move input:nth-child(2) { grid-column:span 1; }
    }
  `]
})
export class AppComponent implements OnInit {
  private api = inject(ApiService);

  products = signal<Product[]>([]);
  summary = signal<Summary | null>(null);
  lowOnly = signal(false);
  open = signal<number | null>(null);
  history = signal<Movement[]>([]);
  error = signal('');
  rowError = signal<Record<number, string>>({});

  np = { sku: '', name: '', unit: 'pcs', reorder_level: 0 };
  qty: Record<number, number | null> = {};
  note: Record<number, string> = {};
  kind: 'IN' | 'OUT' = 'IN';

  ngOnInit() { this.load(); }

  load() {
    this.api.products(this.lowOnly()).subscribe(p => this.products.set(p));
    this.api.summary().subscribe(s => this.summary.set(s));
  }

  setLow(v: boolean) { this.lowOnly.set(v); this.load(); }

  private msg(e: any, fallback: string): string {
    const d = e?.error?.detail;
    if (typeof d === 'string') return d;
    if (Array.isArray(d) && d.length) return 'Please check the values you entered.';
    return fallback;
  }

  addProduct() {
    this.error.set('');
    this.api.addProduct({ ...this.np, reorder_level: Number(this.np.reorder_level) || 0 }).subscribe({
      next: () => { this.np = { sku: '', name: '', unit: 'pcs', reorder_level: 0 }; this.load(); },
      error: e => this.error.set(this.msg(e, 'Could not add the product.'))
    });
  }

  move(p: Product) {
    const q = Number(this.qty[p.id]);
    this.rowError.update(r => ({ ...r, [p.id]: '' }));
    this.api.move(p.id, this.kind, q, this.note[p.id] ?? '').subscribe({
      next: () => {
        this.qty[p.id] = null; this.note[p.id] = '';
        this.load(); if (this.open() === p.id) this.loadHistory(p.id);
      },
      error: e => this.rowError.update(r => ({ ...r, [p.id]: this.msg(e, 'Could not save the movement.') }))
    });
  }

  toggle(p: Product) {
    if (this.open() === p.id) { this.open.set(null); return; }
    this.open.set(p.id); this.loadHistory(p.id);
  }
  loadHistory(id: number) { this.api.movements(id).subscribe(h => this.history.set(h)); }

  remove(p: Product) { this.api.deleteProduct(p.id).subscribe(() => { this.open.set(null); this.load(); }); }
}
