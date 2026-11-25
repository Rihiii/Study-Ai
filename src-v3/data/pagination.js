export async function fetchAllPages(buildPage, pageSize = 1000) {
  if (typeof buildPage !== 'function') throw new Error('ページ取得関数が必要です。')
  const rows = []
  let offset = 0

  while (true) {
    const { data, error } = await buildPage(offset, offset + pageSize - 1)
    if (error) throw error

    const page = Array.isArray(data) ? data : []
    rows.push(...page)

    if (page.length < pageSize) break
    offset += pageSize
  }

  return rows
}
