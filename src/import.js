import { unzipSync } from 'fflate'

const MB = 1024 * 1024
const P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const REL = 'http://schemas.openxmlformats.org/package/2006/relationships'
const unsupported =
  'Use a picture-only PPTX with one large uncropped PNG or JPEG on white per page.'

function check(condition, message = unsupported) {
  if (!condition) throw new Error(message)
}

function unpack(bytes, paths) {
  check(bytes instanceof Uint8Array && bytes.length <= 30 * MB, 'Choose a PPTX up to 30 MB.')
  const wanted = new Set(paths)
  const seen = new Set()
  let total = 0
  return unzipSync(bytes, {
    filter({ name, size, originalSize, compression }) {
      // Check the entire archive before allocating each entry, including
      // unused notes, thumbnails and any other parts we do not extract.
      total += compression === 0 ? Math.max(size, originalSize) : originalSize
      check(
        total <= 65 * MB && seen.size < 2048,
        'The unpacked PPTX exceeds the import limit (65 MB).',
      )
      check(
        !seen.has(name.toLowerCase()) && !/(?:^|\/)\.\.?(?:\/|$)|^\/|[\\:\0]/.test(name),
        'Unsafe or duplicate PPTX entry.',
      )
      seen.add(name.toLowerCase())
      // Only inflate the requested parts, even for large decks. Paths come
      // from the fixed presentation entry point or the allowlist in target().
      return wanted.has(name)
    },
  })
}

function xml(files, path, root, ns = P) {
  const bytes = files[path]
  check(bytes?.length && bytes.length <= MB, 'Missing or oversized PPTX metadata.')
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text), 'Unsupported XML declarations.')
  check(typeof DOMParser !== 'undefined', 'PPTX import needs a browser XML parser.')
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  const el = doc.documentElement
  check(
    el?.namespaceURI === ns &&
      el.localName === root &&
      !doc.getElementsByTagName('parsererror').length,
  )
  return el
}

function one(parent, name, ns = P, optional = false) {
  const list = Array.from(parent.children).filter(
    (el) => el.localName === name && el.namespaceURI === ns,
  )
  check(list.length === 1 || (optional && !list.length))
  return list[0]
}

function only(parent, ns, ...names) {
  for (const el of parent.children) check(el.namespaceURI === ns && names.includes(el.localName))
}

function relPath(part) {
  return part.replace(/([^/]+)$/, '_rels/$1.rels')
}

function relations(files, part) {
  const links = new Map()
  const root = xml(files, relPath(part), 'Relationships', REL)
  only(root, REL, 'Relationship')
  for (const rel of root.children) {
    const id = rel.getAttribute('Id')
    const mode = rel.getAttribute('TargetMode')
    check(
      id && !links.has(id) && (!mode || mode === 'Internal'),
      'Unsupported or external PPTX link.',
    )
    links.set(id, rel)
  }
  return links
}

// Only conventional OPC part names are supported. Never follow a URL,
// decode escape sequences or resolve an arbitrary user-supplied path.
function target(rel, type) {
  check(rel?.getAttribute('Type') === R + '/' + type)
  const folder = type === 'image' ? 'media' : type === 'theme' ? 'theme' : type + 's'
  const raw = rel.getAttribute('Target') || ''
  const prefix = raw.startsWith('/ppt/') ? '/ppt/' : type === 'slide' ? '' : '../'
  check(raw.startsWith(prefix + folder + '/'))
  const name = raw.slice(prefix.length + folder.length + 1)
  check(/^[\w.-]+$/.test(name) && !name.includes('..'))
  check(type === 'image' ? /\.(png|jpe?g)$/i.test(name) : /\.xml$/.test(name))
  return 'ppt/' + folder + '/' + name
}

function number(el, key) {
  const raw = el.getAttribute(key)
  check(/^\d{1,12}$/.test(raw))
  return Number(raw)
}

function noTransform(el) {
  for (const key of ['flipH', 'flipV', 'rot']) {
    check(!el.hasAttribute(key) || ['0', 'false'].includes(el.getAttribute(key)))
  }
}

function checkGroup(tree) {
  const group = one(tree, 'grpSpPr', P, true)
  if (!group) return
  only(group, A, 'xfrm')
  const xfrm = one(group, 'xfrm', A, true)
  if (!xfrm) return
  noTransform(xfrm)
  only(xfrm, A, 'off', 'chOff', 'ext', 'chExt')
  for (const name of ['off', 'chOff']) {
    const off = one(xfrm, name, A)
    check(number(off, 'x') === 0 && number(off, 'y') === 0)
  }
  for (const dim of ['cx', 'cy']) {
    check(number(one(xfrm, 'ext', A), dim) === number(one(xfrm, 'chExt', A), dim))
  }
}

