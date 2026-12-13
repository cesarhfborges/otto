import { COLLECTION_FORMAT_VERSION, newRequestId, type CollectionManifest, type KeyValue, type RequestDefinition, type RequestScripts } from '../../../shared/models';
import type { FolderMetadata, ICollectionFormat } from '../../core/contracts';
import { parseCollectionAuth, parseCollectionAvatar, parseCookies, parseKeyValues, parseOpenApiConfig, parseRequestAuth, parseRequestDefinition, parseScripts, requireInteger, requireRecord, requireString } from '../../core/validation';
import { parseYaml, toYaml } from '../yaml';

const MANIFEST_FILE = 'otto.yaml';

/**
 * Avatar do `otto.yaml` (só aparência): um valor inválido, editado à mão, é ignorado e o avatar volta ao
 * automático, em vez de impedir a coleção inteira de abrir.
 */
function parseAvatarLeniently(raw: unknown): Pick<CollectionManifest, 'avatar'> {
    if (raw === undefined || raw === null) {
        return {};
    }

    try {
        return { avatar: parseCollectionAvatar(raw) };
    } catch {
        return {};
    }
}

const REQUEST_EXTENSION = '.yaml';
/** Começa com `_`, que o `slugify` nunca gera: não colide com arquivos de requisição criados pelo app. */
const FOLDER_FILE = '_folder.yaml';

/** Só grava `enabled` quando for `false`, deixando os arquivos enxutos. */
const compactKeyValues = (items: KeyValue[]) => items.map(({ key, value, enabled, description }) => ({ key, value, ...(!enabled && { enabled }), ...(description && { description }) }));

/** Só os scripts com conteúdo; `undefined` quando não há nenhum. */
const compactScripts = (scripts: RequestScripts | undefined): RequestScripts | undefined => {
    const preRequest = scripts?.preRequest?.trim() ? scripts.preRequest : undefined;
    const postResponse = scripts?.postResponse?.trim() ? scripts.postResponse : undefined;

    return preRequest || postResponse ? { ...(preRequest && { preRequest }), ...(postResponse && { postResponse }) } : undefined;
};

/**
 * Formato YAML legível e amigável a diffs: chaves em ordem fixa e campos com
 * valor padrão omitidos. Uma requisição por arquivo; metadados em `otto.yaml`.
 */
export class YamlCollectionFormat implements ICollectionFormat {
    readonly manifestFile = MANIFEST_FILE;
    readonly folderFile = FOLDER_FILE;

    isRequestFile(fileName: string): boolean {
        return fileName.endsWith(REQUEST_EXTENSION) && fileName !== MANIFEST_FILE && fileName !== FOLDER_FILE && !fileName.startsWith('.');
    }

    parseFolder(content: string): FolderMetadata {
        const folder = requireRecord(parseYaml(content) ?? {}, FOLDER_FILE);

        return {
            seq: folder['seq'] === undefined || folder['seq'] === null ? null : requireInteger(folder['seq'], 'seq', 0),
            // Sem `auth` no arquivo: herda (o padrão das pastas).
            auth: folder['auth'] === undefined || folder['auth'] === null ? { type: 'inherit' } : parseRequestAuth(folder['auth']),
            variables: parseKeyValues(folder['variables'], 'variables'),
            scripts: parseScripts(folder['scripts'], 'scripts')
        };
    }

    serializeFolder(folder: FolderMetadata): string {
        const scripts = compactScripts(folder.scripts);

        return toYaml({
            ...(folder.seq !== null && { seq: folder.seq }),
            ...(folder.auth.type !== 'inherit' && { auth: folder.auth }),
            ...(folder.variables.length && { variables: compactKeyValues(folder.variables) }),
            ...(scripts && { scripts })
        });
    }

    requestFileName(slug: string): string {
        return `${slug}${REQUEST_EXTENSION}`;
    }

