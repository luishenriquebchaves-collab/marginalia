// Faz o que o usuário faria no iPhone. Rode "npm run build" antes; depois "npm run e2e".
const { chromium, devices } = require('playwright')
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert')
const dist = path.join(__dirname, '../../dist'), shots = process.env.SHOTS
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const server = http.createServer((q, r) => {
  // em uma subpasta, como no GitHub Pages
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/^\/marginalia\//, '') || 'index.html')
  if (!q.url.startsWith('/marginalia/') || !fs.existsSync(f)) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }).end(fs.readFileSync(f))
})
// voz simulada: cada frase dura 60 ms
const fakeVoice = () => {
  const v = { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'sam', default: true }
  window.__spoken = []
  let t
  Object.defineProperty(window, 'speechSynthesis', { value: {
    getVoices: () => [v], addEventListener() {}, removeEventListener() {}, cancel() { clearTimeout(t) },
    speak(u) { window.__spoken.push([u.text, u.rate]); t = setTimeout(() => { u.onstart?.(); t = setTimeout(() => u.onend?.(), 60) }, 5) },
  } })
  window.SpeechSynthesisUtterance = class { constructor(x) { this.text = x } }
}
const day = (n) => new Date(2027, 0, n, 6, 0) // 6/1/2027 é quarta

