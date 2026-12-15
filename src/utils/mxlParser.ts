import JSZip, { type JSZipObject } from 'jszip'

export interface ExtractedMxlResult {
  xmlContent: string
  entryPath: string
}

/**
 * 归一化压缩包内部路径（统一斜杠并去除前导 ./ 或 /）
 */
function normalizeZipPath(rawPath: string): string {
  return rawPath
    .trim()
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/^\/+/, '')
}

/**
 * 根据路径在 JSZip 实例中查找文件条目（支持精确匹配、URL 解码匹配及忽略大小写匹配）
 */
function findZipEntry(zip: JSZip, targetPath: string): JSZipObject | null {
  const normalized = normalizeZipPath(targetPath)
  if (!normalized) return null

  const direct = zip.file(normalized)
  if (direct && !direct.dir) return direct

  let decoded = normalized
  try {
    decoded = decodeURIComponent(normalized)
  } catch {
    // 忽略非法百分号编码
  }

  if (decoded !== normalized) {
    const decodedEntry = zip.file(decoded)
    if (decodedEntry && !decodedEntry.dir) return decodedEntry
  }

  const lowerTargets = new Set([normalized.toLowerCase(), decoded.toLowerCase()])
  for (const [entryName, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue
    const cleanName = normalizeZipPath(entryName).toLowerCase()
    if (lowerTargets.has(cleanName)) {
      return entry
    }
  }

  return null
}

/**
 * 将原始字节数组自动按 BOM 或 XML 声明编码解码为字符串（兼容 UTF-8 / UTF-16LE / UTF-16BE）
 */
export function decodeXmlBytes(bytes: Uint8Array): string {
  if (bytes.length === 0) return ''

  // 1. 优先识别 UTF-16LE / UTF-16BE / UTF-8 BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2))
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3))
  }

  // 2. 无 BOM 时探测是否缺少 BOM 的 UTF-16（大量空字节分布）
  const sampleLen = Math.min(bytes.length, 64)
  let evenNulls = 0
  let oddNulls = 0
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) {
      if (i % 2 === 0) evenNulls++
      else oddNulls++
    }
  }
  if (oddNulls > sampleLen / 4 && evenNulls === 0) {
    return new TextDecoder('utf-16le').decode(bytes)
  }
  if (evenNulls > sampleLen / 4 && oddNulls === 0) {
    return new TextDecoder('utf-16be').decode(bytes)
  }

  // 3. 默认 UTF-8 解码，并检查 XML 头部显式编码声明（如 ISO-8859-1）
  const utf8Text = new TextDecoder('utf-8').decode(bytes)
  const encodingMatch = utf8Text.slice(0, 200).match(/encoding\s*=\s*["']([^"']+)["']/i)
  if (encodingMatch) {
    const declaredEncoding = encodingMatch[1].trim().toLowerCase()
    if (declaredEncoding && declaredEncoding !== 'utf-8' && declaredEncoding !== 'utf8') {
      try {
        return new TextDecoder(declaredEncoding).decode(bytes)
      } catch {
        // 浏览器不支持该编码时回退至 UTF-8
      }
    }
  }

  return utf8Text
}

/**
 * 从 META-INF/container.xml 解析主 MusicXML 的 full-path
 * 使用 DOMParser（浏览器环境）并在非 DOM 环境提供正则兜底，便于自动化测试复用
 */
