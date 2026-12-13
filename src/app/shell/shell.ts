import { NgTemplateOutlet } from '@angular/common';
import { Component, effect, inject, untracked } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ipcErrorMessage } from '../core/bridge/ipc-error';
import { registerAppCommands } from '../core/keyboard/app-commands';
import { CollectionsState } from '../core/state/collections.state';
import { UiState } from '../core/state/ui.state';
import { WorkspacesState } from '../core/state/workspaces.state';
import { RequestDraftsState } from '../core/state/request-drafts.state';
import { CollectionsSidebar } from '../features/collections/collections-sidebar';
import { NewCollectionDialog } from '../features/collections/new-collection-dialog';
import { NewFolderDialog } from '../features/collections/new-folder-dialog';
import { NewRequestDialog } from '../features/collections/new-request-dialog';
import { ImportCollectionDialog } from '../features/collections/import-collection-dialog';
import { RemoveCollectionDialog } from '../features/collections/remove-collection-dialog';
import { ImportWorkspaceDialog } from '../features/workspace/import-workspace-dialog';
import { NewWorkspaceDialog } from '../features/workspace/new-workspace-dialog';
import { ShortcutsDialog } from '../features/settings/shortcuts-dialog';
import { CommandPalette } from '../features/palette/command-palette';
import { ResponseRefDialog } from '../features/request/response-ref-dialog';
import { ResponseRefBuilderState } from '../core/state/response-ref-builder.state';
import { ContextHeader } from './context-header';
import { StatusBar } from './status-bar';
import { TabHost } from './tab-host';
import { TabStrip } from './tab-strip';
import { TitleBar } from './title-bar';
import { SplitterModule } from 'primeng/splitter';
import type { SplitterPassThrough } from 'primeng/types/splitter';
import { PixelSplitter } from '../shared/pixel-splitter.directive';

/** Largura da barra lateral (px) e o mínimo da área principal ao lado dela. */
const SIDEBAR_WIDTH = { default: 280, min: 200, max: 800, contentMin: 500 } as const;

/**
 * Layout principal (estilo Bruno): barra de título, coleções à esquerda e, à
 * direita, cabeçalho do contexto + abas + conteúdo; barra de status no rodapé.
 */
@Component({
    selector: 'app-shell',
    imports: [
        TitleBar,
        CommandPalette,
        ResponseRefDialog,
        CollectionsSidebar,
        ContextHeader,
        TabStrip,
        PixelSplitter,
        TabHost,
        StatusBar,
        NewCollectionDialog,
        NewRequestDialog,
        NewFolderDialog,
        NewWorkspaceDialog,
        ImportWorkspaceDialog,
        ImportCollectionDialog,
        RemoveCollectionDialog,
        ShortcutsDialog,
        ToastModule,
        SplitterModule,
        NgTemplateOutlet
    ],
    providers: [MessageService],
    template: `
        <app-title-bar />
        <!-- Barra lateral redimensionável; oculta, o conteúdo ocupa tudo (o splitter sempre tem 2 painéis). -->
        @if (ui.sidebarVisible()) {
            <!--
                O <main> envolve o splitter: o divisor entre a barra lateral e o conteúdo precisa estar
                dentro de um landmark (axe "region"), e um <header> interno não vira banner.
            -->
            <main id="main-content" class="flex min-h-0 flex-1">
                <!-- Largura da barra lateral em px (mantida ao redimensionar a janela): ver PixelSplitter. -->
                <p-splitter
                    #sidebarSplitter="pixelSplitter"
                    [appPixelSplitter]="sidebarWidthKey"
                    [legacyKey]="sidebarLegacyKey"
                    [firstDefault]="sidebarWidth.default"
                    [firstMin]="sidebarWidth.min"
                    [firstMax]="sidebarWidth.max"
                    [secondMin]="sidebarWidth.contentMin"
                    [pt]="sidebarSplitterPt(sidebarSplitter.firstPx())"
                    class="main-splitter min-h-0 min-w-0 flex-1"
                    styleClass="h-full !rounded-none !border-0 !bg-transparent [&>.p-splitterpanel]:min-h-0 [&>.p-splitterpanel]:min-w-0 [&>.p-splitterpanel]:overflow-hidden"
                >
                    <ng-template #panel>
                        <app-collections-sidebar class="h-full w-full border-r-0!" />
                    </ng-template>
                    <ng-template #panel>
                        <ng-container *ngTemplateOutlet="mainContent" />
                    </ng-template>
                </p-splitter>
            </main>
        } @else {
            <main id="main-content" class="flex min-h-0 flex-1">
                <ng-container *ngTemplateOutlet="mainContent" />
            </main>
        }

        <ng-template #mainContent>
            <div class="flex h-full min-w-0 flex-1 flex-col bg-surface-0 dark:bg-surface-950">
                <app-context-header />
                <app-tab-strip />
                <app-tab-host />
            </div>
        </ng-template>
        <app-status-bar />

        <app-new-collection-dialog />
        <app-new-request-dialog />
        <app-new-folder-dialog />
        <app-new-workspace-dialog />
        <app-import-workspace-dialog />
        <app-import-collection-dialog />
        <app-remove-collection-dialog />
        <app-shortcuts-dialog />
        @defer (when ui.commandPalette()) {
            <app-command-palette />
        }
        @defer (when refBuilder.pending()) {
            <app-response-ref-dialog />
        }
        <!-- Embaixo, acima da barra de status: em cima cobriria o seletor de ambiente e os botões da barra superior. -->
        <p-toast position="bottom-right" [style]="{ bottom: '2.5rem' }" />
    `,
    host: {
        class: 'flex h-screen flex-col text-color'
    },
    styles: `
        //::ng-deep {
        //    .main-splitter {
        //        > .p-splitter-gutter {
        //            //background: var(--p-primary-color);
        //            background: var(--p-primary-color);
        //        }
        //    }
        //}
    `
})
export class Shell {
    protected readonly ui = inject(UiState);
    protected readonly refBuilder = inject(ResponseRefBuilderState);

