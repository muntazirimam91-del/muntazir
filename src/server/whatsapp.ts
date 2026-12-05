import { db } from '../db/index.ts';
import { notificationLogs } from '../db/schema.ts';

export interface NotificationPayload {
  recipientName: string;
  recipientPhone: string;
  category: 'admission' | 'attendance' | 'fee_reminder' | 'notice' | 'payment_receipt';
  message: string;
  channel?: 'whatsapp' | 'sms';
}

export function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export async function sendWhatsAppNotification(payload: NotificationPayload) {
  const channel = payload.channel ?? 'whatsapp';
  const normalizedPhone = normalizePhoneNumber(payload.recipientPhone);
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  let deliveryStatus: 'sent' | 'queued' = 'queued';
  let externalMessageId = '';

  if (channel === 'whatsapp' && accessToken && phoneNumberId && normalizedPhone.length >= 10) {
    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedPhone,
            type: 'text',
            text: { body: payload.message },
          }),
        }
      );

      if (response.ok) {
        const data = (await response.json()) as { messages?: Array<{ id?: string }> };
        deliveryStatus = 'sent';
        externalMessageId = data.messages?.[0]?.id ?? '';
      }
    } catch (err) {
      console.error('WhatsApp Cloud API dispatch error:', err);
    }
  }

  try {
    const inserted = await db
      .insert(notificationLogs)
      .values({
        channel,
        recipientName: payload.recipientName,
        recipientPhone: payload.recipientPhone,
        category: payload.category,
        message: payload.message,
        deliveryStatus,
        externalMessageId,
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Failed to persist notification log:', error);
    return null;
  }
}
