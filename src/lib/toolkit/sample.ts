import { valueScore, type Shelf, type ToolKind } from "./core";
import type { ToolkitPayload, ToolView } from "./types";

/**
 * Shown only when there is no database (a preview build, or local work
 * without DATABASE_URL). The links are real; every count is made up, and the
 * page says so.
 */
type Row = [slug: string, name: string, kind: ToolKind, url: string, shelf: Shelf, tags: string[], summary: string, avax: boolean, uses: number, prev: number, checks: number, votes: number, comments: number, ageDays: number];

const ROWS: Row[] = [
  ["foundry", "Foundry", "repo", "https://github.com/foundry-rs/foundry", "blockchain", ["dev tools", "testing"], "Build, test and deploy Solidity from the command line, fast.", false, 412, 380, 41, 214, 18, 40],
  ["avalanche-cli", "Avalanche CLI", "repo", "https://github.com/ava-labs/avalanche-cli", "blockchain", ["l1s", "deploy"], "Create, test and deploy your own Avalanche L1 from one tool.", true, 268, 190, 33, 188, 24, 31],
  ["viem", "viem", "repo", "https://github.com/wevm/viem", "blockchain", ["typescript"], "Small, typed TypeScript library for talking to EVM chains.", false, 301, 296, 38, 176, 9, 35],
  ["builder-hub", "Builder Hub", "app", "https://build.avax.network", "blockchain", ["docs", "faucet"], "Avalanche docs, academy, faucet and an L1 console in one place.", true, 355, 340, 30, 142, 6, 28],
  ["openzeppelin-contracts", "OpenZeppelin Contracts", "repo", "https://github.com/OpenZeppelin/openzeppelin-contracts", "blockchain", ["security", "standards"], "Audited building blocks for tokens, access control and upgrades.", false, 220, 231, 44, 203, 11, 45],
  ["icm-contracts", "ICM contracts", "repo", "https://github.com/ava-labs/icm-contracts", "blockchain", ["cross-chain"], "Send messages and tokens between Avalanche L1s.", true, 140, 88, 19, 131, 14, 22],
  ["safe", "Safe", "app", "https://app.safe.global", "crypto", ["multisig", "treasury"], "Multisig wallet so a team signs off on every spend.", false, 198, 205, 36, 156, 7, 38],
  ["core-wallet", "Core Wallet", "app", "https://core.app", "crypto", ["wallets"], "Avalanche wallet for C-Chain, L1s and bridging.", true, 260, 250, 25, 119, 5, 33],
  ["defillama", "DefiLlama", "app", "https://defillama.com", "crypto", ["data", "defi"], "Free TVL, fees and yields across chains, Avalanche included.", false, 233, 240, 31, 133, 4, 39],
  ["dune", "Dune", "app", "https://dune.com", "crypto", ["data", "sql"], "Write SQL over onchain data and share dashboards.", false, 150, 162, 24, 110, 3, 37],
  ["permissionless-js", "permissionless.js", "repo", "https://github.com/pimlicolabs/permissionless.js", "crypto", ["smart accounts", "agents"], "Smart accounts (ERC-4337) on top of viem: gasless and batched.", false, 96, 51, 14, 91, 12, 12],
  ["zerodev-kernel", "ZeroDev Kernel", "repo", "https://github.com/zerodevapp/kernel", "crypto", ["session keys", "agents"], "Smart account with session keys, so an agent can act within limits.", false, 71, 30, 9, 58, 10, 9],
  ["snowtrace", "Snowtrace", "app", "https://snowtrace.io", "crypto", ["explorer"], "Look up any Avalanche C-Chain transaction, address or contract.", true, 380, 371, 22, 84, 2, 41],
  ["rwa-xyz", "RWA.xyz", "app", "https://app.rwa.xyz", "rwa", ["data", "treasuries"], "Tracks tokenized treasuries, credit and funds by chain and issuer.", false, 122, 84, 17, 94, 8, 21],
  ["erc-3643", "ERC-3643", "app", "https://www.erc3643.org", "rwa", ["tokenization", "compliance"], "Token standard for regulated assets that checks who may hold them.", false, 64, 40, 12, 79, 9, 18],
  ["chainlink-ccip", "Chainlink CCIP", "app", "https://docs.chain.link/ccip", "rwa", ["cross-chain"], "Move tokenized assets and data between chains, Avalanche included.", false, 70, 66, 13, 72, 3, 14],
  ["proof-of-reserve", "Chainlink Proof of Reserve", "app", "https://docs.chain.link/data-feeds/proof-of-reserve", "rwa", ["oracles", "reserves"], "Onchain feeds that show the assets behind a token exist.", false, 48, 45, 11, 67, 2, 16],
  ["centrifuge", "Centrifuge", "app", "https://centrifuge.io", "rwa", ["credit"], "Onchain pools that finance real-world credit like invoices.", false, 31, 35, 8, 51, 1, 10],
  ["encrypted-erc", "Encrypted ERC", "repo", "https://github.com/ava-labs/EncryptedERC", "blockchain", ["privacy", "tokens"], "Token standard with private balances and transfers on Avalanche.", true, 58, 12, 6, 64, 7, 6],
  ["slither", "Slither", "repo", "https://github.com/crytic/slither", "blockchain", ["security", "audit"], "Scans Solidity for common bugs before you deploy.", false, 80, 77, 21, 88, 2, 26],
];

