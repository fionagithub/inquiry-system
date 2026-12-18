export function mapInquiry(row) {
  if (!row) return null
  return {
    id: row.id,
    productName: row.product_name,
    spec: row.spec,
    quantity: row.quantity,
    contact: row.contact,
    remark: row.remark,
    price: row.price == null ? null : Number(row.price),
    quoteNote: row.quote_note,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function parseJsonArray(value) {
  if (Array.isArray(value)) return value
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function mapFileList(row) {
  return {
    id: row.id,
    originalName: row.original_name,
    mimeType: row.mime_type,
    category: row.category,
    size: row.size,
    sheetName: row.sheet_name,
    rowCount: row.row_count,
    downloadCount: row.download_count,
    createdAt: row.created_at,
  }
}

export function serializeFile(row, intent = null) {
  return {
    ...mapFileList(row),
    columns: parseJsonArray(row.columns_json),
    rows: parseJsonArray(row.rows_json),
    intent,
    rawUrl: `/api/files/${row.id}/raw`,
    downloadUrl: `/api/files/${row.id}/download`,
  }
}
