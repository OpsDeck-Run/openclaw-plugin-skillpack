import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the OpenClaw plugin API
function createMockApi() {
    const registeredCommands: any[] = [];
    const registeredTools: any[] = [];

    return {
        registerCommand: vi.fn((opts) => registeredCommands.push(opts)),
        registerTool: vi.fn((opts) => registeredTools.push(opts)),
        config: {
            plugins: { entries: { skillpack: { config: { apiUrl: 'http://localhost:9999' } } } },
        },
        _commands: registeredCommands,
        _tools: registeredTools,
    };
}

let register: (api: any) => void;

beforeEach(async () => {
    const mod = await import('../src/index.js');
    register = mod.default;
});

describe('Skillpack Plugin Registration', () => {
    it('registers 1 CLI command with 3 subcommands', () => {
        const api = createMockApi();
        register(api);

        expect(api.registerCommand).toHaveBeenCalledTimes(1);
        const cmd = api._commands[0];
        const names = cmd.subcommands.map((c: any) => c.name);
        expect(names).toContain('search');
        expect(names).toContain('install');
        expect(names).toContain('build');
    });

    it('registers skillpack_search tool', () => {
        const api = createMockApi();
        register(api);

        expect(api.registerTool).toHaveBeenCalledOnce();
        const tool = api._tools[0];
        expect(tool.name).toBe('skillpack_search');
        expect(tool.inputSchema.required).toContain('query');
    });

    it('tool inputSchema is valid JSON Schema', () => {
        const api = createMockApi();
        register(api);

        const tool = api._tools[0];
        expect(tool.inputSchema.type).toBe('object');
        expect(tool.inputSchema.properties.query.type).toBe('string');
    });

});

describe('Plugin Safety', () => {
    it('tool handler returns error gracefully on network failure', async () => {
        const api = createMockApi();
        register(api);

        // Mock fetch to fail
        global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

        const tool = api._tools[0];
        const result = await tool.handler({ query: 'test' });
        expect(result.error).toBeDefined();
        expect(result.skills).toEqual([]);
    });
});