const TALK: [slug: string, author: string, comment: string, minsAgo: number][] = [
  ["avalanche-cli", "Anon 3f9a1c22", "Run it against a local network first. Deploy to Fuji took me 4 minutes after that.", 12],
  ["encrypted-erc", "Anon a07c9d10", "Anyone used this for payroll? Balances stay private but the auditor key still sees them.", 26],
  ["foundry", "Anon 77be0412", "forge script with --verify publishes on Snowtrace in one go.", 41],
  ["zerodev-kernel", "Anon c5d2e981", "Session keys are how my agent trades without the main key. Set a spend limit.", 63],
  ["rwa-xyz", "Anon 0e44b7aa", "Filter by network to see what is tokenized on Avalanche right now.", 95],
  ["icm-contracts", "Anon 9b1d3e07", "Pair it with the starter kit and you see a message cross in ten minutes.", 140],
  ["permissionless-js", "Anon 51aa2c6f", "Paymaster set up took longer than the account. Docs are good though.", 210],
];

export function samplePayload(now = Date.now()): ToolkitPayload {
  const tools: ToolView[] = ROWS.map(([slug, name, kind, url, shelf, tags, summary, avalanche, uses7d, usesPrev7d, checks, upvotes, comments, ageDays]) => {
    const createdAt = new Date(now - ageDays * 864e5).toISOString();
    return {
      slug, name, kind, url, shelf, tags, summary, avalanche, uses7d, usesPrev7d, checks, upvotes, comments,
      threadId: null,
      createdAt,
      lastUsedAt: new Date(now - (slug.length % 7) * 6e5).toISOString(),
      score: valueScore({ uses7d, checks, upvotes, createdAt }, now),
      voted: false,
      checkedByMe: false,
      mine: false,
    };
  }).sort((a, b) => b.score - a.score);
  const bySlug = new Map(tools.map((t) => [t.slug, t]));
  return {
    sample: true,
    tools,
    totals: {
      tools: tools.length,
      uses7d: tools.reduce((s, t) => s + t.uses7d, 0),
      checked: tools.filter((t) => t.checks >= 3).length,
      talk24h: TALK.length,
    },
    talk: TALK.map(([slug, author, comment, mins], i) => ({
      id: `sample-${i}`,
      toolSlug: slug,
      toolName: bySlug.get(slug)?.name ?? slug,
      author,
      comment,
      createdAt: new Date(now - mins * 6e4).toISOString(),
    })),
  };
}
