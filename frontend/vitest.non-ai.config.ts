import { mergeConfig } from "vitest/config";
import base from "./vitest.config";

// Keep the normal suite intact; provide a reproducible scope for non-AI QA.
export default mergeConfig(base, {
  test: {
    exclude: [
      "tests/components/*AssistantPanel.test.tsx",
      "tests/components/ImageProposalResolution.test.tsx",
      "tests/unit/assistant-api.test.mjs",
      "tests/unit/image-api.test.mjs",
    ],
    // WorldWorkspace mixes forum/entity tests with four AI-only scenarios.
    testNamePattern: /^(?!.*(?:renders the assistant panel|previews and approves an image proposal|resolves an image conflict)).*$/,
    coverage: {
      exclude: ["src/ai-assistant/**"],
      reportsDirectory: "coverage/non-ai",
    },
  },
});
