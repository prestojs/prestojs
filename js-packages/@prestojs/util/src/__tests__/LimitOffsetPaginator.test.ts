import { act, renderHook } from 'presto-testing-library';
import { useState } from 'react';
import InferredPaginator from '../pagination/InferredPaginator';
import LimitOffsetPaginator from '../pagination/LimitOffsetPaginator';

function useTestHook(initialState = {}): LimitOffsetPaginator {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    return new LimitOffsetPaginator(useState(initialState), useState());
}

test('should set limit and offset in query', () => {
    // If no initial values provided should not add anything to query
    expect(
        renderHook(() => useTestHook()).result.current.getRequestInit({
            query: {},
        })
    ).toEqual({ query: {} });

    expect(
        renderHook(() => useTestHook({ limit: 5, offset: 5 })).result.current.getRequestInit({
            query: {},
        })
    ).toEqual({
        query: {
            limit: 5,
            offset: 5,
        },
    });

    expect(
        renderHook(() => useTestHook({ limit: 5, offset: 10 })).result.current.getRequestInit({
            query: {
                keywords: 'abc',
            },
        })
    ).toEqual({
        query: {
            limit: 5,
            offset: 10,
            keywords: 'abc',
        },
    });
});

test('should handle changing pages', () => {
    const { result } = renderHook(() => useTestHook());

    expect(result.current.currentState).toEqual({});

    expect(result.current.firstState()).toEqual({});
    act(() => result.current.first());
    expect(result.current.currentState).toEqual({});

    const previousState = result.current.currentState;
    // should be no-op when total number of results not known
    act(() => result.current.last());
    expect(previousState).toBe(result.current.currentState);

    act(() => result.current.setResponse({ total: 30, limit: 10 }));

    expect(result.current.currentState).toEqual({ limit: 10 });
    expect(result.current.total).toBe(30);

    expect(result.current.lastState()).toEqual({ offset: 20, limit: 10 });
    act(() => result.current.last());
    expect(result.current.currentState).toEqual({ offset: 20, limit: 10 });

    expect(result.current.previousState()).toEqual({ offset: 10, limit: 10 });
    act(() => result.current.previous());
    expect(result.current.currentState).toEqual({ offset: 10, limit: 10 });
    act(() => result.current.previous());
    expect(result.current.currentState).toEqual({ limit: 10 });
    expect(result.current.nextState()).toEqual({ offset: 10, limit: 10 });
    act(() => result.current.next());
    expect(result.current.currentState).toEqual({ offset: 10, limit: 10 });

    expect(result.current.offsetState(0)).toEqual({ limit: 10 });
    act(() => result.current.setOffset(0));
    expect(result.current.currentState).toEqual({ limit: 10 });
    expect(result.current.offsetState(20)).toEqual({ offset: 20, limit: 10 });
    act(() => result.current.setOffset(20));
    expect(result.current.currentState).toEqual({ offset: 20, limit: 10 });

    expect(result.current.getRequestInit({ query: {} })).toEqual({
        query: {
            offset: 20,
            limit: 10,
        },
    });

    expect(() => result.current.setOffset(-1)).toThrowError(/Invalid offset/);

    // Setting to null should just reset to default
    act(() => result.current.setOffset(null));
    expect(result.current.currentState).toEqual({ limit: 10 });
});

test('should handle changing limit', () => {
    const { result } = renderHook(() => useTestHook());
    expect(result.current.currentState).toEqual({});
    act(() => result.current.setLimit(10));
    expect(result.current.currentState).toEqual({ limit: 10 });
    act(() => result.current.next());
    expect(result.current.currentState).toEqual({ limit: 10, offset: 10 });
    // Page size same shouldn't change anything
    act(() => result.current.setLimit(10));
    expect(result.current.currentState).toEqual({ limit: 10, offset: 10 });
    // Page size changed should alter offset such that it's still in step while
    // keeping existing result on the page
    act(() => result.current.setLimit(6));
    expect(result.current.currentState).toEqual({ limit: 6, offset: 6 });
    act(() => result.current.next());
    expect(result.current.currentState).toEqual({ limit: 6, offset: 12 });
    act(() => result.current.setLimit(10));
    expect(result.current.currentState).toEqual({ limit: 10, offset: 10 });

    expect(() => result.current.setLimit(0)).toThrowError(/Invalid/);

    // Setting to null should just reset to default
    act(() => result.current.setLimit(null));
    expect(result.current.currentState).toEqual({});
});

