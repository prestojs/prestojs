import { extractQueryString, parseQueryString, stringifyQueryString } from '../queryString';

// These tests pin down the behaviour previously provided by the `query-string` package (v6, default
// options) which these functions replace. Behaviour should only change here deliberately.

function parse(input: string): Record<string, any> {
    // Spread to a normal object so toEqual comparisons aren't affected by the null prototype
    return { ...parseQueryString(input) };
}

describe('parseQueryString', () => {
    test('empty input', () => {
        expect(parse('')).toEqual({});
        expect(parse('?')).toEqual({});
        expect(parse('#')).toEqual({});
        expect(parse('&')).toEqual({});
        expect(parse('   ')).toEqual({});
    });

    test('non-string input returns empty object', () => {
        expect({ ...parseQueryString(undefined as any) }).toEqual({});
        expect({ ...parseQueryString(null as any) }).toEqual({});
        expect({ ...parseQueryString(5 as any) }).toEqual({});
    });

    test('simple key/values', () => {
        expect(parse('a=1&b=two')).toEqual({ a: '1', b: 'two' });
    });

    test('strips a single leading ?, # or &', () => {
        expect(parse('?a=1')).toEqual({ a: '1' });
        expect(parse('#a=1')).toEqual({ a: '1' });
        expect(parse('&a=1')).toEqual({ a: '1' });
        expect(parse('??a=1')).toEqual({ '?a': '1' });
    });

    test('trims surrounding whitespace', () => {
        expect(parse('  a=1  ')).toEqual({ a: '1' });
    });

    test('values are always strings (no number/boolean coercion)', () => {
        expect(parse('a=1&b=true&c=null&d=undefined')).toEqual({
            a: '1',
            b: 'true',
            c: 'null',
            d: 'undefined',
        });
    });

    test('key without = is null, key with = and no value is empty string', () => {
        expect(parse('a')).toEqual({ a: null });
        expect(parse('a=')).toEqual({ a: '' });
        expect(parse('a&b=')).toEqual({ a: null, b: '' });
    });

    test('empty key', () => {
        expect(parse('=a')).toEqual({ '': 'a' });
    });

    test('ignores empty segments', () => {
        // Deliberate difference from query-string v6, which produced a '' key with null values here.
        // Later query-string versions also skip empty segments.
        expect(parse('a=1&&b=2&')).toEqual({ a: '1', b: '2' });
    });

    test('only splits on the first =', () => {
        expect(parse('a=b=c')).toEqual({ a: 'b=c' });
        expect(parse('a==')).toEqual({ a: '=' });
    });

    test('repeated keys become arrays in order', () => {
        expect(parse('a=1&a=2')).toEqual({ a: ['1', '2'] });
        expect(parse('a=1&b=x&a=2&a=3')).toEqual({ a: ['1', '2', '3'], b: 'x' });
        expect(parse('a&a=1&a=')).toEqual({ a: [null, '1', ''] });
    });

    test('bracket and comma syntax are not special', () => {
        expect(parse('a[]=1&a[]=2')).toEqual({ 'a[]': ['1', '2'] });
        expect(parse('a=1,2')).toEqual({ a: '1,2' });
    });

    test('decodes keys and values', () => {
        expect(parse('a%20b=c%26d')).toEqual({ 'a b': 'c&d' });
        expect(parse('q=%7B%22test%22%3A1%7D')).toEqual({ q: '{"test":1}' });
        expect(parse('emoji=%F0%9F%A6%84')).toEqual({ emoji: '🦄' });
        expect(parse('a=%C3%A9')).toEqual({ a: 'é' });
    });

    test('+ is decoded as a space but %2B is a literal +', () => {
        expect(parse('a=b+c')).toEqual({ a: 'b c' });
        expect(parse('a+b=c')).toEqual({ 'a b': 'c' });
        expect(parse('a=b%2Bc')).toEqual({ a: 'b+c' });
    });

    test('does not throw on malformed percent encoding', () => {
        expect(parse('a=%')).toEqual({ a: '%' });
        expect(parse('a=100%')).toEqual({ a: '100%' });
        expect(parse('a=%zz')).toEqual({ a: '%zz' });
        expect(parse('a=%E0%A4%A')).toEqual({ a: '%E0%A4%A' });
        expect(parse('a=%C3%A9%')).toEqual({ a: 'é%' });
        expect(parse('a=x%20y%')).toEqual({ a: 'x y%' });
        expect(parse('%=1')).toEqual({ '%': '1' });
    });

    test('decodes all valid sequences when some are malformed', () => {
        // Deliberate difference from query-string v6 which could drop valid characters in these cases
        // (eg. '%E0%A4%20%E0%A4' became '%E0%A4%E0%A4')
        expect(parse('a=%E0%A4%20%E0%A4')).toEqual({ a: '%E0%A4 %E0%A4' });
        expect(parse('a=%F0%9F%A6%84%C3%A9%b1')).toEqual({ a: '🦄é%b1' });
        expect(parse('a=%25%2%C3%A9')).toEqual({ a: '%%2é' });
    });

    test('result keys are sorted', () => {
        expect(Object.keys(parseQueryString('c=1&a=2&b=3'))).toEqual(['a', 'b', 'c']);
    });

    test('is safe against prototype keys', () => {
        const result = parseQueryString('__proto__=x&constructor=y&hasOwnProperty=z');
        expect(Object.getPrototypeOf(result)).toBe(null);
        expect(result['__proto__']).toBe('x');
        expect(result.constructor).toBe('y');
        expect(result.hasOwnProperty).toBe('z');
        expect(({} as any).x).toBeUndefined();
        expect('toString' in parseQueryString('a=1')).toBe(false);
    });

    test('does not treat # as a fragment delimiter', () => {
        // Callers are expected to pass only the query portion (eg. via extractQueryString)
        expect(parse('a=1#b=2')).toEqual({ a: '1#b=2' });
    });
});

