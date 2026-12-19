const fs = require('fs')
const ExcelJS = require('exceljs')
const gallery = require('./gallery')
const title = 'Фотографии'

function write(book, items) {
  const sheet = book.addWorksheet(title)
  sheet.columns = [{header:'Файл',width:50},{header:'Изображение',width:32}]
  sheet.views = [{state:'frozen',ySplit:1}]
  const missing = []
  const names = new Set(items.flatMap(gallery.names))
  let bytes = 0
  for (const name of names) {
    const file = gallery.local(name)
    if (!file || !fs.existsSync(file)) { missing.push(name); continue }
    const buffer = fs.readFileSync(file)
    let extension
    try { extension = gallery.type(buffer) } catch { missing.push(name); continue }
    bytes += buffer.length
    if (bytes > 150*1024*1024) throw Error('Выберите меньше оборудования для экспорта с фотографиями')
    const row = sheet.addRow([name])
    if (extension === 'webp') {
      // Excel cannot render WebP reliably. Preserve the original in bounded cells.
      row.getCell(2).value = 'WebP'
      const parts = buffer.toString('base64').match(/.{1,30000}/g)
      parts.forEach((part,i)=>{
        sheet.getColumn(i+3).hidden = true
        row.getCell(i+3).value = part
      })
    } else {
      row.height = 105
      const imageId = book.addImage({buffer,extension})
      sheet.addImage(imageId,{tl:{col:1,row:row.number-1},ext:{width:180,height:135},editAs:'oneCell'})
    }
  }
  return missing
}

async function read(file) {
  const book = new ExcelJS.Workbook()
  await book.xlsx.readFile(file)
  const sheet = book.getWorksheet(title)
  const images = new Map()
  for (const image of sheet.getImages()) {
    const name = sheet.getRow(image.range.tl.nativeRow+1).getCell(1).text
    images.set(name,book.getImage(image.imageId).buffer)
  }
  sheet.eachRow(row=>{
    if (row.getCell(2).text==='WebP') images.set(row.getCell(1).text,Buffer.from(row.values.slice(3).join(''),'base64'))
  })
  return images
}

async function create(data, images, Equipment, warnings, imported) {
  const names = String(data.photo || '').split(/\r?\n/).map(v=>v.trim()).filter(Boolean)
  const files = []
  const fresh = new Map()
  try {
    for (const name of names) {
      if (imported.has(name)) files.push(imported.get(name))
      else if (images.has(name)) {
        if (!fresh.has(name)) fresh.set(name,gallery.store(images.get(name)))
        files.push(fresh.get(name))
      }
      else {
        const file = gallery.local(name)
        if (file && fs.existsSync(file)) files.push(name)
        else warnings.push({inventory_number:data.inventory_number,message:'Нет файла '+name})
      }
    }
    await Equipment.create({...data,...gallery.fields(files)})
    fresh.forEach((filename,key)=>imported.set(key,filename))
  } catch (err) {
    fresh.forEach(gallery.remove)
    throw err
  }
}
module.exports = {title,write,read,create}
