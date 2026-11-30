import UrlPattern from '../UrlPattern';

test('Url.resolve should validate args', () => {
    const urlPattern = new UrlPattern('/test/:name/:id?/');
    expect(() => urlPattern.resolve()).toThrowError(/Missing required arguments: name/);
    expect(() => urlPattern.resolve({ blah: 5 })).toThrowError(/Invalid arguments supplied: blah/);
    expect(urlPattern.resolve({ name: 'bob' })).toBe('/test/bob/');
    expect(urlPattern.resolve({ name: 'bob', id: '5' })).toBe('/test/bob/5/');
});

test('should support baseUrl', () => {
    const urlPattern = new UrlPattern('/test/:name/', { baseUrl: 'http://www.examaple.com' });
    expect(urlPattern.resolve({ name: 'bob' })).toBe('http://www.examaple.com/test/bob/');
    expect(urlPattern.resolve({ name: 'bob' }, { baseUrl: 'http://somewhere.else/' })).toBe(
        'http://somewhere.else/test/bob/'
    );
    expect(urlPattern.resolve({ name: 'bob' }, { baseUrl: null })).toBe('/test/bob/');
});

test('should support query', () => {
    const urlPattern = new UrlPattern('/test/:name/', { query: { a: 1 } });
    expect(urlPattern.resolve({ name: 'bob' })).toBe('/test/bob/?a=1');
    expect(urlPattern.resolve({ name: 'bob' }, { query: { b: 2 } })).toBe('/test/bob/?a=1&b=2');
    expect(urlPattern.resolve({ name: 'bob' }, { query: { b: 2 }, mergeQuery: false })).toBe(
        '/test/bob/?b=2'
    );
    expect(urlPattern.resolve({ name: 'bob' }, { baseUrl: 'http://example.com/' })).toBe(
        'http://example.com/test/bob/?a=1'
    );
    expect(
        urlPattern.resolve({ name: 'bob' }, { baseUrl: 'http://example.com/', query: { a: 5 } })
    ).toBe('http://example.com/test/bob/?a=5');

    const urlPattern2 = new UrlPattern('/test/:name/', { query: { a: 1 }, mergeQuery: false });
    expect(urlPattern2.resolve({ name: 'bob' })).toBe('/test/bob/?a=1');
    expect(urlPattern2.resolve({ name: 'bob' }, { query: { b: 2 } })).toBe('/test/bob/?b=2');
    expect(urlPattern2.resolve({ name: 'bob' }, { query: { b: 2 }, mergeQuery: true })).toBe(
        '/test/bob/?a=1&b=2'
    );
});

test('should encode query values', () => {
    const urlPattern = new UrlPattern('/test/:name/');
    // Keys are sorted
    expect(urlPattern.resolve({ name: 'bob' }, { query: { z: 1, a: 2 } })).toBe(
        '/test/bob/?a=2&z=1'
    );
    // Arrays become repeated keys
    expect(urlPattern.resolve({ name: 'bob' }, { query: { ids: [3, 1, 2] } })).toBe(
        '/test/bob/?ids=3&ids=1&ids=2'
    );
    // null gives a bare key, undefined is omitted, empty string retained
    expect(urlPattern.resolve({ name: 'bob' }, { query: { a: null, b: undefined, c: '' } })).toBe(
        '/test/bob/?a&c='
    );
    // Special characters are strictly encoded
    expect(urlPattern.resolve({ name: 'bob' }, { query: { q: "a b&c=d+e!'()*/?#é" } })).toBe(
        '/test/bob/?q=a%20b%26c%3Dd%2Be%21%27%28%29%2A%2F%3F%23%C3%A9'
    );
    expect(urlPattern.resolve({ name: 'bob' }, { query: { 'a key': true } })).toBe(
        '/test/bob/?a%20key=true'
    );
    // Query with only undefined values still adds a '?' (existing behaviour)
    expect(urlPattern.resolve({ name: 'bob' }, { query: { a: undefined } })).toBe('/test/bob/?');
});
