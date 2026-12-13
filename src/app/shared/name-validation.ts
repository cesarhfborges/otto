import type { AbstractControl, ValidatorFn } from '@angular/forms';

/** Nome de pasta (também a de uma coleção nova): não começa com `.` nem contém `/` ou `\`. */
export const FOLDER_NAME_PATTERN = /^[^./\\][^/\\]*$/;
export const FOLDER_NAME_RULE = 'Cannot contain "/" or "\\" or start with ".".';

/** Como `Validators.required`, mas também recusa um nome só com espaços (o app grava o nome sem eles). */
export const notBlank: ValidatorFn = (control) => (typeof control.value === 'string' && !control.value.trim() ? { required: true } : null);

/**
 * Mensagem do erro de um campo de nome, depois que o usuário digitou nele ou tentou criar
 * (`markAsDirty` no submit). `rule` explica o padrão aceito (erro `pattern`).
 */
export function nameError(control: AbstractControl, rule = FOLDER_NAME_RULE): string | null {
    const errors = control.dirty ? control.errors : null;

    if (!errors) {
        return null;
    }

    if (errors['required']) {
        return 'Enter a name.';
    }

    if (errors['maxlength']) {
        return `Use at most ${errors['maxlength'].requiredLength} characters.`;
    }

    return errors['pattern'] ? rule : 'This name is not valid.';
}

/** Tentativa de criar com o campo inválido: mostra o erro e devolve o foco ao campo. */
export function revealNameError(control: AbstractControl, inputId: string): void {
    control.markAsDirty();
    document.getElementById(inputId)?.focus();
}
