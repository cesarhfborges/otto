import { inject, Injectable } from '@angular/core';
import { AppInfoGateway } from '../ports';
import { UnsavedChangesState } from './unsaved-changes.state';

/**
 * Responde aos pedidos de saída do app (File → Quit, Ctrl+Q, tray, fechar sem bandeja):
 * com requisições não salvas, pergunta se salva, descarta ou cancela. Fechar para a bandeja não passa aqui.
 */
@Injectable({ providedIn: 'root' })
export class QuitGuardState {
    private readonly app = inject(AppInfoGateway);
    private readonly unsaved = inject(UnsavedChangesState);
    private asking = false;

    constructor() {
        this.app.onQuitRequested(() => void this.handle());
    }

    private async handle(): Promise<void> {
        // Pedidos repetidos (Ctrl+Q de novo) enquanto o aviso está aberto são ignorados.
        if (this.asking) {
            return;
        }

        this.asking = true;

        try {
            if (await this.unsaved.confirmDiscard('all', { verb: 'Quit' })) {
                await this.app.confirmQuit();
            }
        } finally {
            this.asking = false;
        }
    }
}
