export interface VCardContact {
  firstName: string;
  lastName: string;
  phone: string;
}

interface VCardPhone {
  value: string;
  preferred: boolean;
  mobile: boolean;
  order: number;
}

export function parseVCardContacts(contents: string): VCardContact[] {
  const contacts: VCardContact[] = [];
  let card: string[] | null = null;

  for (const line of unfoldLines(contents)) {
    const marker = line.trim().toUpperCase();
    if (marker === 'BEGIN:VCARD') {
      card = [];
      continue;
    }
    if (marker === 'END:VCARD') {
      if (card) contacts.push(parseCard(card));
      card = null;
      continue;
    }
    if (card) card.push(line);
  }

  return contacts;
}

function parseCard(lines: readonly string[]): VCardContact {
  let formattedName = '';
  let structuredName = '';
  const phones: VCardPhone[] = [];

  for (const line of lines) {
    const separator = line.indexOf(':');
    if (separator < 1) continue;

    const descriptor = line.slice(0, separator);
    const value = line.slice(separator + 1);
    const [rawProperty, ...rawParameters] = descriptor.split(';');
    const property = rawProperty.split('.').at(-1)?.toUpperCase();
    const parameters = rawParameters.join(';');
    const decoded = decodePropertyValue(value, parameters, property !== 'N');

    if (property === 'FN') formattedName ||= decoded;
    if (property === 'N') structuredName ||= decoded;
    if (property === 'TEL' && decoded.trim()) {
      const tokens = parameters.split(/[;,]/).map((token) => token.trim().replace(/"/g, '').toUpperCase());
      phones.push({
        value: decoded.replace(/^tel:/i, '').trim(),
        preferred: tokens.some((token) => token === 'PREF' || token === 'PREF=1' || token === 'TYPE=PREF'),
        mobile: tokens.some((token) => ['CELL', 'MOBILE'].includes(token.replace(/^TYPE=/, ''))),
        order: phones.length,
      });
    }
  }

  const nameParts = structuredName ? splitEscaped(structuredName, ';').map(unescapeText) : [];
  const familyName = [nameParts[0], nameParts[4]].map((part) => part?.trim()).filter(Boolean).join(' ');
  const givenName = [nameParts[3], nameParts[1], nameParts[2]].map((part) => part?.trim()).filter(Boolean).join(' ');
  const fallbackName = unescapeText(formattedName).trim().split(/\s+/).filter(Boolean);
  const firstName = givenName || fallbackName[0] || '';
  const fallbackFamilyName = fallbackName.slice(Math.max(1, givenName.split(/\s+/).filter(Boolean).length)).join(' ');
  const lastName = familyName || fallbackFamilyName;
  const phone = phones.sort((left, right) =>
    Number(right.preferred) - Number(left.preferred) ||
    Number(right.mobile) - Number(left.mobile) ||
    left.order - right.order,
  )[0]?.value ?? '';

  return { firstName, lastName, phone };
}

function unfoldLines(contents: string): string[] {
  const physicalLines = contents.replace(/\r\n?/g, '\n').split('\n');
  const logicalLines: string[] = [];

  for (const line of physicalLines) {
    const previousIndex = logicalLines.length - 1;
    const previous = logicalLines[previousIndex] ?? '';
    if (/^[ \t]/.test(line) && previousIndex >= 0) {
      logicalLines[previousIndex] += line.slice(1);
    } else if (previous.endsWith('=') && /(?:^|;)ENCODING\s*=\s*QUOTED-PRINTABLE/i.test(previous.split(':', 1)[0])) {
      logicalLines[previousIndex] = previous.slice(0, -1) + line;
    } else {
      logicalLines.push(line);
    }
  }

  return logicalLines;
}

function decodePropertyValue(value: string, parameters: string, unescape = true): string {
  const decoded = /(?:^|;)ENCODING\s*=\s*QUOTED-PRINTABLE/i.test(parameters)
    ? decodeQuotedPrintable(value)
    : value;
  return unescape ? unescapeText(decoded) : decoded;
}

function decodeQuotedPrintable(value: string): string {
  const bytes: number[] = [];
  for (let index = 0; index < value.length;) {
    const match = /^=([\da-f]{2})/i.exec(value.slice(index));
    if (match) {
      bytes.push(Number.parseInt(match[1], 16));
      index += 3;
      continue;
    }
    const codePoint = value.codePointAt(index) ?? 0;
    const character = String.fromCodePoint(codePoint);
    bytes.push(...new TextEncoder().encode(character));
    index += character.length;
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function splitEscaped(value: string, separator: string): string[] {
  const parts: string[] = [];
  let current = '';
  let escaped = false;

  for (const character of value) {
    if (escaped) {
      current += `\\${character}`;
      escaped = false;
    } else if (character === '\\') {
      escaped = true;
    } else if (character === separator) {
      parts.push(current);
      current = '';
    } else {
      current += character;
    }
  }

  if (escaped) current += '\\';
  parts.push(current);
  return parts;
}

function unescapeText(value: string): string {
  return value.replace(/\\([nN,;:\\])/g, (_match, escaped: string) =>
    escaped.toLowerCase() === 'n' ? '\n' : escaped,
  );
}