test('should set responseIsSet', () => {
    const { result } = renderHook(() => useTestHook());

    expect(result.current.currentState).toEqual({});
    expect(result.current.responseIsSet).toBe(false);
    act(() => result.current.setResponse({ total: 30, limit: 10 }));
    expect(result.current.responseIsSet).toBe(true);
});

test('should support hasNextPage', () => {
    const { result } = renderHook(() => useTestHook());

    expect(result.current.currentState).toEqual({});

    expect(result.current.hasNextPage()).toBe(false);

    act(() => result.current.setResponse({ total: 30, limit: 10 }));

    expect(result.current.hasNextPage()).toBe(true);
    act(() => result.current.next());
    expect(result.current.hasNextPage()).toBe(true);
    act(() => result.current.next());
    expect(result.current.hasNextPage()).toBe(false);
    act(() => result.current.first());
    expect(result.current.hasNextPage()).toBe(true);
});

test('should support hasPreviousPage', () => {
    const { result } = renderHook(() => useTestHook());

    expect(result.current.currentState).toEqual({});

    expect(result.current.hasPreviousPage()).toBe(false);

    act(() => result.current.setResponse({ total: 30, limit: 10 }));

    expect(result.current.hasPreviousPage()).toBe(false);
    act(() => result.current.next());
    expect(result.current.hasPreviousPage()).toBe(true);
    act(() => result.current.next());
    expect(result.current.hasPreviousPage()).toBe(true);
    act(() => result.current.first());
    expect(result.current.hasPreviousPage()).toBe(false);
});

test.each`
    paginatorClass
    ${LimitOffsetPaginator}
    ${InferredPaginator}
`(' identifies limit/offset pagination($paginatorClass)', ({ paginatorClass }) => {
    const defaultOptions = {
        url: 'a',
        requestInit: {},
        result: null,
        query: {},
    };

    let state = paginatorClass.getPaginationState({
        ...defaultOptions,
        decodedBody: {
            count: 5,
            results: [],
            previous: null,
            next: 'http://localhost/?limit=5',
        },
    });
    expect(state).toEqual({ limit: 5, total: 5, results: [] });

    state = paginatorClass.getPaginationState({
        ...defaultOptions,
        decodedBody: {
            count: 5,
            results: [],
            next: null,
            previous: 'http://localhost/?limit=10',
        },
    });
    expect(state).toEqual({ limit: 10, total: 5, results: [] });

    state = paginatorClass.getPaginationState({
        ...defaultOptions,
        decodedBody: {
            count: 5,
            results: [1, 2, 3, 4, 5],
            next: '?limit=5',
            previous: null,
        },
    });
    expect(state).toEqual({ limit: 5, total: 5, results: [1, 2, 3, 4, 5] });

    state = paginatorClass.getPaginationState({
        ...defaultOptions,
        decodedBody: {
            count: 20,
            results: [],
            next: 'http://localhost/api/items/?search=a%26b&offset=10&limit=5#hash',
            previous: null,
        },
    });
    expect(state).toEqual({ limit: 5, total: 20, results: [] });

    // No limit or offset in query means it's not limit/offset pagination
    state = paginatorClass.getPaginationState({
        ...defaultOptions,
        decodedBody: {
            count: 20,
            results: [],
            next: 'http://localhost/api/items/?page=2#offset=5',
            previous: null,
        },
    });
    expect(state).toEqual(
        paginatorClass === LimitOffsetPaginator
            ? false
            : // InferredPaginator falls back to PageNumberPaginator
              { pageSize: 0, total: 20, results: [] }
    );
});
