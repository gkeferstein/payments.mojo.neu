/**
 * ID Generation Utility
 * KISS: Verwende CUIDs konsistent wie auth.mojo
 * 
 * Alle Services verwenden jetzt CUIDs statt UUIDs für Konsistenz.
 * Das eliminiert die Notwendigkeit für komplexe ID-Mapping-Logik.
 * 
 * WICHTIG: Prisma's cuid() generiert 25 Zeichen, @paralleldrive/cuid2 standard 24.
 * Wir verwenden die Standard-Länge von cuid2 (24), da beide kompatibel sind
 * und die Differenz minimal ist. Für maximale Kompatibilität könnte man
 * init({ length: 25 }) verwenden, aber das ist nicht notwendig.
 */

import { createId as cuid2CreateId } from '@paralleldrive/cuid2';

/**
 * Generate a new CUID
 * Consistent with auth.mojo's Prisma @default(cuid())
 * 
 * Note: Prisma cuid() generates 25 chars, cuid2 generates 24 chars by default.
 * Both are compatible CUID formats. We use cuid2's default (24) for simplicity.
 * 
 * @returns A new CUID string (e.g., "clxyz1234...") - 24 characters
 */
export function createId(): string {
  return cuid2CreateId();
}
