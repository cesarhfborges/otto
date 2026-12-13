import type { KeyValue } from '../models/common';

/** `{{…}}` fica como está (um `+` ou `%` numa expressão não é codificação da URL). */
const decode = (text: string): string => {
    if (text.includes('{{')) {
        return text;
    }

    try {
        return decodeURIComponent(text.replace(/\+/g, ' '));
    } catch {
        return text;
    }
};

/**
 * Query montada pelos params habilitados, como fica após a URL no envio (`?a=1&b=2`, ou
 * `&a=1` se a URL já tem `?`). Só para exibição: valores sem codificar, `{{variáveis}}` legíveis.
 */
export function querySuffix(url: string, params: readonly KeyValue[]): string {
    const pairs = params.filter((param) => param.enabled && param.key.trim()).map(({ key, value }) => `${key.trim()}=${value}`);

    if (!pairs.length) {
        return '';
    }

    const base = url.split('#')[0] ?? '';
    const separator = !base.includes('?') ? '?' : base.endsWith('?') || base.endsWith('&') ? '' : '&';

    return `${separator}${pairs.join('&')}`;
}

/** Separa a query da URL em params habilitados (a URL volta sem ela, mantendo o fragmento). */
export function extractQuery(url: string): { url: string; params: KeyValue[] } {
    const hashStart = url.indexOf('#');
    const [beforeHash, hash] = hashStart >= 0 ? [url.slice(0, hashStart), url.slice(hashStart)] : [url, ''];
    const queryStart = beforeHash.indexOf('?');

    if (queryStart < 0) {
        return { url, params: [] };
    }

    const params = beforeHash
        .slice(queryStart + 1)
        .split('&')
        .filter(Boolean)
        .map((pair) => {
            const [key = '', ...rest] = pair.split('=');

            return { key: decode(key), value: decode(rest.join('=')), enabled: true };
        });

    return { url: `${beforeHash.slice(0, queryStart)}${hash}`, params };
}

const enabledParams = (params: readonly KeyValue[]): KeyValue[] => params.filter((param) => param.enabled && param.key.trim());

/** URL completa, como aparece no campo editável: a URL do arquivo seguida da query dos params habilitados. */
export function urlWithQuery(url: string, params: readonly KeyValue[]): string {
    const hashStart = url.indexOf('#');
    const [beforeHash, hash] = hashStart >= 0 ? [url.slice(0, hashStart), url.slice(hashStart)] : [url, ''];

    return `${beforeHash}${querySuffix(beforeHash, params)}${hash}`;
}

/** O texto digitado no campo da URL corresponde a esta URL e a estes params habilitados (mesma ordem)? */
export function urlMatches(text: string, url: string, params: readonly KeyValue[]): boolean {
    const typed = extractQuery(text);
    const current = enabledParams(params);

    return typed.url === url && typed.params.length === current.length && typed.params.every((param, index) => param.key === current[index]!.key && param.value === current[index]!.value);
}

/**
 * Params depois de editar a query na URL: os habilitados passam a ser os da URL, na ordem,
 * reaproveitando as linhas existentes (descrição e demais campos ficam); linhas desabilitadas
 * ou sem nome continuam onde estavam; params a mais na URL entram no fim.
 */
export function mergeQueryParams<T extends KeyValue>(existing: readonly T[], fromUrl: readonly KeyValue[]): Array<T | KeyValue> {
    const result: Array<T | KeyValue> = [];
    let next = 0;

    for (const param of existing) {
        if (!param.enabled || !param.key.trim()) {
            result.push(param);
        } else if (next < fromUrl.length) {
            const { key, value } = fromUrl[next++]!;

            result.push({ ...param, key, value });
        }
    }

    return [...result, ...fromUrl.slice(next)];
}
