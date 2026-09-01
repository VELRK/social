import { randomUUID } from 'crypto';
import { WhatsAppHeaderType } from '@prisma/client';
import { absolutePublicUrl } from '../common/utils/public-urls';

export type MetaSendResult = {
  simulated: boolean;
  metaMessageId: string;
  error?: string;
};

export class MetaCloudAdapter {
  constructor(private readonly graphVersion = process.env.META_GRAPH_VERSION ?? 'v21.0') {}

  async sendTemplate(input: {
    accessToken?: string | null;
    phoneNumberId?: string | null;
    to: string;
    templateName: string;
    language: string;
    headerType: WhatsAppHeaderType;
    headerMediaUrl?: string | null;
    headerText?: string | null;
    bodyParams?: string[];
  }): Promise<MetaSendResult> {
    if (!input.accessToken || !input.phoneNumberId) {
      return { simulated: true, metaMessageId: `sim_${randomUUID()}` };
    }

    const components: Record<string, unknown>[] = [];
    if (input.headerType === WhatsAppHeaderType.IMAGE && input.headerMediaUrl) {
      components.push({
        type: 'header',
        parameters: [{ type: 'image', image: { link: absolutePublicUrl(input.headerMediaUrl) } }],
      });
    }
    if (input.headerType === WhatsAppHeaderType.VIDEO && input.headerMediaUrl) {
      components.push({
        type: 'header',
        parameters: [{ type: 'video', video: { link: absolutePublicUrl(input.headerMediaUrl) } }],
      });
    }
    if (input.headerType === WhatsAppHeaderType.TEXT && input.headerText) {
      components.push({
        type: 'header',
        parameters: [{ type: 'text', text: input.headerText }],
      });
    }
    if (input.bodyParams?.length) {
      components.push({
        type: 'body',
        parameters: input.bodyParams.map((text) => ({ type: 'text', text })),
      });
    }

    try {
      const res = await fetch(
        `https://graph.facebook.com/${this.graphVersion}/${input.phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${input.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: input.to,
            type: 'template',
            template: {
              name: input.templateName,
              language: { code: input.language },
              ...(components.length ? { components } : {}),
            },
          }),
        },
      );
      const json = (await res.json()) as { messages?: { id: string }[]; error?: { message?: string } };
      if (!res.ok) {
        return { simulated: false, metaMessageId: '', error: json.error?.message ?? `Meta API ${res.status}` };
      }
      return { simulated: false, metaMessageId: json.messages?.[0]?.id ?? randomUUID() };
    } catch (err) {
      return {
        simulated: false,
        metaMessageId: '',
        error: err instanceof Error ? err.message : 'Meta API failed',
      };
    }
  }
}
