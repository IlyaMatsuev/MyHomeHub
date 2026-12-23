import { parseTrustProxy } from './common.utils';

describe('parseTrustProxy', () => {
    it.each([
        [undefined, false],
        ['', false],
        ['false', false],
        ['true', true],
        ['1', 1],
        [' 2 ', 2],
        ['loopback,192.168.0.0/16', 'loopback,192.168.0.0/16'],
        ['10.0.0.1', '10.0.0.1'],
    ])('should parse %p as %p', (value, expected) => {
        expect(parseTrustProxy(value)).toBe(expected);
    });
});
