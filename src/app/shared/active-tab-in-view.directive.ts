import { afterNextRender, DestroyRef, Directive, effect, ElementRef, inject } from '@angular/core';
import { TabList } from 'primeng/tabs';

/**
 * Mantém a aba ativa visível numa `p-tablist` com rolagem (`p-tabs scrollable`). O PrimeNG 21
 * não rola até a aba ativa: com a barra estreita, ou quando o painel fica oculto e volta (troca
 * de aba do editor, que zera a rolagem), o conteúdo mostrado não corresponde a nenhuma aba
 * visível. Aqui, a cada troca de valor e mudança de tamanho da barra, a aba ativa entra na área
 * visível e as setas são recalculadas. A aba é achada pelo ARIA: no build de produção o
 * `data-pc-name` sai minificado (por isso o indicador do próprio PrimeNG não aparece).
 */
@Directive({ selector: 'p-tablist[appActiveTabInView]' })
export class ActiveTabInView {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly tabList = inject(TabList);

    constructor() {
        const observer = new ResizeObserver(() => this.reveal());

        afterNextRender(() => observer.observe(this.host));
        inject(DestroyRef).onDestroy(() => observer.disconnect());

        effect(() => {
            this.tabList.pcTabs.value();
            // Depois da renderização que marca a nova aba como ativa.
            setTimeout(() => this.reveal());
        });
    }

    private reveal(): void {
        const content = this.host.querySelector<HTMLElement>('.p-tablist-content');
        const active = content?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');

        // Oculta (painel inativo): nada a medir agora; o ResizeObserver chama de novo ao reaparecer.
        if (!content || !active || !content.clientWidth) {
            return;
        }

        // Folga para as setas de navegação, que ficam por cima das pontas da área rolável.
        const arrow = this.host.querySelector<HTMLElement>('.p-tablist-nav-button')?.offsetWidth ?? 0;
        const left = active.offsetLeft - arrow;
        const right = active.offsetLeft + active.offsetWidth + arrow;

        if (left < content.scrollLeft) {
            content.scrollLeft = Math.max(0, left);
        } else if (right > content.scrollLeft + content.clientWidth) {
            content.scrollLeft = right - content.clientWidth;
        }

        if (this.tabList.showNavigators()) {
            this.tabList.updateButtonState();
        }
    }
}
