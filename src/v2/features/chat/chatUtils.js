export const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ 　\\t\\n\\r]/g, '')

export const normalizeAnswer = (value) => normalizeText(value).trim()
