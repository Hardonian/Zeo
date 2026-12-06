// SPDX-License-Identifier: Apache-2.0
// Hardonian Zeo — Fail-closed recursive agent policy (Cedar v4)
permit(
  principal,
  action == Zeo::Action::"spawn_node",
  resource
) when {
  context.currentDepth < context.maxDepth &&
  context.remainingTokens > 0 &&
  context.requestedCapability in context.parentCapabilities
};
