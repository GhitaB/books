const admin = document.querySelector('#admin')
const add = document.querySelector('#add')
const download = document.querySelector('#download')
const adminActions = document.querySelector('#admin-actions')
const search = document.querySelector('#search')
const grid = document.querySelector('#books')
const count = document.querySelector('#count')
const status = document.querySelector('#status')
const editor = document.querySelector('#editor')
const form = document.querySelector('#book-form')
const formError = document.querySelector('#form-error')
const readingSummary = document.querySelector('#reading-summary')
const readingStart = Date.parse(readingSummary.querySelector('time').dateTime)
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

let books = []
let loaded = false
let editingId = null

const formatId = id => String(id).padStart(4, '0')

function element(tag, text, className) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (className) node.className = className
  return node
}

function bookCard(book) {
  const card = element('article', undefined, 'card')
  const cover = element('div', undefined, 'cover')
  const image = element('img')
  image.alt = `Cover of ${book.title}`
  image.loading = 'lazy'
  image.addEventListener('error', () => {
    image.replaceWith(element('span', 'No cover'))
  }, { once: true })
  cover.append(image)
  image.src = './images/' + encodeURIComponent(book.image)

  const details = element('div', undefined, 'details')
  const updated = new Date(book.updated)
  const progress = element('progress')
  progress.max = book.pages
  progress.value = book.read
  progress.setAttribute('aria-label', 'Reading progress')
  details.append(element('h2', book.title))
  if (book.original_title) {
    details.append(element('p', `(${book.original_title})`, 'metadata'))
  }
  details.append(
    element('p', book.author),
    element('p', `${book.read} of ${book.pages} pages read`),
    progress,
    element('p', `ID ${formatId(book.id)}`, 'metadata'),
    element('p', book.isbn ? `ISBN ${book.isbn}` : 'ISBN unavailable', 'metadata'),
  )
  if (Number.isFinite(updated.getTime())) {
    const time = element('time', `Updated ${dateFormat.format(updated)}`, 'metadata')
    time.dateTime = updated.toISOString()
    details.append(time)
  }

  if (admin.checked) {
    const actions = element('div', undefined, 'actions')
    const edit = element('button', 'Edit', 'secondary')
    const remove = element('button', 'Delete', 'delete')
    edit.setAttribute('aria-label', `Edit ${book.title}`)
    remove.setAttribute('aria-label', `Delete ${book.title}`)
    edit.addEventListener('click', () => openEditor(book))
    remove.addEventListener('click', () => deleteBook(book))
    actions.append(edit, remove)
    details.append(actions)
  }
  card.append(cover, details)
  return card
}

function readingStats(catalog, today) {
  let total = 0
  let read = 0
  let readSinceStart = 0
  for (const book of catalog) {
    total += book.pages
    read += book.read
    readSinceStart += book.read - (book.read_before_start ?? 0)
  }

  const remaining = total - read
  // Compare calendar dates in UTC so daylight saving cannot change the day count.
  const calendarDate = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.max(0, (calendarDate - readingStart) / 86_400_000 + 1)
  const pace = days ? readSinceStart / days : 0
  const daysLeft = remaining === 0 ? 0 : pace > 0 ? Math.ceil(remaining / pace) : null

  return { total, read, remaining, days, pace, daysLeft }
}

function renderReadingSummary() {
  const { total, read, remaining, days, pace, daysLeft } = readingStats(books, new Date())
  const values = {
    'total-pages': numberFormat.format(total),
    'pages-read': numberFormat.format(read),
    'pages-remaining': numberFormat.format(remaining),
    'reading-days': numberFormat.format(days),
    'pages-per-day': days ? numberFormat.format(pace) : 'Starts November 27',
    'days-left': daysLeft === null ? 'No reading pace yet' : numberFormat.format(daysLeft),
  }
  for (const [id, value] of Object.entries(values)) {
    document.getElementById(id).textContent = value
  }
}

function render() {
  adminActions.hidden = !admin.checked
  add.disabled = !loaded || books.length >= 9999
  download.disabled = !loaded
  readingSummary.hidden = !loaded || !admin.checked
  if (!loaded) return
  if (admin.checked) renderReadingSummary()

  const query = search.value.trim().toLowerCase()
  const isbnQuery = query.replace(/[\s-]/g, '')
  const matches = books.filter(book => {
    const fields = [book.title, book.original_title ?? '', book.author, book.isbn, formatId(book.id)]
    return fields.some(field => field.toLowerCase().includes(query)) ||
      (isbnQuery && book.isbn.toLowerCase().replace(/[\s-]/g, '').includes(isbnQuery))
  })
  matches.sort((a, b) => a.id - b.id)
  count.textContent = query
    ? `${matches.length} of ${books.length} books`
    : `${books.length} ${books.length === 1 ? 'book' : 'books'}`
  grid.replaceChildren(...matches.map(bookCard))
  if (!matches.length) {
    grid.append(element('p', query ? 'No books match your search.' : 'Your bookshelf is empty.'))
  }
}

async function loadBooks() {
  const response = await fetch('./books.json', { cache: 'no-cache' })
  if (!response.ok) throw new Error(`books.json returned HTTP ${response.status}.`)
  return response.json()
}

function warnBeforeLeaving(event) {
  event.preventDefault()
  event.returnValue = true
}

function recordChange(message) {
  status.textContent = `${message} Download JSON to keep your changes.`
  window.addEventListener('beforeunload', warnBeforeLeaving)
  render()
}

