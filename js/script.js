import { supabase } from './supabase.js'

const form = document.getElementById('sugestao-form')
const playlist = document.getElementById('playlist')
const djToggle = document.getElementById('dj-toggle')
const linkField = document.getElementById('linkMusica')
const djFilters = document.getElementById('dj-filters')

// Device ID único por navegador (controle de votos)
function getDeviceId() {
  let id = localStorage.getItem('device_id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('device_id', id)
  }
  return id
}

let modoDJ = localStorage.getItem('modoDJ') === 'true'
let filtroAtivo = 'todas'
let votados = []
let sugestoes = []

// --- Detecta plataforma a partir do link ---
function detectarPlataforma(link) {
  if (!link) return null
  const l = link.toLowerCase()
  if (l.includes('spotify.com')) return { nome: 'Spotify', classe: 'spotify', icone: 'fa-brands fa-spotify' }
  if (l.includes('youtube.com') || l.includes('youtu.be')) return { nome: 'YouTube', classe: 'youtube', icone: 'fa-brands fa-youtube' }
  if (l.includes('deezer.com')) return { nome: 'Deezer', classe: 'deezer', icone: 'fa-solid fa-music' }
  if (l.includes('music.apple.com')) return { nome: 'Apple Music', classe: 'applemusic', icone: 'fa-brands fa-apple' }
  if (l.includes('soundcloud.com')) return { nome: 'SoundCloud', classe: 'soundcloud', icone: 'fa-brands fa-soundcloud' }
  return { nome: 'Link', classe: 'generic', icone: 'fa-solid fa-link' }
}

function validarLink(link) {
  if (!link) return true
  try { new URL(link); return true } catch { return false }
}

// --- Normaliza texto pra comparação ---
function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
}

function encontrarDuplicada(musica, artista) {
  const m = normalizar(musica)
  const a = normalizar(artista)
  return sugestoes.find(s => normalizar(s.musica) === m && normalizar(s.artista) === a)
}

// --- Modo DJ ---
function aplicarModoDJ() {
  document.body.classList.toggle('dj-mode', modoDJ)
  djToggle.classList.toggle('active', modoDJ)
  linkField.classList.remove('hidden')
  djFilters.classList.toggle('hidden', !modoDJ)
  renderizarPlaylist()
}

djToggle.addEventListener('click', () => {
  modoDJ = !modoDJ
  localStorage.setItem('modoDJ', modoDJ)
  aplicarModoDJ()
})

// --- Filtros ---
djFilters.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-btn')
  if (!btn) return
  djFilters.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'))
  btn.classList.add('active')
  filtroAtivo = btn.dataset.filtro
  renderizarPlaylist()
})

function passaFiltro(item) {
  if (!modoDJ || filtroAtivo === 'todas') return true
  if (filtroAtivo === 'pendente') return !item.obtida && !item.tocada
  if (filtroAtivo === 'obtida') return item.obtida && !item.tocada
  if (filtroAtivo === 'tocada') return item.tocada
  return true
}

// --- Render ---
function isNovo(dataStr) {
  return Date.now() - new Date(dataStr).getTime() < 5 * 60 * 1000
}

