import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config';

export interface Mail { to: string; subject: string; text: string }

/** Fora de produção guardamos as últimas mensagens em memória (útil nos testes e no desenvolvimento). */
export const outbox: Mail[] = [];

let transport: Transporter | null = null;

/** Envia o e-mail. Sem SMTP_URL não envia e devolve false; fora de produção o texto (com o link) vai para o log e para `outbox`. */
export async function sendMail(mail: Mail): Promise<boolean> {
  if (!config.SMTP_URL) {
    if (config.NODE_ENV !== 'production') {
      outbox.push(mail);
      if (outbox.length > 20) outbox.shift();
    }
    if (config.NODE_ENV === 'production') {
      // em produção o texto não vai para o log: ele traz o link que dá acesso à conta
      console.warn(`[e-mail não enviado: SMTP_URL não configurado] Para: ${mail.to} | ${mail.subject}`);
    } else {
      console.log(`[e-mail não enviado: SMTP_URL não configurado] Para: ${mail.to} | ${mail.subject}\n${mail.text}`);
    }
    return false;
  }
  transport ??= nodemailer.createTransport(config.SMTP_URL);
  await transport.sendMail({ from: config.MAIL_FROM, ...mail });
  return true;
}