function downloadBooks() {
  if (!loaded || !admin.checked) return
  const file = new Blob([JSON.stringify(books, null, 2) + '\n'], { type: 'application/json' })
  const url = URL.createObjectURL(file)
  const link = element('a')
  link.href = url
  link.download = 'books.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  window.removeEventListener('beforeunload', warnBeforeLeaving)
  status.textContent = 'Replace books.json in your repository with the downloaded file to publish your changes.'
}

function updateCoverName() {
  const id = form.elements.id.valueAsNumber
  document.querySelector('#cover-name').textContent =
    Number.isInteger(id) && id >= 1 && id <= 9999 ? `Cover file: images/${formatId(id)}.png` : ''
}

function openEditor(book) {
  if (!loaded || !admin.checked) return
  editingId = book?.id ?? null
  form.reset()
  const usedIds = new Set(books.map(entry => entry.id))
  let nextId = 1
  while (usedIds.has(nextId)) nextId++
  const fields = book ?? { id: nextId, title: '', author: '', pages: '', read: 0, isbn: '' }
  for (const name of ['id', 'title', 'original_title', 'author', 'pages', 'read', 'isbn']) {
    form.elements[name].value = fields[name] ?? ''
  }
  form.elements.read_before_start.value = fields.read_before_start ?? 0
  document.querySelector('#editor-title').textContent = book ? 'Edit book' : 'Add book'
  formError.textContent = ''
  updateCoverName()
  editor.showModal()
  form.elements.title.focus()
}

function deleteBook(book) {
  if (!admin.checked || !confirm(`Delete “${book.title}” from your library?`)) return
  books = books.filter(entry => entry.id !== book.id)
  recordChange('Book deleted.')
}

form.addEventListener('submit', event => {
  event.preventDefault()
  if (!loaded || !admin.checked) return

  const fields = new FormData(form)
  const id = form.elements.id.valueAsNumber
  const title = fields.get('title').trim()
  const originalTitle = fields.get('original_title').trim()
  const author = fields.get('author').trim()
  const pages = form.elements.pages.valueAsNumber
  const read = form.elements.read.valueAsNumber
  const baseline = form.elements.read_before_start
  const readBeforeStart = baseline.value === '' ? 0 : baseline.valueAsNumber
  if (!title || !author) {
    formError.textContent = 'Enter a title and author.'
    return
  }
  if (!Number.isSafeInteger(pages) || !Number.isSafeInteger(read) || read > pages) {
    formError.textContent = 'Enter valid page counts. Pages read cannot exceed total pages.'
    form.elements.read.focus()
    return
  }
  if (!Number.isSafeInteger(readBeforeStart) || readBeforeStart < 0 || readBeforeStart > read) {
    formError.textContent = 'Pages read before November 27 must be between zero and your current pages read.'
    baseline.focus()
    return
  }
  if (books.some(book => book.id === id && book.id !== editingId)) {
    formError.textContent = 'That book ID is already in use.'
    form.elements.id.focus()
    return
  }
  const book = {
    id, title, original_title: originalTitle, author, pages, read,
    read_before_start: readBeforeStart,
    updated: new Date().toISOString(),
    image: `${formatId(id)}.png`,
    isbn: fields.get('isbn').trim(),
  }
  if (editingId === null) books.push(book)
  else books[books.findIndex(entry => entry.id === editingId)] = book

  search.value = ''
  editor.close()
  recordChange(editingId === null ? 'Book added.' : 'Book updated.')
  if (editingId === null) add.focus()
})

document.querySelector('#cancel').addEventListener('click', () => editor.close())
form.elements.id.addEventListener('input', updateCoverName)
search.addEventListener('input', render)
admin.addEventListener('change', render)
add.addEventListener('click', () => openEditor())
download.addEventListener('click', downloadBooks)
render()
window.addEventListener('focus', () => {
  if (loaded && admin.checked) renderReadingSummary()
})

function showCatalog(result) {
  if (!Array.isArray(result) || !result.every(book =>
    book && Number.isInteger(book.id) && book.id >= 1 && book.id <= 9999 &&
    (!Object.hasOwn(book, 'original_title') || typeof book.original_title === 'string') &&
    ['title', 'author', 'isbn', 'image', 'updated'].every(field => typeof book[field] === 'string') &&
    Number.isSafeInteger(book.pages) && book.pages >= 1 &&
    Number.isSafeInteger(book.read) && book.read >= 0 && book.read <= book.pages &&
    (!Object.hasOwn(book, 'read_before_start') ||
      (Number.isSafeInteger(book.read_before_start) &&
        book.read_before_start >= 0 && book.read_before_start <= book.read))
  ) || new Set(result.map(book => book.id)).size !== result.length) {
    throw new Error('Expected a JSON array of books with valid fields and unique IDs.')
  }
  books = result
  loaded = true
  status.textContent = ''
  render()
}

if (location.protocol === 'file:') {
  const localCatalog = document.querySelector('#local-catalog')
  const picker = document.querySelector('#catalog-file')
  localCatalog.hidden = false
  status.textContent = 'Choose your books.json file to open the library.'
  picker.addEventListener('change', async () => {
    const file = picker.files[0]
    if (!file) return
    picker.disabled = true
    try {
      showCatalog(JSON.parse(await file.text()))
      localCatalog.hidden = true
    } catch (error) {
      status.textContent = `Could not open the catalog. ${error.message}`
      picker.value = ''
    } finally {
      picker.disabled = false
    }
  })
} else {
  status.textContent = 'Loading books…'
  loadBooks().then(showCatalog).catch(error => {
    status.textContent = `Could not load the library. ${error.message}`
  })
}
