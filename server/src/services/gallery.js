const fs = require('fs')
const path = require('path')
const {randomUUID} = require('crypto')
const {PHOTOS_DIR,unlinkSafe} = require('../utils/fileUtils')

const names = item => [item.photo, ...(item.extra_photos || [])].filter(Boolean)
const fields = ([photo = '', ...extra_photos]) => ({photo, extra_photos})
function local(name) {
  if (typeof name !== 'string' || /[\\/:]/.test(name) || !/\.(jpe?g|gif|png|webp)$/i.test(name)) return null
  return path.join(PHOTOS_DIR,name)
}
function remove(name) {
  const file = local(name)
  if (file) unlinkSafe(file)
}
function type(buf) {
  if (buf.length > 5*1024*1024) throw Error('Размер одного фото не должен превышать 5 МБ')
  if (buf[0]===255 && buf[1]===216 && buf[2]===255) return 'jpeg'
  if (buf.subarray(0,8).toString('hex')==='89504e470d0a1a0a') return 'png'
  if (/^GIF8[79]a/.test(buf.subarray(0,6).toString())) return 'gif'
  if (buf.toString('ascii',0,4)==='RIFF' && buf.toString('ascii',8,12)==='WEBP') return 'webp'
  throw Error('Поддерживаются фотографии JPEG, PNG, GIF и WebP')
}
function store(buf) {
  const filename = randomUUID()+'.'+type(buf)
  fs.writeFileSync(local(filename),buf,{flag:'wx'})
  return filename
}
async function removeUnused(names, Equipment) {
  const {Op} = require('sequelize')
  for (const name of names) {
    const used = await Equipment.count({where:{[Op.or]:[{photo:name},{extra_photos:{[Op.contains]:[name]}}]}})
    if (!used) remove(name)
  }
}
async function upload(ctx, Equipment) {
  const {id, keep} = ctx.params
  const files = ctx.params.files || [ctx.params.file || ctx.meta.file].filter(Boolean)
  const created = []
  let removed = []
  try {
    const saved = await Equipment.sequelize.transaction(async transaction => {
      const item = await Equipment.findByPk(id,{transaction,lock:transaction.LOCK.UPDATE})
      if (!item) throw Error('Оборудование не найдено')
      const before = names(item)
      const retained = keep == null ? [] : JSON.parse(keep)
      if (!Array.isArray(retained) || retained.some(n=>!before.includes(n))) throw Error('Список фото изменился. Откройте карточку заново.')
      if (!files.length && keep == null) throw Error('Файл не передан')
      if (files.length + retained.length > 12) throw Error('Допускается до 12 фотографий')
      for (const file of files) created.push(store(await fs.promises.readFile(file.path)))
      removed = before.filter(n=>!retained.includes(n))
      const data = fields([...retained,...created])
      await item.update({...data,updated_by:ctx.meta.user?.id},{transaction})
      return data
    })
    await removeUnused(removed,Equipment).catch(err=>console.warn(err.message))
    return {success:true,...saved}
  } catch (e) {
    created.forEach(remove)
    throw e
  }
}
module.exports = {names,fields,local,remove,type,store,upload,removeUnused}