function imageFillId(fill) {
  only(fill, A, 'blip', 'srcRect', 'stretch')
  const blip = one(fill, 'blip', A)
  only(blip, A, 'extLst', 'lum')
  // PptxGenJS emits an empty luminance element on picture backgrounds.
  const lum = one(blip, 'lum', A, true)
  if (lum) check(!lum.attributes.length && !lum.children.length)
  check(!blip.hasAttributeNS(R, 'link') && !blip.querySelector('svgBlip, imgProps'))
  const stretch = one(fill, 'stretch', A)
  only(stretch, A, 'fillRect')
  for (const rect of [one(fill, 'srcRect', A, true), one(stretch, 'fillRect', A, true)]) {
    if (rect)
      for (const key of ['l', 't', 'r', 'b'])
        check(!rect.hasAttribute(key) || number(rect, key) === 0)
  }
  return blip.getAttributeNS(R, 'embed')
}

function pictureInfo(slide) {
  only(slide, P, 'cSld', 'clrMapOvr', 'extLst')
  const mapping = one(slide, 'clrMapOvr', P, true)
  if (mapping) only(mapping, A, 'masterClrMapping')
  check(!['0', 'false'].includes(slide.getAttribute('show')))
  const content = one(slide, 'cSld')
  only(content, P, 'bg', 'spTree', 'extLst')
  const tree = one(content, 'spTree')
  only(tree, P, 'nvGrpSpPr', 'grpSpPr', 'sp', 'pic', 'extLst')
  checkGroup(tree)
  const background = one(content, 'bg', P, true)
  const placeholder = one(tree, 'sp', P, true)
  let picturePresentation = false
  if (background) {
    only(background, P, 'bgPr')
    const props = one(background, 'bgPr')
    check(!['1', 'true'].includes(props.getAttribute('shadeToTitle')))
    const effects = one(props, 'effectLst', A, true)
    if (effects) check(!effects.children.length)
    const fill = one(props, 'blipFill', A, true)
    if (fill) {
      // A picture set via Format Background is the entire slide only when
      // there is no foreground content, including a second picture.
      only(props, A, 'blipFill', 'effectLst')
      only(tree, P, 'nvGrpSpPr', 'grpSpPr', 'extLst')
      return { id: imageFillId(fill) }
    }
    const solid = one(props, 'solidFill', A, true)
    if (solid) {
      only(props, A, 'solidFill', 'effectLst')
      only(solid, A, 'srgbClr')
      const color = one(solid, 'srgbClr', A)
      check(!color.children.length && /^ffffff$/i.test(color.getAttribute('val')))
    } else {
      only(props, A, 'noFill', 'effectLst')
      one(props, 'noFill', A)
    }
    if (placeholder) {
      // PowerPoint's "Picture Presentation" stores a hidden title placeholder
      // alongside the flattened image. Never discard a visible title.
      const nv = one(placeholder, 'nvSpPr')
      check(['1', 'true'].includes(one(nv, 'cNvPr').getAttribute('hidden')))
      const type = one(one(nv, 'nvPr'), 'ph').getAttribute('type')
      check(type === 'title' || type === 'ctrTitle')
      picturePresentation = true
    }
  }
  check(!placeholder || picturePresentation)
  const pic = one(tree, 'pic')
  only(pic, P, 'nvPicPr', 'blipFill', 'spPr')
  const nv = one(pic, 'nvPicPr', P, true)
  if (nv) {
    check(!nv.querySelector('hlinkClick, hlinkHover, videoFile, audioFile, media, ph'))
    check(!['1', 'true'].includes(one(nv, 'cNvPr').getAttribute('hidden')))
  }
  const shape = one(pic, 'spPr')
  only(shape, A, 'xfrm', 'prstGeom', 'noFill', 'ln')
  const line = one(shape, 'ln', A, true)
  if (line) {
    only(line, A, 'noFill')
    one(line, 'noFill', A)
  }
  check(one(shape, 'prstGeom', A).getAttribute('prst') === 'rect')
  const xfrm = one(shape, 'xfrm', A)
  noTransform(xfrm)
  only(xfrm, A, 'off', 'ext')
  const pos = one(xfrm, 'off', A),
    ext = one(xfrm, 'ext', A)
  return {
    id: imageFillId(one(pic, 'blipFill')),
    x: number(pos, 'x'),
    y: number(pos, 'y'),
    cx: number(ext, 'cx'),
    cy: number(ext, 'cy'),
    picturePresentation,
  }
}

