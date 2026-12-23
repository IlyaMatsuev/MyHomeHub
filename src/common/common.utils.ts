export function parseTrustProxy(value?: string): boolean | number | string {
    const trustProxy = value?.trim();
    if (!trustProxy || trustProxy === 'false') {
        return false;
    }
    if (trustProxy === 'true') {
        return true;
    }
    return /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy;
}
