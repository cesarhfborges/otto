import { computed, inject, Injectable, signal } from '@angular/core';
import type { EntityId, RequestDefinition, TabState } from '@shared/models';
import { CollectionFilesGateway } from '../ports';
import { ConfirmState } from './confirm.state';
import { TabsState } from './tabs.state';

interface DraftEntry {
    /** Base de comparação do rascunho: a versão aberta ou a última gravada pelo app. */
    saved: RequestDefinition;
    /** Versão em edição (pode ser igual à salva). */
    draft: RequestDefinition;
    /** Último conteúdo conhecido do arquivo, como o main o lê (normalizado). */
    disk: RequestDefinition;
    /** Versão alterada por fora (Git, editor) enquanto havia edições locais; espera decisão do usuário. */
    external: RequestDefinition | null;
}

export const draftKey = (collectionId: EntityId, path: string): string => `${collectionId}:${path}`;

const same = (a: RequestDefinition, b: RequestDefinition): boolean => JSON.stringify(a) === JSON.stringify(b);

const splitKey = (key: string): { collectionId: EntityId; path: string } => {
    const separator = key.indexOf(':');

    return { collectionId: key.slice(0, separator), path: key.slice(separator + 1) };
};

/**
 * Rascunhos das requisições abertas. Ficam fora do componente para sobreviverem à
 * troca de abas; gravar (Ctrl+S) escreve o arquivo da coleção. Fechar uma aba com
 * alterações pede confirmação, e gravar por cima de uma mudança feita fora do app também.
 */
@Injectable({ providedIn: 'root' })
export class RequestDraftsState {
    private readonly files = inject(CollectionFilesGateway);
    private readonly confirm = inject(ConfirmState);
    private readonly tabs = inject(TabsState);
    private readonly entries = signal<ReadonlyMap<string, DraftEntry>>(new Map());
    /** Gravações em andamento, por chave: uma por vez, e o eco do watcher é ignorado enquanto duram. */
    private readonly saving = new Map<string, Promise<void>>();

    /** Chaves (`coleção:arquivo`) com alterações não salvas. */
    readonly dirtyKeys = computed(() => new Set([...this.entries()].filter(([, entry]) => !same(entry.saved, entry.draft)).map(([key]) => key)));
    readonly anyDirty = computed(() => this.dirtyKeys().size > 0);
    /** Chaves cujo arquivo mudou fora do app com edições locais pendentes. */
    readonly conflictKeys = computed(() => new Set([...this.entries()].filter(([, entry]) => entry.external).map(([key]) => key)));

    constructor() {
        this.tabs.setCloseGuard((tab) => this.confirmClose(tab));
    }

    draft(key: string): RequestDefinition | null {
        return this.entries().get(key)?.draft ?? null;
    }

    isDirty(key: string): boolean {
        return this.dirtyKeys().has(key);
    }

    hasConflict(key: string): boolean {
        return this.conflictKeys().has(key);
    }

    /** Chaves sujas de uma coleção, opcionalmente só as de um arquivo ou pasta. */
    dirtyIn(collectionId: EntityId, path?: string): string[] {
        const prefix = path === undefined ? null : draftKey(collectionId, path);

        return [...this.dirtyKeys()].filter((key) => (prefix ? key === prefix || key.startsWith(`${prefix}/`) : splitKey(key).collectionId === collectionId));
    }

    /**
     * Conteúdo lido do disco (abertura ou mudança externa). Sem alterações locais o
     * rascunho acompanha o disco. Com alterações, elas são mantidas e uma versão do
     * disco diferente da conhecida fica pendente em `external` (aviso na RequestView).
     */
    loaded(key: string, fromDisk: RequestDefinition): void {
        // O watcher relê o arquivo que o próprio app está gravando: `save` atualiza tudo no fim.
        if (this.saving.has(key)) {
            return;
        }

        const current = this.entries().get(key);

        if (!current || same(current.saved, current.draft)) {
            this.set(key, { saved: fromDisk, draft: fromDisk, disk: fromDisk, external: null });
        } else if (same(fromDisk, current.disk)) {
            // Nada mudou no arquivo (eco de uma gravação ou árvore relida por outro motivo).
        } else if (same(fromDisk, current.draft)) {
            // O disco chegou ao mesmo conteúdo das edições locais: não há mais o que salvar.
            this.set(key, { saved: fromDisk, draft: fromDisk, disk: fromDisk, external: null });
        } else {
            this.set(key, { ...current, external: fromDisk });
        }
    }

    update(key: string, change: (draft: RequestDefinition) => RequestDefinition): void {
        const current = this.entries().get(key);

        if (current) {
            this.set(key, { ...current, draft: change(current.draft) });
        }
    }

    /** Adota a versão do disco e descarta as edições locais. */
    reloadFromDisk(key: string): void {
        const current = this.entries().get(key);

        if (current?.external) {
            this.set(key, { saved: current.external, draft: current.external, disk: current.external, external: null });
        }
    }

    /** Mantém as edições locais; o próximo Ctrl+S grava por cima da versão do disco sem perguntar de novo. */
    keepLocal(key: string): void {
        const current = this.entries().get(key);

        if (current?.external) {
            this.set(key, { ...current, saved: current.external, disk: current.external, external: null });
        }
    }