function whiteTheme(bytes, master, part) {
  const map = one(master, 'clrMap')
  check(map.getAttribute('bg1') === 'lt1')
  const links = relations(unpack(bytes, [relPath(part)]), part)
  const themes = [...links.values()].filter((r) => r.getAttribute('Type') === R + '/theme')
  check(themes.length === 1)
  const name = target(themes[0], 'theme')
  const theme = xml(unpack(bytes, [name]), name, 'theme', A)
  const scheme = one(one(theme, 'themeElements', A), 'clrScheme', A)
  const light = one(scheme, 'lt1', A)
  const color = light.firstElementChild
  only(light, A, 'srgbClr', 'sysClr')
  check(light.children.length === 1 && !color.children.length)
  const value = color.getAttribute(color.localName === 'sysClr' ? 'lastClr' : 'val')
  check(/^ffffff$/i.test(value))
}

// A layout or master can add visible artwork behind a transparent image.
// Allow empty templates and template placeholders, but no actual artwork.
function checkTemplates(bytes, parents, hasMargins) {
  for (const [type, tag] of [
    ['slideLayout', 'sldLayout'],
    ['slideMaster', 'sldMaster'],
  ]) {
    const parts = new Set()
    for (const links of parents) {
      const matches = [...links.values()].filter(
        (rel) => rel.getAttribute('Type') === R + '/' + type,
      )
      check(matches.length <= 1)
      if (matches.length) parts.add(target(matches[0], type))
    }
    if (!parts.size) return
    const files = unpack(
      bytes,
      [...parts].flatMap((part) => (type === 'slideLayout' ? [part, relPath(part)] : [part])),
    )
    parents = []
    for (const part of parts) {
      const root = xml(files, part, tag)
      const mapping = one(root, 'clrMapOvr', P, true)
      if (mapping && hasMargins) only(mapping, A, 'masterClrMapping')
      const content = one(root, 'cSld')
      const tree = one(content, 'spTree')
      only(tree, P, 'nvGrpSpPr', 'grpSpPr', 'sp', 'extLst')
      for (const shape of tree.getElementsByTagNameNS(P, 'sp'))
        check(shape.getElementsByTagNameNS(P, 'ph').length)
      const bg = one(content, 'bg', P, true)
      if (bg) {
        only(bg, P, 'bgRef', 'bgPr')
        check(bg.children.length === 1)
        const ref = one(bg, 'bgRef', P, true)
        if (ref) {
          check(ref.getAttribute('idx') === '1001')
          const color = one(ref, 'schemeClr', A)
          check(color.getAttribute('val') === 'bg1' && !color.children.length)
        } else {
          const props = one(bg, 'bgPr')
          only(props, A, 'solidFill', 'effectLst')
          const effects = one(props, 'effectLst', A, true)
          check(!effects?.children.length)
          const fill = one(props, 'solidFill', A)
          only(fill, A, 'schemeClr', 'srgbClr')
          const color = fill.firstElementChild
          check(fill.children.length === 1 && !color.children.length)
          if (color.localName === 'srgbClr') check(/^ffffff$/i.test(color.getAttribute('val')))
          else {
            check(color.getAttribute('val') === 'bg1' && type === 'slideMaster')
            whiteTheme(bytes, root, part)
          }
        }
      }
      if (type === 'slideMaster' && hasMargins && (!bg || one(bg, 'bgRef', P, true)))
        whiteTheme(bytes, root, part)
      if (type === 'slideLayout') parents.push(relations(files, part))
    }
  }
}

function dimensions(data, png) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  if (png) {
    check(data.length >= 45 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a)
    check(view.getUint32(12) === 0x49484452 && view.getUint32(data.length - 8) === 0x49454e44)
    return [view.getUint32(16), view.getUint32(20)]
  }
  check(
    data.length > 10 && view.getUint16(0) === 0xffd8 && view.getUint16(data.length - 2) === 0xffd9,
  )
  for (let i = 2; i + 9 < data.length;) {
    check(data[i] === 0xff)
    const marker = data[i + 1],
      size = view.getUint16(i + 2)
    check(size >= 2 && i + size + 2 <= data.length && marker !== 0xda)
    if ([0xc0, 0xc1, 0xc2].includes(marker)) return [view.getUint16(i + 7), view.getUint16(i + 5)]
    i += 2 + size
  }
  throw new Error(unsupported)
}

export function selectSlideParts(parts, pageNumbers) {
  check(
    Array.isArray(pageNumbers) && pageNumbers.length > 0 && pageNumbers.length <= 10,
    'Choose 1–10 slides.',
  )
  const seen = new Set()
  return Array.from(pageNumbers, (n) => {
    check(
      Number.isInteger(n) && n > 0 && n <= parts.length && !seen.has(n),
      'Invalid or duplicate slide number.',
    )
    seen.add(n)
    return parts[n - 1]
  })
}