    parseManifest(content: string): CollectionManifest {
        const manifest = requireRecord(parseYaml(content) ?? {}, MANIFEST_FILE);
        const version = manifest['version'] === undefined ? 1 : requireInteger(manifest['version'], 'version', 1);

        if (version > COLLECTION_FORMAT_VERSION) {
            throw new Error(`This collection uses format version ${version}, which is newer than this app supports (${COLLECTION_FORMAT_VERSION}). Please update Otto.`);
        }

        return {
            version,
            name: requireString(manifest['name'], 'name', { maxLength: 200 }).trim(),
            description: manifest['description'] === undefined || manifest['description'] === null ? '' : requireString(manifest['description'], 'description', { allowEmpty: true, maxLength: 100_000 }),
            headers: parseKeyValues(manifest['headers'], 'headers'),
            variables: parseKeyValues(manifest['variables'], 'variables'),
            cookies: parseCookies(manifest['cookies'], 'cookies'),
            auth: parseCollectionAuth(manifest['auth']),
            scripts: parseScripts(manifest['scripts'], 'scripts'),
            openapi: manifest['openapi'] === undefined || manifest['openapi'] === null ? null : parseOpenApiConfig(manifest['openapi']),
            ...parseAvatarLeniently(manifest['avatar'])
        };
    }

    serializeManifest(manifest: CollectionManifest): string {
        const scripts = compactScripts(manifest.scripts);

        return toYaml({
            version: manifest.version,
            name: manifest.name,
            ...(manifest.description ? { description: manifest.description } : {}),
            ...(manifest.headers.length ? { headers: compactKeyValues(manifest.headers) } : {}),
            ...(manifest.variables.length ? { variables: compactKeyValues(manifest.variables) } : {}),
            ...(manifest.cookies.length ? { cookies: manifest.cookies.map(({ secure, httpOnly, hostOnly, ...cookie }) => ({ ...cookie, ...(secure && { secure }), ...(httpOnly && { httpOnly }), ...(hostOnly && { hostOnly }) })) } : {}),
            ...(manifest.auth.type !== 'none' && manifest.auth.type !== 'inherit' ? { auth: manifest.auth } : {}),
            ...(scripts ? { scripts } : {}),
            ...(manifest.openapi ? { openapi: manifest.openapi } : {}),
            // Só grava quando há personalização: coleções com o avatar automático não ganham a chave.
            ...(manifest.avatar?.color || manifest.avatar?.icon ? { avatar: manifest.avatar } : {})
        });
    }

    parseRequest(content: string): RequestDefinition {
        return parseRequestDefinition(parseYaml(content));
    }

    serializeRequest(request: RequestDefinition): string {
        const { name, method, url, seq, params, headers, auth, body, docs } = request;
        // Arquivos antigos (sem `id`) ganham um na primeira gravação.
        const document: Record<string, unknown> = { id: request.id ?? newRequestId(), name, method, url };

        if (seq !== null) {
            document['seq'] = seq;
        }

        if (params.length) {
            document['params'] = compactKeyValues(params);
        }

        if (headers.length) {
            document['headers'] = compactKeyValues(headers);
        }

        if (auth.type !== 'none') {
            document['auth'] = auth;
        }

        if (body.type === 'form-urlencoded') {
            document['body'] = { type: body.type, fields: compactKeyValues(body.fields) };
        } else if (body.type === 'multipart-form') {
            // `kind` só é gravado para arquivos (texto é o padrão).
            document['body'] = { type: body.type, fields: body.fields.map((field) => ({ ...compactKeyValues([field])[0], ...(field.kind === 'file' && { kind: 'file' }) })) };
        } else if (body.type !== 'none') {
            document['body'] = body;
        }

        if (request.operation) {
            document['operation'] = request.operation;
        }

        if (docs) {
            document['docs'] = docs;
        }

        const scripts = compactScripts(request.scripts);

        if (scripts) {
            document['scripts'] = scripts;
        }

        if (request.examples?.length) {
            document['examples'] = request.examples.map(({ name, status, headers, body, delayMs }) => ({
                name,
                status,
                ...(headers.length && { headers: compactKeyValues(headers) }),
                ...(delayMs > 0 && { delayMs }),
                ...(body && { body })
            }));
        }

        return toYaml(document);
    }
}