    /**
     * Grava o rascunho. Relê o arquivo antes: se ele mudou fora do app, pergunta se deve
     * sobrescrever. Retorna `false` quando o usuário desiste.
     */
    async save(collectionId: EntityId, path: string): Promise<boolean> {
        const key = draftKey(collectionId, path);

        // Ctrl+S repetido ou Save All durante um Save: espera a gravação anterior e reavalia.
        while (this.saving.has(key)) {
            await this.saving.get(key)?.catch(() => undefined);
        }

        const current = this.entries().get(key);

        if (!current || same(current.saved, current.draft)) {
            return true;
        }

        let resolveSaving!: () => void;
        const done = new Promise<void>((resolve) => (resolveSaving = resolve));

        this.saving.set(key, done);

        try {
            const onDisk = await this.readOrNull(collectionId, path);
            const external = current.external ?? (onDisk && !same(onDisk, current.disk) && !same(onDisk, current.draft) ? onDisk : null);

            if (external) {
                this.set(key, { ...(this.entries().get(key) ?? current), external });

                if (!(await this.confirmOverwrite(path))) {
                    return false;
                }
            }

            const written = this.entries().get(key)?.draft ?? current.draft;

            await this.files.saveRequest(collectionId, path, written);
            const stored = (await this.readOrNull(collectionId, path)) ?? written;

            // Edições feitas durante a gravação continuam pendentes.
            this.set(key, { saved: written, draft: this.entries().get(key)?.draft ?? written, disk: stored, external: null });

            return true;
        } finally {
            this.saving.delete(key);
            resolveSaving();
        }
    }

    /** Salva a requisição da aba indicada (atalho Ctrl+S / menu File → Save). */
    async saveTab(tab: TabState | null): Promise<void> {
        if (tab?.kind === 'request' && tab.collectionId && tab.resourceRef) {
            await this.save(tab.collectionId, tab.resourceRef);
        }
    }

    /** Salva todas as requisições com alterações; falhas são reunidas num único erro no fim. */
    async saveAll(): Promise<void> {
        const failures: string[] = [];

        for (const key of this.dirtyKeys()) {
            const { collectionId, path } = splitKey(key);

            try {
                if (!(await this.save(collectionId, path))) {
                    failures.push(`${path}: not saved (changed on disk)`);
                }
            } catch (error) {
                failures.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
            }
        }

        if (failures.length) {
            throw new Error(failures.join('\n'));
        }
    }

    /** Aplica uma mudança já gravada no disco (ex.: nova ordem) à versão salva, ao rascunho e à do disco. */
    patch(key: string, change: (request: RequestDefinition) => RequestDefinition): void {
        const current = this.entries().get(key);

        if (current) {
            this.set(key, { saved: change(current.saved), draft: change(current.draft), disk: change(current.disk), external: current.external && change(current.external) });
        }
    }

    /** Acompanha um arquivo ou pasta movido: os rascunhos passam para os novos caminhos. */
    relocate(collectionId: EntityId, from: string, to: string): void {
        const prefix = draftKey(collectionId, from);

        this.entries.update((map) => new Map([...map].map(([key, entry]) => [key === prefix || key.startsWith(`${prefix}/`) ? draftKey(collectionId, to) + key.slice(prefix.length) : key, entry])));
    }

    discard(key: string): void {
        const current = this.entries().get(key);

        if (current) {
            this.set(key, { ...current, draft: current.saved, external: null });
        }
    }

    /** Esquece os rascunhos de um arquivo ou pasta (ex.: depois de excluí-los). */
    forget(collectionId: EntityId, path: string): void {
        const prefix = draftKey(collectionId, path);

        this.entries.update((map) => new Map([...map].filter(([key]) => key !== prefix && !key.startsWith(`${prefix}/`))));
    }

    /** Esquece os rascunhos de uma coleção (ex.: depois de removê-la do workspace). */
    forgetCollection(collectionId: EntityId): void {
        this.entries.update((map) => new Map([...map].filter(([key]) => splitKey(key).collectionId !== collectionId)));
    }

    /** Esquece todos os rascunhos (ex.: ao trocar de workspace). */
    forgetAll(): void {
        this.entries.set(new Map());
    }

    private async confirmClose(tab: TabState): Promise<boolean> {
        if (tab.kind !== 'request' || !tab.collectionId || !tab.resourceRef) {
            return true;
        }

        const key = draftKey(tab.collectionId, tab.resourceRef);

        if (this.isDirty(key)) {
            const discard = await this.confirm.ask({ header: 'Unsaved Changes', message: `"${tab.title}" has unsaved changes. Close it and discard them?`, acceptLabel: 'Discard and Close', severity: 'warn' });

            if (!discard) {
                return false;
            }
        }

        this.entries.update((map) => {
            const next = new Map(map);

            next.delete(key);

            return next;
        });

        return true;
    }

    private confirmOverwrite(path: string): Promise<boolean> {
        const name = path.split('/').pop() ?? path;

        return this.confirm.ask({
            header: 'Changed on Disk',
            message: `"${name}" was changed outside Otto since you opened it. Overwrite the version on disk with your changes?`,
            detail: 'The changes made outside Otto will be lost.',
            acceptLabel: 'Overwrite',
            acceptIcon: 'pi pi-save',
            severity: 'warn'
        });
    }

    private async readOrNull(collectionId: EntityId, path: string): Promise<RequestDefinition | null> {
        try {
            return await this.files.readRequest(collectionId, path);
        } catch {
            return null;
        }
    }

    private set(key: string, entry: DraftEntry): void {
        this.entries.update((map) => new Map(map).set(key, entry));
    }
}