    protected readonly sidebarWidthKey = 'otto.sidebar.width';
    /** Tamanho em % salvo antes (`stateKey` do PrimeNG), convertido para px na primeira abertura. */
    protected readonly sidebarLegacyKey = 'otto.splitter.sidebar';
    protected readonly sidebarWidth = SIDEBAR_WIDTH;
    /**
     * O PrimeNG põe `role="separator"` no divisor e o foco/teclado no puxador interno, que só
     * recebe `aria-valuenow` durante o arraste (axe). O puxador vira o separador acessível, com a
     * largura da barra lateral em px.
     */
    protected sidebarSplitterPt(width: number): SplitterPassThrough {
        return {
            panel: {},
            gutter: { role: 'none' },
            gutterHandle: {
                role: 'separator',
                'aria-label': 'Resize sidebar',
                'aria-orientation': 'vertical',
                'aria-valuemin': SIDEBAR_WIDTH.min,
                'aria-valuemax': Math.max(SIDEBAR_WIDTH.min, width, Math.min(SIDEBAR_WIDTH.max, window.innerWidth - SIDEBAR_WIDTH.contentMin)),
                'aria-valuenow': width,
                'aria-valuetext': `${width} pixels`
            }
        };
    }

    private readonly collections = inject(CollectionsState);
    private readonly messages = inject(MessageService);
    private readonly workspaces = inject(WorkspacesState);

    constructor() {
        // Também registra a confirmação ao fechar abas com alterações não salvas.
        inject(RequestDraftsState);
        void this.workspaces.load();

        // Atalhos de teclado, menu nativo e tray (ver `core/keyboard`).
        registerAppCommands();

        // Falhas de abrir/criar coleções (pasta inválida, sem permissão...) viram notificações.
        // Coleções do workspace que não existem neste computador (ex.: workspace compartilhado via Git).
        effect(() => {
            for (const { path, error } of this.workspaces.failed()) {
                this.messages.add({ severity: 'warn', summary: 'Collection not available', detail: `${path}: ${error}`, life: 8000 });
            }
        });

        // Pasta do workspace ativo apagada/movida: pergunta se remove da lista ou recria.
        effect(() => {
            const missing = this.workspaces.missingActive();

            if (missing) {
                untracked(() => void this.workspaces.resolveMissing(missing).catch((error: unknown) => this.messages.add({ severity: 'error', summary: 'Could not fix the workspace', detail: ipcErrorMessage(error), life: 6000 })));
            }
        });

        effect(() => {
            const error = this.collections.error();

            if (error) {
                this.messages.add({ severity: 'error', summary: 'Collection error', detail: error, life: 6000 });
                this.collections.clearError();
            }
        });
    }
}
