import { z } from "zod";

/**
 * Disable Zod v4 JIT compilation (`new Function("")` probe) so strict CSPs
 * without `'unsafe-eval'` never emit or hit `eval` violations.
 */
if (!z.config().jitless) {
  z.config({ jitless: true });
}

export { z };