describe('stringifyQueryString', () => {
    test('empty / falsy input', () => {
        expect(stringifyQueryString({})).toBe('');
        expect(stringifyQueryString(null as any)).toBe('');
        expect(stringifyQueryString(undefined as any)).toBe('');
    });

    test('simple key/values', () => {
        expect(stringifyQueryString({ a: '1', b: 'two' })).toBe('a=1&b=two');
    });

    test('keys are sorted', () => {
        expect(stringifyQueryString({ c: 1, a: 2, b: 3 })).toBe('a=2&b=3&c=1');
        expect(stringifyQueryString({ b: 1, B: 2, a: 3, _: 4, '1': 5 })).toBe(
            '1=5&B=2&_=4&a=3&b=1'
        );
    });

    test('non-string values are stringified', () => {
        expect(stringifyQueryString({ n: 5, f: 1.5, z: 0, t: true, b: false })).toBe(
            'b=false&f=1.5&n=5&t=true&z=0'
        );
        expect(stringifyQueryString({ o: {} })).toBe('o=%5Bobject%20Object%5D');
    });

    test('undefined values are omitted', () => {
        expect(stringifyQueryString({ a: undefined, b: 1 })).toBe('b=1');
        expect(stringifyQueryString({ a: undefined })).toBe('');
    });

    test('null values produce the key without =', () => {
        expect(stringifyQueryString({ a: null, b: 1 })).toBe('a&b=1');
    });

    test('empty string values are retained', () => {
        expect(stringifyQueryString({ a: '', b: 1 })).toBe('a=&b=1');
    });

    test('arrays produce repeated keys in order', () => {
        expect(stringifyQueryString({ a: ['2', '1', 3] })).toBe('a=2&a=1&a=3');
        expect(stringifyQueryString({ a: [null, '', undefined, 'x'] })).toBe('a&a=&a=x');
        expect(stringifyQueryString({ a: [], b: 1 })).toBe('b=1');
        expect(stringifyQueryString({ a: [undefined] })).toBe('');
    });

    test('strictly encodes keys and values', () => {
        expect(stringifyQueryString({ 'a b': 'c&d=e' })).toBe('a%20b=c%26d%3De');
        expect(stringifyQueryString({ a: "!'()*~-_." })).toBe('a=%21%27%28%29%2A~-_.');
        expect(stringifyQueryString({ a: 'b+c' })).toBe('a=b%2Bc');
        expect(stringifyQueryString({ a: '🦄é' })).toBe('a=%F0%9F%A6%84%C3%A9');
        expect(stringifyQueryString({ q: '{"test":1}' })).toBe('q=%7B%22test%22%3A1%7D');
        expect(stringifyQueryString({ a: '/?#[]@' })).toBe('a=%2F%3F%23%5B%5D%40');
    });

    test('only own enumerable keys are included', () => {
        const proto = { inherited: 1 };
        const obj = Object.create(proto);
        obj.own = 2;
        expect(stringifyQueryString(obj)).toBe('own=2');
    });

    test('accepts null prototype objects', () => {
        expect(stringifyQueryString(parseQueryString('b=2&a=1&a'))).toBe('a=1&a&b=2');
    });
});

describe('round trip', () => {
    test.each([
        { a: '1' },
        { a: ['1', '2'], b: 'x' },
        { a: null, b: '' },
        { 'key with spaces': 'value with spaces & ampersands = equals + plus' },
        { a: '%', b: '%25', c: '100%' },
        { a: '🦄', é: 'ü' },
        { q: '{"a":[1,2]}' },
    ])('%p', value => {
        expect({ ...parseQueryString(stringifyQueryString(value)) }).toEqual(value);
    });
});

describe('extractQueryString', () => {
    test('extracts the query from a URL', () => {
        expect(extractQueryString('http://localhost/?cursor=a')).toBe('cursor=a');
        expect(extractQueryString('https://example.com/path/?a=1&b=2')).toBe('a=1&b=2');
        expect(extractQueryString('?limit=5')).toBe('limit=5');
        expect(extractQueryString('/path?a=1')).toBe('a=1');
    });

    test('returns empty string when there is no query', () => {
        expect(extractQueryString('')).toBe('');
        expect(extractQueryString('http://localhost/')).toBe('');
        expect(extractQueryString('http://localhost/?')).toBe('');
        expect(extractQueryString('a=1')).toBe('');
    });

    test('strips the hash', () => {
        expect(extractQueryString('http://localhost/?a=1#hash')).toBe('a=1');
        expect(extractQueryString('http://localhost/#hash?a=1')).toBe('');
    });

    test('only the first ? starts the query', () => {
        expect(extractQueryString('/path?a=1?b=2')).toBe('a=1?b=2');
    });
});