function renderizarPlaylist() {
  playlist.innerHTML = ''

  const visiveis = sugestoes.filter(passaFiltro)

  if (visiveis.length === 0) {
    playlist.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-music"></i>
        ${sugestoes.length === 0 ? 'Nenhuma sugestão ainda. Seja o primeiro! 🎶' : 'Nada por aqui com esse filtro.'}
      </div>`
    return
  }

  const ordenadas = [...visiveis].sort((a, b) => b.votos - a.votos)

  ordenadas.forEach((item) => {
    const li = document.createElement('li')
    const jaVotou = votados.includes(item.id)
    const posicaoReal = [...sugestoes].sort((a, b) => b.votos - a.votos).findIndex(s => s.id === item.id) + 1
    const novo = isNovo(item.data_sugestao)
    const plataforma = detectarPlataforma(item.link)

    if (item.tocada) li.classList.add('is-tocada')

    li.innerHTML = `
      <span class="rank-number ${posicaoReal === 1 ? 'gold' : ''}">${posicaoReal}</span>
      <div class="music-icon"><i class="fas fa-music"></i></div>
      <div class="info">
        <div class="music-name">${item.musica}</div>
        <div class="music-artist">
          ${item.artista}${item.nome_usuario ? ` <span>• por ${item.nome_usuario}</span>` : ''}
        </div>
        ${novo ? '<span class="badge-new">nova</span>' : ''}
        ${plataforma ? `
          <div class="ref-link">
            <span class="platform-icon ${plataforma.classe}"><i class="${plataforma.icone}"></i></span>
            <a href="${item.link}" target="_blank" rel="noopener">${plataforma.nome}</a>
          </div>` : ''}
        ${modoDJ ? `
          <div class="item-status">
            <button class="status-btn obtida ${item.obtida ? 'is-active' : ''}" onclick="marcarStatus(${item.id}, 'obtida')">
              <i class="fas fa-check"></i> Já tenho
            </button>
            <button class="status-btn tocada ${item.tocada ? 'is-active' : ''}" onclick="marcarStatus(${item.id}, 'tocada')">
              <i class="fas fa-play"></i> Tocada
            </button>
          </div>` : ''}
      </div>
      <div class="actions">
        <button class="vote ${jaVotou ? 'voted' : ''}" onclick="votar(${item.id})" title="${jaVotou ? 'Você já votou' : 'Votar'}">
          <i class="fas fa-heart"></i>
        </button>
        <span class="vote-count">${item.votos}</span>
        <span class="vote-label">votos</span>
      </div>`

    playlist.appendChild(li)
  })
}

// --- Carregar sugestões do Supabase ---
async function carregarSugestoes() {
  const { data, error } = await supabase
    .from('sugestoes')
    .select('*')
    .order('votos', { ascending: false })

  if (error) { console.error('Erro ao carregar sugestões:', error); return }

  sugestoes = data
  renderizarPlaylist()
}

// --- Carregar votos do dispositivo atual ---
async function carregarVotos() {
  const deviceId = getDeviceId()
  const { data, error } = await supabase
    .from('votos')
    .select('sugestao_id')
    .eq('device_id', deviceId)

  if (error) { console.error('Erro ao carregar votos:', error); return }

  votados = data.map(v => v.sugestao_id)
}

// --- Votar ---
async function votar(id) {
  if (votados.includes(id)) return

  const deviceId = getDeviceId()

  const { error: erroVoto } = await supabase
    .from('votos')
    .insert({ sugestao_id: id, device_id: deviceId })

  if (erroVoto) { console.error('Erro ao registrar voto:', erroVoto); return }

  const item = sugestoes.find(s => s.id === id)
  if (!item) return

  const { error: erroUpdate } = await supabase
    .from('sugestoes')
    .update({ votos: item.votos + 1 })
    .eq('id', id)

  if (erroUpdate) { console.error('Erro ao atualizar votos:', erroUpdate); return }

  votados.push(id)
  item.votos++
  renderizarPlaylist()
}

// --- Marcar status (só modo DJ) ---
async function marcarStatus(id, tipo) {
  const item = sugestoes.find(s => s.id === id)
  if (!item) return

  const novoValor = !item[tipo]
  const update = { [tipo]: novoValor }

  if (tipo === 'tocada' && novoValor) update.obtida = true

  const { error } = await supabase
    .from('sugestoes')
    .update(update)
    .eq('id', id)

  if (error) { console.error('Erro ao atualizar status:', error); return }

  item[tipo] = novoValor
  if (tipo === 'tocada' && novoValor) item.obtida = true

  renderizarPlaylist()
}

// --- Realtime: escuta novos pedidos e votos ---
function iniciarRealtime() {
  supabase
    .channel('sugestoes-channel')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sugestoes' }, () => {
      carregarSugestoes()
    })
    .subscribe()
}

// --- Envio do formulário ---
form.addEventListener('submit', async (e) => {
  e.preventDefault()

  const musica = document.getElementById('nomeMusica').value.trim()
  const artista = document.getElementById('nomeArtista').value.trim()
  const nome_usuario = document.getElementById('nomeUsuario').value.trim()
  const link = linkField.value.trim()

  if (!musica || !artista) return

  if (link && !validarLink(link)) {
    alert('O link informado parece inválido. Verifique e tente novamente.')
    return
  }

  const duplicada = encontrarDuplicada(musica, artista)
  if (duplicada) {
    alert('Essa música já foi sugerida! Curta o pedido na lista para dar força a ele 🔥')
    form.reset()
    return
  }

  const { error } = await supabase
    .from('sugestoes')
    .insert({ musica, artista, nome_usuario, link, votos: 0 })

  if (error) { console.error('Erro ao salvar sugestão:', error); return }

  form.reset()
})

// --- Expõe funções pro HTML (onclick inline) ---
window.votar = votar
window.marcarStatus = marcarStatus

// --- Inicializa ---
async function init() {
  await carregarVotos()
  await carregarSugestoes()
  iniciarRealtime()
  aplicarModoDJ()
}

init()
