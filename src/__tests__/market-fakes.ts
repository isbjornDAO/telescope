import { orderToJson, Seaport, type CreateOrderInput, type OrderWithCounterJson } from "@opensea/seaport-js";
import { createPublicClient, createWalletClient, custom, parseEther, toHex, type Address } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { avalanche } from "viem/chains";
import { listingOrder, offerOrder } from "@/lib/market/orders";

/** Test keys that everybody knows and nobody uses for anything else. */
const [ann, bo, cy] = [1, 2, 3].map((addressIndex) => mnemonicToAccount("test test test test test test test test test test test junk", { addressIndex }));
export const [ANN, BO, CY] = [ann.address, bo.address, cy.address];
export const DAO: Address = "0x099035EcD2f4B87A0eE282Bd41418fC099C7dfb6";
export const royalty = { to: DAO, bps: 600 };

interface More { days?: number; now?: number; counter?: number; royalty?: { to: Address; bps: number } }

/** Signs an order like a browser does: with the real library, but without a network. It comes back as the browser sends it. */
async function signed(who: Address, order: CreateOrderInput, counter = 0): Promise<OrderWithCounterJson> {
  const chain = { ...avalanche, contracts: {} };
  const transport = custom({ request: async ({ method }) => (method === "eth_chainId" ? toHex(43114) : toHex(counter, { size: 32 })) });
  const walletClient = createWalletClient({ account: [ann, bo, cy].find((p) => p.address === who)!, chain, transport });
  const seaport = new Seaport({ publicClient: createPublicClient({ chain, transport }) as any, walletClient, balanceAndApprovalChecksOnOrderCreation: false });
  return JSON.parse(JSON.stringify(orderToJson(await (await seaport.createOrder(order)).executeAllActions())));
}

export const listing = (maker: Address, id: number, price: string, { counter, ...more }: More = {}) => signed(maker, listingOrder(id, { maker, price: parseEther(price), royalty, days: 7, ...more }), counter);
export const offer = (maker: Address, id: number | null, price: string, { counter, ...more }: More = {}) => signed(maker, offerOrder(id, { maker, price: parseEther(price), royalty, days: 7, ...more }), counter);

/** The same order with something changed on the way. */
export function bent(order: OrderWithCounterJson, bend: (parameters: any, order: any) => void): any {
  const copy = JSON.parse(JSON.stringify(order));
  bend(copy.parameters, copy);
  return copy;
}
