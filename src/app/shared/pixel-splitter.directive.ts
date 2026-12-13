import { afterNextRender, computed, DestroyRef, Directive, ElementRef, inject, input, type OnInit, signal } from '@angular/core';
import { Splitter } from 'primeng/splitter';

/** Lê um número salvo; `localStorage` pode estar indisponível. */
function readNumber(key: string): number | null {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');

        return typeof value === 'number' && Number.isFinite(value) ? value : null;
    } catch {
        return null;
    }
}

/** Primeiro tamanho (%) salvo pelo `stateKey` do PrimeNG, para migrar para px. */
function readLegacyPercent(key: string): number | null {
    try {
        const sizes: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');

        return Array.isArray(sizes) && typeof sizes[0] === 'number' ? sizes[0] : null;
    } catch {
        return null;
    }
}

/**
 * Splitter de dois painéis (horizontal) em que o **primeiro painel tem largura em pixels**: ela é
 * guardada em px e mantida quando a janela muda de tamanho (só o segundo painel estica ou encolhe),
 * como a barra lateral do VS Code. O `p-splitter` do PrimeNG só trabalha em %; aqui os px viram %
 * a cada mudança de largura (`panelSizes`). Os limites viram `min-width`/`max-width` em px nos próprios
 * painéis: o navegador os respeita a cada movimento do arraste, então o divisor para no limite
 * enquanto se arrasta (o `minSizes` do PrimeNG, em %, só recusa movimentos e não conhece máximo).
 *
 * Limites: `firstMin` ≤ primeiro ≤ `firstMax`, e o segundo nunca fica abaixo de `secondMin`
 * (quando não cabem os dois, o segundo tem prioridade e o primeiro cede até `firstMin`).
 * Não use `stateKey` no `p-splitter`: a largura é salva em `storageKey`.
 */
@Directive({
    selector: 'p-splitter[appPixelSplitter]',
    exportAs: 'pixelSplitter',
    host: { '(mousedown)': 'preventNativeDrag($event)' }
})
export class PixelSplitter implements OnInit {
    /** Chave no `localStorage` da largura do primeiro painel (px). */
    readonly storageKey = input.required<string>({ alias: 'appPixelSplitter' });
    /** Chave do `stateKey` antigo (%), migrada na primeira vez. */
    readonly legacyKey = input<string | null>(null);
    readonly firstDefault = input(260);
    readonly firstMin = input(200);
    readonly firstMax = input(Infinity);
    readonly secondMin = input(480);

    private readonly splitter = inject(Splitter);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly width = signal(0);
    private readonly wanted = signal<number | null>(null);
    private dragging = false;

    /** Largura aplicada ao primeiro painel (px), já dentro dos limites; para o `aria-valuenow`. */
    readonly firstPx = computed(() => this.clamp(this.wanted() ?? this.firstDefault(), this.width() || window.innerWidth));

    constructor() {
        // Depois do primeiro desenho a largura real do splitter é conhecida.
        afterNextRender(() => this.apply());

        const observer = new ResizeObserver(() => {
            this.width.set(this.host.clientWidth);

            if (!this.dragging) {
                this.apply();
            }
        });
        const start = this.splitter.onResizeStart.subscribe(() => (this.dragging = true));
        const end = this.splitter.onResizeEnd.subscribe(({ sizes }) => {
            this.dragging = false;

            const total = this.host.clientWidth;

            if (total) {
                // O PrimeNG ignora o movimento que passaria do mínimo: o fim do arraste "encaixa" no limite.
                this.wanted.set(this.clamp((Number(sizes[0]) / 100) * total, total));
                this.save();
                this.apply();
            }
        });

        observer.observe(this.host);
        inject(DestroyRef).onDestroy(() => {
            observer.disconnect();
            start.unsubscribe();
            end.unsubscribe();
        });
    }

    /**
     * O Chromium decide o que arrastar no primeiro movimento, no ponto onde o botão foi pressionado.
     * Ao aumentar o primeiro painel, esse ponto passa a ficar sobre o conteúdo dele (ex.: um item
     * arrastável da árvore), começa um drag-and-drop nativo e o arraste do divisor é cancelado.
     */
    protected preventNativeDrag(event: MouseEvent): void {
        if (event.target instanceof Element && event.target.closest('.p-splitter-gutter')?.parentElement === this.host) {
            event.preventDefault();
        }
    }

    /** Roda antes do `ngAfterViewInit` do splitter: o primeiro desenho já sai na largura salva (sem 50/50). */
    ngOnInit(): void {
        let px = readNumber(this.storageKey());
        const legacy = this.legacyKey();

        if (px === null && legacy) {
            const percent = readLegacyPercent(legacy);

            if (percent !== null) {
                px = Math.round((percent / 100) * (this.host.clientWidth || window.innerWidth));
            }
        }

        this.wanted.set(px);
        // Valor inicial lido pelo `ngAfterViewInit` do splitter (os painéis ainda não existem).
        this.splitter.panelSizes = this.percents(this.host.clientWidth || window.innerWidth);
    }

    /** Converte a largura em px para os % do PrimeNG e atualiza também os mínimos do arraste. */
    private apply(): void {
        const total = this.host.clientWidth;

        if (!total) {
            return;
        }

        this.width.set(total);
        this.splitter.minSizes = [];
        this.splitter.panelSizes = this.percents(total);
        this.applyLimits();
    }

    /**
     * Limites em px direto nos painéis (estilo inline, acima do `min-w-0` das classes). O máximo do
     * primeiro também desconta o mínimo do segundo e o divisor.
     */
    private applyLimits(): void {
        const [first, second] = [...this.host.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.classList.contains('p-splitterpanel'));

        if (!first || !second) {
            return;
        }

        const gutter = this.splitter.gutterSize;
        const reserved = this.secondMin() + gutter;

        first.style.minWidth = `${this.firstMin()}px`;
        first.style.maxWidth = Number.isFinite(this.firstMax()) ? `max(${this.firstMin()}px, min(${this.firstMax()}px, calc(100% - ${reserved}px)))` : `max(${this.firstMin()}px, calc(100% - ${reserved}px))`;
        second.style.minWidth = `min(${this.secondMin()}px, calc(100% - ${this.firstMin() + gutter}px))`;
    }

    private percents(total: number): number[] {
        // O PrimeNG desconta o divisor de cada painel (`calc(X% - gutter)`) e o `flex-grow` devolve metade a cada um:
        // somar meio divisor deixa o painel com os px exatos.
        const first = ((this.clamp(this.wanted() ?? this.firstDefault(), total) + this.splitter.gutterSize / 2) / total) * 100;

        return [first, 100 - first];
    }

    /** Dentro de `firstMin`…`firstMax`, sem tirar do segundo painel menos que `secondMin`. */
    private clamp(px: number, total: number): number {
        const max = Math.min(this.firstMax(), total - this.secondMin());

        return Math.round(Math.max(this.firstMin(), Math.min(px, max)));
    }

    private save(): void {
        try {
            localStorage.setItem(this.storageKey(), JSON.stringify(this.wanted()));
        } catch {
            // Sem armazenamento: a largura vale só nesta sessão.
        }
    }
}
