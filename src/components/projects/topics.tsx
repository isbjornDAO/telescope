import { Bird, Cpu, Landmark, Recycle, Sparkles, Sun, Trees, Waves, Wheat, Wind, type LucideIcon } from "lucide-react";
import type { BuilderTopic } from "@/lib/world/builder-board";

export const TOPIC_LOOK: Record<BuilderTopic, { Icon: LucideIcon; tone: string }> = {
  energy: { Icon: Sun, tone: "#ffd36b" },
  oceans: { Icon: Waves, tone: "#5cc8f5" },
  forests: { Icon: Trees, tone: "#6fd68a" },
  air: { Icon: Wind, tone: "#b9c6f0" },
  wildlife: { Icon: Bird, tone: "#ff9d76" },
  food: { Icon: Wheat, tone: "#c5df6b" },
  waste: { Icon: Recycle, tone: "#f7b267" },
  tech: { Icon: Cpu, tone: "#c9b6ff" },
  gov: { Icon: Landmark, tone: "#f4b6cf" },
  other: { Icon: Sparkles, tone: "#cfdcea" },
};

/** Also for a topic that has since been retired. */
export const lookOf = (topic: string) => TOPIC_LOOK[topic as BuilderTopic] ?? TOPIC_LOOK.other;
