/**
 * Logger - KISS Version
 * 
 * Einfaches strukturiertes Logging ohne Klassen-Overhead.
 * In Production: Nur Errors. In Development: Alles.
 */

const fmt = (level: string, msg: string, ctx?: string) =>
  `[${level}]${ctx ? `[${ctx}]` : ''} ${msg}`;

const isDev = () => process.env.NODE_ENV === 'development';

export const logger = {
  debug: (msg: string, ctx?: string, data?: unknown) =>
    isDev() && console.debug(fmt('DEBUG', msg, ctx), data ?? ''),

  info: (msg: string, ctx?: string, data?: unknown) =>
    isDev() && console.info(fmt('INFO', msg, ctx), data ?? ''),

  warn: (msg: string, ctx?: string, data?: unknown) =>
    isDev() && console.warn(fmt('WARN', msg, ctx), data ?? ''),

  error: (msg: string, ctx?: string, data?: unknown) =>
    console.error(fmt('ERROR', msg, ctx), data ?? ''),
};
