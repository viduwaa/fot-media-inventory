"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

export function useStepMotion() {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  return { ready, reduce: Boolean(reduce) };
}