// Inspect only the presentation order. Slide XML, templates and image bytes
// are loaded in batches once the caller chooses page numbers (starting at 1).
export function inspectSlides(bytes) {
  const path = 'ppt/presentation.xml'
  const files = unpack(bytes, [path, relPath(path)])
  const doc = xml(files, path, 'presentation')
  const ids = one(doc, 'sldIdLst')
  only(ids, P, 'sldId')
  check(ids.children.length > 0 && ids.children.length <= 200, 'Choose a PPTX with 1–200 slides.')
  const size = one(doc, 'sldSz')
  const width = number(size, 'cx'),
    height = number(size, 'cy')
  check(width > 0 && height > 0)
  const links = relations(files, path)
  const parts = Array.from(ids.children, (id) =>
    target(links.get(id.getAttributeNS(R, 'id')), 'slide'),
  )
  check(new Set(parts).size === parts.length)
  return {
    count: parts.length,
    layout: { width, height },
    extract(pageNumbers) {
      return readPictures(bytes, selectSlideParts(parts, pageNumbers), width, height).map(
        ({ blob }) => blob,
      )
    },
    pictures(pageNumbers) {
      return readPictures(bytes, selectSlideParts(parts, pageNumbers), width, height)
    },
    async includeOtherSlides(pageNumbers, edited, progress) {
      const selected = selectSlideParts(parts, pageNumbers)
      check(edited.length === selected.length)
      const byPart = new Map(selected.map((part, i) => [part, edited[i]]))
      const rest = parts.filter((part) => !byPart.has(part))
      // Only include validated picture data. Never copy the input archive,
      // arbitrary relationships, hidden slides, notes or other Office parts.
      const pictures = readPictures(bytes, rest, width, height)
      const urls = new Map()
      let total = 0
      for (const [i, { blob: picture, frame }] of pictures.entries()) {
        // A single embedded picture may occur on many slides. PptxGenJS
        // adds one media entry per slide, so count each occurrence.
        total += picture.size
        check(total <= 30 * MB, 'Unedited pictures exceed 30 MB.')
        if (!urls.has(picture)) {
          const image = await createImageBitmap(picture, { resizeWidth: 1, resizeHeight: 1 })
          image.close()
          urls.set(picture, await pictureUrl(picture))
        }
        byPart.set(rest[i], { width, height, frame, boxes: [], background: urls.get(picture) })
        progress?.(i + 1)
      }
      return parts.map((part) => byPart.get(part))
    },
  }
}

function pictureUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function readPictures(bytes, parts, width, height) {
  const slides = unpack(
    bytes,
    parts.flatMap((part) => [part, relPath(part)]),
  )
  const links = parts.map((part) => relations(slides, part))
  const info = parts.map((part) => pictureInfo(xml(slides, part, 'sld')))
  const paths = info.map(({ id }, i) => target(links[i].get(id), 'image'))
  const hasMargins = info.some(({ x, y, cx, cy }) => x || y || (cx && (cx < width || cy < height)))
  checkTemplates(bytes, links, hasMargins)
  const files = unpack(bytes, paths)
  const images = new Map()
  return paths.map((path, i) => {
    if (!images.has(path)) {
      const data = files[path],
        png = /\.png$/i.test(path)
      check(data?.length)
      const [w, h] = dimensions(data, png)
      check(w > 0 && h > 0 && w * h <= 32000000, 'Choose pictures up to 32 megapixels.')
      images.set(path, { w, h, blob: new Blob([data], { type: png ? 'image/png' : 'image/jpeg' }) })
    }
    const { w, h, blob } = images.get(path)
    const { x = 0, y = 0, cx = width, cy = height, picturePresentation } = info[i]
    // Check geometry on every slide, even if it reuses the same image.
    // PowerPoint may round the page size on save. Tolerate at most a
    // quarter of a source pixel, capped at 1/16 pt (12,700 EMU per pt).
    check(cx > 0 && cy > 0)
    const flush =
      !x &&
      !y &&
      Math.abs(width - cx) <= Math.min(12700 / 16, width / (4 * w)) &&
      Math.abs(height - cy) <= Math.min(12700 / 16, height / (4 * h))
    if (!flush) {
      // A screenshot pasted into PowerPoint often leaves unequal white
      // margins. Use its placement on this slide, not the image aspect ratio.
      check(x + cx <= width && y + cy <= height)
      check(cx >= width / 2 && cy >= height / 2)
      check(Math.max(width / height, height / width) <= 9)
      check(Math.abs(w * cy - h * cx) <= 0.0025 * h * cx)
      return {
        blob,
        frame: {
          x: x / width,
          y: y / height,
          w: cx / width,
          h: cy / height,
          ratio: width / height,
        },
      }
    }
    // The Office picture-only exporter truncates raster dimensions.
    check(
      Math.abs(w * height - h * width) <= Math.max(width, height) * (picturePresentation ? 1 : 0.5),
    )
    return { blob }
  })
}

export function extractSlides(bytes) {
  const deck = inspectSlides(bytes)
  check(deck.count <= 10, 'Choose a PPTX with 1–10 slides.')
  return deck.extract(Array.from({ length: deck.count }, (_, i) => i + 1))
}