;(async () => {
  await new Promise((r) => server.listen(0, r))
  const url = `http://localhost:${server.address().port}/marginalia/`
  const browser = await chromium.launch()
  const { defaultBrowserType, ...iphone } = devices['iPhone 13']
  const context = await browser.newContext({ ...iphone, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] })
  context.setDefaultTimeout(8000)
  const problems = []; process.on('exit', (c) => c && console.log('Erros na página:', problems))
  let page
  const open = async (n) => {
    if (page) await page.close()
    page = await context.newPage()
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    await page.clock.setFixedTime(day(n))
    await page.goto(url)
    await page.getByRole('heading', { level: 1 }).waitFor()
  }
  const tap = (name, exact = true) => page.getByRole('button', { name, exact }).first().click()
  const see = (t) => page.getByText(t, { exact: false }).first().waitFor()
  const shot = async (n) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert(wide <= 0, `${n}: tela passa ${wide}px da largura`)
    if (shots) await page.screenshot({ path: `${shots}/${n}.png` })
  }
  const ok = (m) => console.log('✓', m)

  await context.addInitScript(fakeVoice)
  await open(6)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(async () => (await caches.keys()).length > 0)
  await context.setOffline(true)
  server.closeAllConnections(); await new Promise((r) => server.close(r))
  await open(6)
  await page.evaluate(() => document.fonts.ready)
  assert(await page.evaluate(() => document.fonts.check('16px Literata')))
  await shot('1-hoje')
  ok('abre sem internet, com o servidor desligado')

  await tap('Começar a sessão de hoje')
  await see('Nada para revisar hoje'); await shot('2-revisao-vazia')
  await tap('Ir para a leitura')
  await shot('3-leitura')
  await tap('Actually'); await see('na verdade'); await see('Falso cognato'); await shot('4-ficha')
  await tap('Guardar')
  for (const w of ['judge', 'earned', 'furniture', 'ladder', 'slipped', 'hang', 'curtains']) { await tap(w); await tap('Guardar'); await see('Guardada (tocar') }
  await see('8 de 8 guardadas')
  await tap('accident'); await tap('Guardar'); await see('é o máximo'); await shot('5-limite')
  await tap('Fechar')
  ok('toca, traduz, guarda e respeita o limite de 8')

  // fechar no meio
  await open(6)
  await tap('Continuar a sessão'); await see('8 de 8 guardadas')
  await page.getByText('Passado simples:').scrollIntoViewIfNeeded(); await shot('6-gramatica')
  ok('fechou no meio e voltou ao mesmo ponto')

  await tap('Ir para a escuta')
  await tap('Lenta'); await tap('Ouvir'); await page.waitForFunction(() => document.querySelector('.now')?.textContent.includes('married'))
  await shot('7-escuta')
  await page.getByRole('button', { name: 'Ouvir', exact: true }).waitFor()
  const spoken = await page.evaluate(() => window.__spoken)
  assert.equal(spoken.length, 17); assert(spoken.every((s) => s[1] === 0.75))
  ok('áudio lê as 17 frases em ordem, na velocidade escolhida')
  await tap('Ir para o teste')

  const lesson = JSON.parse(fs.readFileSync(path.join(__dirname, '../../content/books/ivan-ilyich.json'))).lessons[0]
  for (const [i, q] of lesson.questions.entries()) {
    await see(q.prompt)
    await tap(q.options[i === 3 ? 0 : q.answer], false)
    await see(q.explanation)
    if (i === 3) await shot('8-teste')
    await tap(i < 4 ? 'Próxima pergunta' : 'Ver o resultado')
  }
  await see('4 de 5 certas'); await tap('Ir para a escrita')
  await page.locator('#writing').fill('When I was younger, I wanted a big car. I buyed it.')
  await tap('Discutir com o Claude'); await see('Texto copiado')
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  assert(clip.includes('I buyed it') && clip.includes('uma pergunta por vez') && clip.includes(lesson.paragraphs[0][0]))
  await shot('9-escrita')
  await tap('Terminar'); await tap('Mais disso'); await tap('Certo'); await shot('10-perguntas')
  await tap('Concluir a sessão'); await see('Sessão concluída'); await see('amanhã'); await shot('11-fim')
  await tap('Voltar ao início'); await see('1 de 3 dias');
  await see('What Did the Doctor Mean?')
  ok('sessão inteira sem internet, com o texto para o Claude')

  await open(6); await tap('Fazer mais uma sessão'); await see('Nada para revisar hoje')
  await open(7); await see('8 palavras para revisar'); await tap('Dia corrido? Faça a de 8 minutos')
  await see('Faltam 8 cartões'); await tap('Mostrar a resposta'); await shot('12-flashcard')
  await tap('Errei', false)
  for (let i = 0; i < 7; i++) { await tap('Mostrar a resposta'); await tap('Lembrei', false) }
  await see('Último cartão'); await tap('Mostrar a resposta'); await tap('Agora sim'); await see('Revisão feita')
  await tap('Ir para a leitura'); await see('Um trecho: parte 1'); await shot('13-curta')
  await tap('Terminar'); await tap('Tanto faz'); await tap('Difícil'); await tap('Concluir a sessão'); await tap('Voltar ao início'); await see('2 de 3 dias')
  ok('palavras viram flashcards no dia seguinte; sessão curta conta')

  await open(8)
  await tap('Palavras'); await see('8 palavras guardadas'); await shot('14-palavras')
  await page.getByRole('searchbox').fill('moveis'); await page.waitForFunction(() => document.querySelectorAll('.words li').length === 1)
  const dump = () => page.evaluate(async () => {
    const d = await new Promise((r) => { const q = indexedDB.open('marginalia'); q.onsuccess = () => r(q.result) })
    const o = {}
    for (const n of d.objectStoreNames) o[n] = await new Promise((r) => { const q = d.transaction(n).objectStore(n).getAll(); q.onsuccess = () => r(q.result) })
    d.close(); return o
  })
  await tap('Ajustes'); await tap('Escuro')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  await page.evaluate(() => { navigator.canShare = () => false })
  const [download] = await Promise.all([page.waitForEvent('download'), tap('Exportar backup')])
  await see('Backup criado')
  const file = path.join(require('node:os').tmpdir(), download.suggestedFilename()); await download.saveAs(file)
  await shot('15-ajustes')
  const before = await dump()
  assert.equal(before.cards.length, 8); assert.equal(before.errors.length, 1)
  await tap('Apagar todos os dados'); await tap('Apagar tudo'); await see('Tudo apagado')
  assert.equal((await dump()).cards.length, 0)
  await page.setInputFiles('input[type=file]', file); await see('8 palavras'); await tap('Substituir'); await see('Backup restaurado')
  assert.deepEqual(await dump(), before)
  fs.unlinkSync(file)
  ok('exportar, apagar e importar devolve tudo igual')

  await tap('Hoje'); await shot('16-hoje-escuro')
  await open(16); await see('Já faz uma semana')
  ok('lembrete semanal de backup')

  // aparelho sem voz em inglês
  await context.addInitScript(() => { window.speechSynthesis.getVoices = () => [{ name: 'Luciana', lang: 'pt-BR', localService: true, voiceURI: 'l' }] })
  await open(16); await tap('Ajustes'); await see('Este aparelho não tem voz em inglês')
  // tela pequena com letra máxima
  await page.getByRole('slider').fill('4'); await page.setViewportSize({ width: 320, height: 568 }); await tap('Hoje'); await shot('17-pequena')
  await tap('Continuar a sessão'); await page.getByRole('button', { name: /Ir para a leitura|Mostrar/ }).waitFor(); await shot('18-pequena-sessao')
  ok('avisa quando falta voz; cabe em tela pequena com letra máxima')

  assert.deepEqual(problems, [])
  await browser.close()
  console.log('Tudo certo.')
})().catch((e) => { console.error(e); process.exit(1) })
