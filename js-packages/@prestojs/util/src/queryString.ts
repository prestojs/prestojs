/**
 * A parsed query string. Keys without a value (eg. `?a`) are `null`, repeated keys are arrays.
 */
export type ParsedQuery = Record<string, string | null | Array<string | null>>;

/**
 * Decode a URI component without throwing on malformed input. Any percent-encoded sequences that
 * can't be decoded are left as is.
 */
function safeDecode(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch (e) {
        // Fall through to decoding piecemeal below
    }
    return value.replace(/(?:%[0-9a-f]{2})+/gi, match => {
        try {
            return decodeURIComponent(match);
        } catch (e) {
            // Sequence contains invalid UTF-8; decode as much as possible from the start, leaving
            // the remainder untouched
            let result = '';
            let rest = match;
            while (rest) {
                let decoded = false;
                // Try the longest valid prefix first (a UTF-8 character is at most 4 bytes)
                for (let bytes = Math.min(4, rest.length / 3); bytes > 0; bytes--) {
                    try {
                        result += decodeURIComponent(rest.slice(0, bytes * 3));
                        rest = rest.slice(bytes * 3);
                        decoded = true;
                        break;
                    } catch (e) {
                        // Try a shorter prefix
                    }
                }
                if (!decoded) {
                    result += rest.slice(0, 3);
                    rest = rest.slice(3);
                }
            }
            return result;
        }
    });
}

/**
 * Encode a URI component, additionally encoding `!'()*` as per RFC 3986
 */
function strictEncode(value: any): string {
    return encodeURIComponent(value).replace(
        /[!'()*]/g,
        c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
    );
}

/**
 * Parse a query string into an object.
 *
 * - A leading `?`, `#` or `&` is ignored.
 * - `+` is decoded as a space.
 * - Values are always strings; no type coercion is done.
 * - A key with no `=` (eg. `?a`) has the value `null`; `?a=` has the value `''`.
 * - Repeated keys (eg. `?a=1&a=2`) result in an array of values (`['1', '2']`).
 * - Malformed percent encoding does not throw; undecodable sequences are left as is.
 *
 * The returned object has a `null` prototype and keys sorted alphabetically.
 *
 * ```js
 * parseQueryString('?b=2&a=1&a=3&c');
 * // { a: ['1', '3'], b: '2', c: null }
 * ```
 *
 * @param input The query string. Use [extractQueryString](doc:extractQueryString) first if you have a full URL.
 *
 * @extractdocs
 * @menugroup Query Strings
 */
export function parseQueryString(input: string): ParsedQuery {
    const parsed: ParsedQuery = Object.create(null);
    if (typeof input !== 'string') {
        return parsed;
    }
    input = input.trim().replace(/^[?#&]/, '');
    for (const param of input.split('&')) {
        if (param === '') {
            continue;
        }
        const normalized = param.replace(/\+/g, ' ');
        const separatorIndex = normalized.indexOf('=');
        const key = safeDecode(
            separatorIndex === -1 ? normalized : normalized.slice(0, separatorIndex)
        );
        const value =
            separatorIndex === -1 ? null : safeDecode(normalized.slice(separatorIndex + 1));
        const existing = parsed[key];
        if (existing === undefined) {
            parsed[key] = value;
        } else {
            parsed[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
        }
    }
    const sorted: ParsedQuery = Object.create(null);
    for (const key of Object.keys(parsed).sort()) {
        sorted[key] = parsed[key];
    }
    return sorted;
}

/**
 * Convert an object into a query string. The returned string does not include a leading `?`.
 *
 * - Keys are sorted alphabetically.
 * - Keys and values are strictly percent-encoded (including `!'()*`).
 * - Non-string values are converted with `String()`.
 * - `undefined` values are omitted.
 * - `null` values produce just the key (eg. `{ a: null }` becomes `a`).
 * - Arrays produce a repeated key for each item (eg. `{ a: [1, 2] }` becomes `a=1&a=2`).
 *
 * This is the inverse of [parseQueryString](doc:parseQueryString).
 *
 * ```js
 * stringifyQueryString({ b: 'hello world', a: [1, 2], c: null });
 * // 'a=1&a=2&b=hello%20world&c'
 * ```
 *
 * @param query The object to stringify
 *
 * @extractdocs
 * @menugroup Query Strings
 */
export function stringifyQueryString(query: Record<string, any>): string {
    if (!query) {
        return '';
    }
    const encodePair = (key: string, value: any): string | null => {
        if (value === undefined) {
            return null;
        }
        if (value === null) {
            return strictEncode(key);
        }
        return `${strictEncode(key)}=${strictEncode(value)}`;
    };
    const parts: string[] = [];
    for (const key of Object.keys(query).sort()) {
        const value = query[key];
        const values = Array.isArray(value) ? value : [value];
        for (const v of values) {
            const part = encodePair(key, v);
            if (part !== null) {
                parts.push(part);
            }
        }
    }
    return parts.join('&');
}

/**
 * Extract the query string portion of a URL, excluding the leading `?` and any hash.
 *
 * ```js
 * extractQueryString('https://example.com/path/?a=1&b=2#section');
 * // 'a=1&b=2'
 * ```
 *
 * Returns an empty string if the URL has no query string.
 *
 * @param url The URL to extract the query string from
 *
 * @extractdocs
 * @menugroup Query Strings
 */
export function extractQueryString(url: string): string {
    const hashStart = url.indexOf('#');
    if (hashStart !== -1) {
        url = url.slice(0, hashStart);
    }
    const queryStart = url.indexOf('?');
    if (queryStart === -1) {
        return '';
    }
    return url.slice(queryStart + 1);
}
