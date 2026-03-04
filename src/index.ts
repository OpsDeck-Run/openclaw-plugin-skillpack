interface SkillpackConfig {
    apiUrl?: string;
    apiKey?: string;
}

interface SearchResult {
    id: string;
    name: string;
    description: string;
    author: string;
    repo?: string;
    skillId?: string;
    download_count: number;
    has_scripts: boolean;
    has_examples: boolean;
    converted_at?: number;
}

async function spFetch(cfg: SkillpackConfig, urlPath: string, init?: RequestInit) {
    const base = cfg.apiUrl || 'http://localhost:8080';
    const headers: Record<string, string> = { 'User-Agent': 'openclaw-skillpack-plugin/0.1' };
    if (cfg.apiKey) headers['Authorization'] = `Bearer ${cfg.apiKey}`;
    if (init?.body) headers['Content-Type'] = 'application/json';
    return fetch(`${base}${urlPath}`, { ...init, headers: { ...headers, ...((init?.headers as Record<string, string>) || {}) } });
}

export default function register(api: any) {
    const pluginConfig = (): SkillpackConfig =>
        api.config?.plugins?.entries?.skillpack?.config || {};

    // ── CLI commands via registerCli ──────────────────────────────────────
    api.registerCli(
        ({ program }: { program: any }) => {
            const sp = program.command('skillpack')
                .description('Manage agentskills via Skillpack');

            sp.command('search [query...]')
                .description('Search Skillpack for agentskills')
                .action(async (queryParts: string[]) => {
                    const query = (queryParts || []).join(' ').trim();
                    if (!query) {
                        console.error('Usage: openclaw skillpack search <query>');
                        process.exit(1);
                    }
                    console.log(`\n🐾 Searching Skillpack for "${query}"...\n`);
                    const cfg = pluginConfig();
                    const res = await spFetch(cfg, `/api/search?q=${encodeURIComponent(query)}&limit=10`);
                    if (!res.ok) { console.error('Search failed'); process.exit(1); }
                    const skills = await res.json() as SearchResult[];
                    if (!skills.length) { console.log('No results found.'); return; }
                    skills.forEach((s, i) => {
                        const cached = s.converted_at ? ' ✓' : '';
                        const tags = [s.has_scripts && '📜scripts', s.has_examples && '💡examples'].filter(Boolean).join(' ');
                        console.log(`  ${i + 1}. ${s.name}${cached} — ${s.author}`);
                        console.log(`     ${(s.description || '').slice(0, 80)}${tags ? `  [${tags}]` : ''}`);
                    });
                    console.log(`\nInstall with: openclaw skillpack install <skill-id>`);
                    console.log(`Or visit:     http://localhost:8080/skills\n`);
                });

            sp.command('install <skill-id>')
                .description('Convert and install a skill from Skillpack (skill-id can be "repo/skillId", e.g. owner/repo/skill-name)')
                .action(async (skillIdArg: string) => {
                    const cfg = pluginConfig();
                    // Backend expects { skillId, repo, userId }. Parse "repo/skillId" from argument.
                    const parts = (skillIdArg || '').trim().split('/').filter(Boolean);
                    if (parts.length < 2) {
                        console.error('Usage: openclaw skillpack install <repo/skillId> (e.g. coreyhaines31/marketingskills/seo-audit)');
                        process.exit(1);
                    }
                    const skillId = parts.pop()!;
                    const repo = parts.join('/');
                    console.log(`\n🐾 Converting ${repo}/${skillId}...\n`);
                    const res = await spFetch(cfg, '/api/convert', {
                        method: 'POST',
                        body: JSON.stringify({ skillId, repo, userId: 'cli' }),
                    });
                    if (!res.ok) {
                        const err = await res.json() as { error?: string };
                        console.error(`Conversion failed: ${err.error || res.statusText}`);
                        process.exit(1);
                    }
                    const data = await res.json() as { downloadUrl?: string; r2Key?: string; hash?: string; skillId?: string };
                    const downloadUrl = data.downloadUrl;
                    if (downloadUrl) {
                        console.log('✓ Conversion complete.');
                        console.log(`\n📦 Download your bootstrap zip:`);
                        console.log(`   ${downloadUrl}\n`);
                    } else {
                        console.log('✓ Conversion complete. Check backend for download URL.');
                    }
                    console.log(`Extract to: ~/.openclaw/agents/<your-slug>/agent/`);
                    console.log(`Or open Skillpack in browser: http://localhost:8080/skills/${skillId}\n`);
                });

            sp.command('build [goal...]')
                .description('Build a custom OpenClaw agent from a description')
                .action((goalParts: string[]) => {
                    const goal = (goalParts || []).join(' ').trim();
                    console.log('\n🐾 Skillpack Agent Builder\n');
                    if (goal) console.log(`  Goal: ${goal}`);
                    console.log(`  Open in browser to use the full interactive builder:`);
                    console.log(`  http://localhost:8080/build\n`);
                    console.log(`  After building, install the downloaded zip by extracting to:`);
                    console.log(`  ~/.openclaw/agents/<your-slug>/agent/\n`);
                });
        },
        { commands: ['skillpack'] },
    );

    // ── Agent tool: skillpack_search ───────────────────────────────────────
    api.registerTool({
        name: 'skillpack_search',
        description: 'Search Skillpack for agentskills that can be converted to OpenClaw bootstrap files. Use when the user wants to find, discover, or install a skill or agent for a specific task.',
        inputSchema: {
            type: 'object',
            required: ['query'],
            properties: {
                query: {
                    type: 'string',
                    description: 'Search query — what kind of skill or agent capability is needed',
                },
                limit: {
                    type: 'number',
                    description: 'Max results (default: 5)',
                    default: 5,
                },
            },
        },
        async handler({ query, limit = 5 }: { query: string; limit?: number }) {
            const cfg = pluginConfig();
            try {
                const res = await spFetch(cfg, `/api/search?q=${encodeURIComponent(query)}&limit=${limit}`);
                if (!res.ok) return { error: 'Search failed', skills: [] };
                const skills = await res.json() as SearchResult[];
                return {
                    skills: skills.map(s => ({
                        id: s.id,
                        name: s.name,
                        description: s.description,
                        author: s.author,
                        cached: !!s.converted_at,
                        installCommand: `openclaw skillpack install ${s.id}`,
                        url: `http://localhost:8080/skills/${s.id}`,
                    })),
                    total: skills.length,
                    query,
                };
            } catch (err: any) {
                return { error: err.message, skills: [] };
            }
        },
    });

}
