"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useStepMotion } from "../issue/use-step-motion.ts";

const motionStyle = { willChange: "transform, opacity" };
const spring = { type: "spring" as const, stiffness: 320, damping: 30 };

export default function ReceiveStep({ children }: { children: ReactNode }) {
  const { ready, reduce } = useStepMotion();

  if (!ready || reduce) {
    return <div>{children}</div>;
  }

  return (
    <motion.div
      style={motionStyle}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
    >
      {children}
    </motion.div>
  );
}
