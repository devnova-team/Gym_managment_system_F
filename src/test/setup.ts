import '@testing-library/jest-dom/vitest';
import { webcrypto } from 'node:crypto';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { server } from '@/test/server';

vi.stubGlobal('crypto', webcrypto);

beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
    cleanup();
    server.resetHandlers();
});

afterAll(() => {
    server.close();
    vi.unstubAllGlobals();
});
