import { createStorage, http } from "wagmi";
import { avalanche, avalancheFuji } from "wagmi/chains";
import { env } from "@/env";

export const chains = [avalanche, avalancheFuji] as const;

export const transports = {
  [avalanche.id]: http("https://avalanche-c-chain-rpc.publicnode.com"),
  [avalancheFuji.id]: http("https://avalanche-fuji-c-chain-rpc.publicnode.com"),
};

const singularEnv = env.NEXT_PUBLIC_ENVIRONMENT === "PRODUCTION" ? "prod" : "dev";

export const storage =
  typeof window !== "undefined" && window.localStorage
    ? createStorage({ key: `telescope-${singularEnv}`, storage: window.localStorage })
    : null;
