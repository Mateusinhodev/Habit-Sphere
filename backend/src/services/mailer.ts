import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config';

export interface Mail { to: string; subject: string; text: string }

/** Fora de produção guardamos as últimas mensagens em memória (útil nos testes e no desenvolvimento). */
export const outbox: Mail[] = [];

let transport: Transporter | null = null;

/** Envia o e-mail. Sem SMTP_URL, só registra no log do servidor e devolve false. */
export async function sendMail(mail: Mail): Promise<boolean> {
  if (!config.SMTP_URL) {
    if (config.NODE_ENV !== 'production') {
      outbox.push(mail);
      if (outbox.length > 20) outbox.shift();
    }
    console.log(`[e-mail não enviado: SMTP_URL não configurado] Para: ${mail.to} | ${mail.subject}\n${mail.text}`);
    return false;
  }
  transport ??= nodemailer.createTransport(config.SMTP_URL);
  await transport.sendMail({ from: config.MAIL_FROM, ...mail });
  return true;
}
