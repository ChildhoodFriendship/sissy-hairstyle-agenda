import { describe, expect, it } from 'vitest';
import { parseVCardContacts } from './vcard-import';

describe('parseVCardContacts', () => {
  it('parses multiple cards and prefers a mobile phone number', () => {
    const file = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Lovelace;Ada;Byron;;;',
      'FN:Ada Byron Lovelace',
      'TEL;TYPE=HOME,VOICE:+39 041 1234567',
      'TEL;TYPE=CELL,VOICE:+39 333 1234567',
      'END:VCARD',
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Verdi;Anna;;;',
      'FN:Anna Verdi',
      'TEL;TYPE=CELL:0039 347 1234567',
      'END:VCARD',
    ].join('\r\n');

    expect(parseVCardContacts(file)).toEqual([
      { firstName: 'Ada Byron', lastName: 'Lovelace', phone: '+39 333 1234567' },
      { firstName: 'Anna', lastName: 'Verdi', phone: '0039 347 1234567' },
    ]);
  });

  it('unfolds continuation lines and unescapes vCard text', () => {
    const file = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:Marco De',
      ' Rossi',
      'N:O\\;Neil;Marco;;;',
      'TEL;TYPE=CELL:3331234567',
      'END:VCARD',
    ].join('\n');

    expect(parseVCardContacts(file)).toEqual([
      { firstName: 'Marco', lastName: 'O;Neil', phone: '3331234567' },
    ]);
  });

  it('keeps incomplete cards visible for validation instead of dropping them', () => {
    const file = [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Contatto senza numero',
      'END:VCARD',
    ].join('\r\n');

    expect(parseVCardContacts(file)).toEqual([
      { firstName: 'Contatto', lastName: 'senza numero', phone: '' },
    ]);
  });

  it('returns an empty list when the file contains no vCards', () => {
    expect(parseVCardContacts('not a vCard')).toEqual([]);
  });
});