function parseRootfilePathsFromContainerXml(containerXml: string): string[] {
  const candidates: Array<{ path: string; priority: number }> = []

  const pushCandidate = (fullPath: string | null, mediaType: string | null) => {
    const cleanPath = fullPath?.trim()
    if (!cleanPath) return

    const lowerPath = cleanPath.toLowerCase()
    const lowerMedia = (mediaType || '').toLowerCase()

    // 根据 MusicXML Container 规范计算优先级
    let priority = 3
    if (lowerMedia.includes('musicxml') && !lowerMedia.includes('compressed')) {
      priority = 0
    } else if (lowerPath.endsWith('.musicxml')) {
      priority = 1
    } else if (lowerPath.endsWith('.xml')) {
      priority = 2
    } else if (lowerMedia.includes('xml')) {
      priority = 2
    }

    candidates.push({ path: cleanPath, priority })
  }

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser()
    const doc = parser.parseFromString(containerXml, 'text/xml')
    if (doc.getElementsByTagName('parsererror').length === 0) {
      const rootfiles = Array.from(doc.getElementsByTagName('rootfile'))
      for (const node of rootfiles) {
        pushCandidate(node.getAttribute('full-path'), node.getAttribute('media-type'))
      }
    }
  }

  // 若 DOMParser 不可用或未能解析出节点，使用属性正则兜底
  if (candidates.length === 0) {
    const tagRegex = /<rootfile\b([^>]*)\/?>/gi
    let match: RegExpExecArray | null
    while ((match = tagRegex.exec(containerXml)) !== null) {
      const attrs = match[1]
      const fullPathMatch = attrs.match(/full-path\s*=\s*["']([^"']+)["']/i)
      const mediaTypeMatch = attrs.match(/media-type\s*=\s*["']([^"']+)["']/i)
      pushCandidate(fullPathMatch?.[1] ?? null, mediaTypeMatch?.[1] ?? null)
    }
  }

  return candidates
    .sort((a, b) => a.priority - b.priority)
    .map((item) => item.path)
}

/**
 * 兜底扫描压缩包内最可能是主乐谱的 .musicxml / .xml 文件
 */
function findFallbackScoreEntry(zip: JSZip): JSZipObject | null {
  const candidates: Array<{ entry: JSZipObject; priority: number; depth: number }> = []

  for (const [rawName, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue
    const cleanName = normalizeZipPath(rawName)
    const lowerName = cleanName.toLowerCase()

    // 排除元数据目录、macOS 资源目录及隐藏文件
    if (
      lowerName.startsWith('meta-inf/') ||
      lowerName.startsWith('__macosx/') ||
      lowerName.split('/').some((seg) => seg.startsWith('._'))
    ) {
      continue
    }

    const baseName = lowerName.split('/').pop() || ''
    if (baseName === 'container.xml') continue

    if (lowerName.endsWith('.musicxml')) {
      candidates.push({ entry, priority: 0, depth: cleanName.split('/').length })
    } else if (lowerName.endsWith('.xml')) {
      candidates.push({ entry, priority: 1, depth: cleanName.split('/').length })
    }
  }

  if (candidates.length === 0) return null

  // 优先选 .musicxml、其次目录层级更浅的文件
  candidates.sort((a, b) => a.priority - b.priority || a.depth - b.depth)
  return candidates[0].entry
}

/**
 * 在浏览器端解压 .mxl（Compressed MusicXML）压缩乐谱包并提取主 MusicXML 文本
 */
export async function extractMusicXmlFromMxl(
  input: Blob | ArrayBuffer | Uint8Array
): Promise<ExtractedMxlResult> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(input)
  } catch {
    throw new Error('无法解压 .mxl 文件：文件不是有效的 ZIP 压缩包或已损坏')
  }

  // 1. 优先按 MusicXML Container 标准解析 META-INF/container.xml
  const containerEntry = findZipEntry(zip, 'META-INF/container.xml')
  let targetEntry: JSZipObject | null = null

  if (containerEntry) {
    const containerBytes = await containerEntry.async('uint8array')
    const containerXml = decodeXmlBytes(containerBytes)
    const rootfilePaths = parseRootfilePathsFromContainerXml(containerXml)

    for (const rootPath of rootfilePaths) {
      const matched = findZipEntry(zip, rootPath)
      if (matched) {
        targetEntry = matched
        break
      }
    }
  }

  // 2. 若缺少 container.xml 或指向路径失效，启用压缩包内扫描兜底
  if (!targetEntry) {
    targetEntry = findFallbackScoreEntry(zip)
  }

  if (!targetEntry) {
    throw new Error('该 .mxl 压缩包中未找到有效的 .musicxml 或 .xml 乐谱主文件')
  }

  const xmlBytes = await targetEntry.async('uint8array')
  const xmlContent = decodeXmlBytes(xmlBytes).trim()

  if (!xmlContent) {
    throw new Error(`压缩包内的乐谱文件「${targetEntry.name}」内容为空`)
  }

  return {
    xmlContent,
    entryPath: targetEntry.name,
  }
}
