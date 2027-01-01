/* Rimpicciolisce una foto a 1800 px in JPEG. null: questo browser non sa aprirla (per esempio un HEIC fuori da iPhone). */
export async function shrink(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file)
  try {
    const pic = await createImageBitmap(file).catch(async () => { const i = new Image(); i.src = url; await i.decode(); return i }) // Safari apre gli HEIC solo così
    const [w, h] = pic instanceof ImageBitmap ? [pic.width, pic.height] : [pic.naturalWidth, pic.naturalHeight], k = Math.min(1, 1800 / Math.max(w, h)), c = document.createElement('canvas')
    c.width = Math.round(w * k); c.height = Math.round(h * k)
    c.getContext('2d')!.drawImage(pic, 0, 0, c.width, c.height)
    return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82))
  } catch { return null } finally { URL.revokeObjectURL(url) }
}
