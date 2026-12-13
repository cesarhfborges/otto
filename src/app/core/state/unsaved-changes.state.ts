import { inject, Injectable } from '@angular/core';
import type { EntityId } from '@shared/models';
import { ConfirmState } from './confirm.state';
import { draftKey, RequestDraftsState } from './request-drafts.state';
import { TabsState } from './tabs.state';

/** Requisições afetadas: todas (sair do app, trocar de workspace) ou as de uma coleção. */
export type UnsavedScope = 'all' | { collectionId: EntityId };

/** `verb` completa os botões e a pergunta: "Discard and Quit", "Quit and discard them?". */
export interface DiscardAction {
    verb: string;
}

/**
 * Pergunta o que fazer com as requisições não salvas antes de uma ação que as tira de cena
 * (sair do app, trocar ou remover o workspace, remover uma coleção): **Save All**, **Discard**
 * ou **Cancel**. Retorna `true` quando a ação pode seguir.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedChangesState {
    private readonly confirm = inject(ConfirmState);
    private readonly drafts = inject(RequestDraftsState);
    private readonly tabs = inject(TabsState);

    async confirmDiscard(scope: UnsavedScope, { verb }: DiscardAction): Promise<boolean> {
        const dirty = this.dirtyKeys(scope);

        if (!dirty.length) {
            return true;
        }

        const answer = await this.confirm.choose({
            header: 'Unsaved Changes',
            message: `${this.describe(dirty)}. ${verb} and discard them?`,
            acceptLabel: 'Save All',
            acceptIcon: 'pi pi-save',
            alternativeLabel: `Discard and ${verb}`,
            severity: 'warn'
        });

        if (answer === 'alternative') {
            return true;
        }

        if (answer === 'cancel') {
            return false;
        }

        const failures = await this.saveAll(dirty);

        if (!failures.length) {
            return true;
        }

        // Algumas não puderam ser gravadas: mostra o motivo e deixa descartar o resto ou desistir.
        return this.confirm.ask({
            header: 'Some Requests Were Not Saved',
            message: `${this.describe(failures.map(({ key }) => key))}. ${verb} and discard them?`,
            detail: failures.map(({ path, reason }) => `${path}: ${reason}`).join('\n'),
            acceptLabel: `Discard and ${verb}`,
            severity: 'warn'
        });
    }

    /** Esquece os rascunhos (já salvos ou descartados) depois que a ação aconteceu. */
    forget(scope: UnsavedScope): void {
        if (scope === 'all') {
            this.drafts.forgetAll();
        } else {
            this.drafts.forgetCollection(scope.collectionId);
        }
    }

    private dirtyKeys(scope: UnsavedScope): string[] {
        return scope === 'all' ? [...this.drafts.dirtyKeys()] : this.drafts.dirtyIn(scope.collectionId);
    }

    private async saveAll(keys: readonly string[]): Promise<Array<{ key: string; path: string; reason: string }>> {
        const failures: Array<{ key: string; path: string; reason: string }> = [];

        for (const key of keys) {
            const separator = key.indexOf(':');
            const collectionId = key.slice(0, separator);
            const path = key.slice(separator + 1);

            try {
                if (!(await this.drafts.save(collectionId, path))) {
                    failures.push({ key, path, reason: 'not saved (changed on disk)' });
                }
            } catch (error) {
                failures.push({ key, path, reason: error instanceof Error ? error.message : String(error) });
            }
        }

        return failures;
    }

    /** `"A" has unsaved changes` ou `3 requests have unsaved changes: "A", "B", "C"`, pelos títulos das abas. */
    private describe(keys: readonly string[]): string {
        const wanted = new Set(keys);
        const titles = this.tabs
            .tabs()
            .filter((tab) => tab.kind === 'request' && tab.collectionId && tab.resourceRef && wanted.has(draftKey(tab.collectionId, tab.resourceRef)))
            .map((tab) => `"${tab.title}"`);

        if (titles.length === 1 && keys.length === 1) {
            return `${titles[0]} has unsaved changes`;
        }

        return `${keys.length} requests have unsaved changes${titles.length ? `: ${titles.join(', ')}` : ''}`;
    }
}
