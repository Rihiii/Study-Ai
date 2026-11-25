export const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ \u3000\t\n\r]/g, '')

export const normalizeAnswer = (value) => normalizeText(value).trim()
