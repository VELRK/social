import type { ChannelType } from "@ai-business-saas/shared-types";

export interface ChannelCapabilities {
  canReceiveComments: boolean;
  canReplyToComments: boolean;
  canReceiveMessages: boolean;
  canSendMessages: boolean;
  canGetUserIdentity: boolean;
}

export const CHANNEL_CAPABILITIES: Record<ChannelType, ChannelCapabilities> = {
  instagram: {
    canReceiveComments: true,
    canReplyToComments: true,
    canReceiveMessages: true,
    canSendMessages: true,
    canGetUserIdentity: true,
  },
  facebook: {
    canReceiveComments: true,
    canReplyToComments: true,
    canReceiveMessages: true,
    canSendMessages: true,
    canGetUserIdentity: true,
  },
  youtube: {
    canReceiveComments: true,
    canReplyToComments: false,
    canReceiveMessages: false,
    canSendMessages: false,
    canGetUserIdentity: true,
  },
  whatsapp: {
    canReceiveComments: false,
    canReplyToComments: false,
    canReceiveMessages: true,
    canSendMessages: true,
    canGetUserIdentity: true,
  },
  website: {
    canReceiveComments: false,
    canReplyToComments: false,
    canReceiveMessages: true,
    canSendMessages: true,
    canGetUserIdentity: true,
  },
  mobile: {
    canReceiveComments: false,
    canReplyToComments: false,
    canReceiveMessages: true,
    canSendMessages: true,
    canGetUserIdentity: true,
  },
  voice: {
    canReceiveComments: false,
    canReplyToComments: false,
    canReceiveMessages: true,
    canSendMessages: false,
    canGetUserIdentity: false,
  },
};

export function getChannelCapabilities(channel: ChannelType): ChannelCapabilities {
  return CHANNEL_CAPABILITIES[channel];
}

export function assertChannelCapability(
  channel: ChannelType,
  action: keyof ChannelCapabilities
): void {
  const caps = getChannelCapabilities(channel);
  if (!caps[action]) {
    throw new Error(`Channel ${channel} does not support ${action}`);
  }
}
