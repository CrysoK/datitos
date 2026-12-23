<template>
  <div class="predefined-container">
    <div class="section-header">
      <h3>Comparar Packs</h3>
      <div class="header-btns">
        <button
          class="refresh-btn"
          :class="{ loading }"
          :disabled="loading || !isOnline"
          :title="isOnline ? undefined : 'Sin conexión'"
          @click="$emit('refresh-predefined')"
        >
          <RefreshCw :size="16" :class="{ 'spin': loading }" />
          {{ loading ? 'Actualizando...' : 'Actualizar' }}
        </button>
        <button class="nuevo-pack-btn" @click="$emit('nuevo-pack', { country: filters.country, company: filters.company, group: filters.offer })">
          <PlusCircle :size="16" />
          Nuevo pack
        </button>
      </div>
    </div>

    <button class="filter-summary-bar" :class="{ 'active': showFilters }" @click="showFilters = !showFilters">
      <div class="summary-content">
        <Filter :size="14" />
        <span>{{ filterSummary }}</span>
      </div>
      <ChevronDown v-if="!showFilters" :size="16" />
      <ChevronUp v-else :size="16" />
    </button>

    <div v-show="showFilters" class="filters-container">
      <div class="filter-group">
        <label>Origen:</label>
        <select v-model="filters.source" @change="trackFilterChange('source')">
          <option value="all">Todos</option>
          <option value="community">Comunidad</option>
          <option value="local">Propios</option>
        </select>
      </div>
      <div class="filter-group">
        <label>País:</label>
        <select v-model="filters.country" @change="trackFilterChange('country')">
          <option v-for="c in countries" :key="c" :value="c">{{ _(c) }}</option>
        </select>
      </div>
      <div class="filter-group">
        <label>Compañía:</label>
        <select v-model="filters.company" @change="trackFilterChange('company')">
          <option :value="null">Todas</option>
          <option v-for="c in companies" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>
      <div class="filter-group">
        <label>Lista:</label>
        <select v-model="filters.offer" @change="trackFilterChange('offer')">
          <option :value="null">Todas</option>
          <option v-for="o in availableOffers" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>
    </div>

    <div v-if="loading && predefinedPacks.length === 0" class="loading-state">
      <div class="spinner"></div>
      <p>Cargando datos desde GitHub...</p>
    </div>

    <div v-else-if="predefinedPacks.length === 0" class="empty-state">
      <AlertTriangle :size="48" />
      <p v-if="!isOnline">Sin conexión y no hay packs guardados en este dispositivo. Conectate una vez para descargarlos.</p>
      <p v-else>No se encontraron packs precargados</p>
      <button v-if="isOnline" class="retry-btn" @click="$emit('refresh-predefined')">Intentar cargar de nuevo</button>
    </div>

    <div v-if="filteredPacks.length === 0" class="empty-state">
      <AlertTriangle :size="48" />
      <p>No se encontraron packs para esta selección</p>
      <button class="nueva-lista-btn" @click="handleNewList">
        <PlusCircle :size="16" />
        Contribuir nueva lista
      </button>
    </div>

    <div v-else>
      <div class="contribuir-container">
        <div class="aviso-reporte">
          ¿Encontraste datos incorrectos?
          <a href="#" @click.prevent="reportarError">Reportar error</a>
        </div>
        <div class="contribuir-btns">
          <button class="nueva-lista-btn" @click="handleNewList">
            <PlusCircle :size="16" />
            Contribuir nueva lista
          </button>
          <button v-if="filters.company && filters.offer" class="reportar-btn colaborar-btn" @click="handleContribute">
            <Zap :size="16" />
            Actualizar datos comunitarios
          </button>
        </div>
      </div>

      <div class="packs">
        <div v-for="(pack, index) in sortedPacks" :key="pack.id ?? index" class="pack-item" :class="{ 
          'best-value': index === 0,
          'pack-predefinido': pack.isCommunity,
          'pack-local': !pack.isCommunity
        }">
          <div v-if="index === 0" class="best-badge">Mejor opción</div>
          <div class="pack-meta">
            <span v-if="!pack.isCommunity" class="propios-tag">Propio</span>
            <span class="compania-tag">{{ pack.company || 'Sin compañía' }}</span>
            <span v-if="pack.group" class="tipo-tag">{{ _(pack.group) }}</span>
          </div>
          <div class="pack-info">
            <div class="pack-precio-container">
              <strong>${{ calcularCosto(pack, usoDiario, diasUso, diasRestantes).toFixed(2) }}</strong>
              <span class="precio-base" title="Precio por pack individual">(${{ pack.price }})</span>
            </div>
            <span class="pack-specs">
              {{ pack.mb >= 1024 ? (pack.mb / 1024).toFixed(1) + 'GB' : pack.mb + 'MB' }} / 
              {{ pack.days === 0 ? 'Hasta renovación' : pack.days + (pack.days === 1 ? ' día' : ' días') }}
            </span>
          </div>
          <div class="pack-acciones">
            <template v-if="pack.isCommunity">
              <button class="copiar-btn" @click="$emit('modificar-pack', pack)">
                <Copy :size="16" />
                <span class="btn-text">Copiar</span>
              </button>
            </template>
            <template v-else>
              <button class="editar-btn" @click="$emit('editar', pack)">
                <Pencil :size="16" />
                <span class="btn-text">Editar</span>
              </button>
              <button class="eliminar-btn" @click="$emit('eliminar', pack.id)">
                <Trash2 :size="16" />
                <span class="btn-text">Eliminar</span>
              </button>
            </template>
          </div>
          <div v-if="pack.comment" class="comentario">
            <MessageSquare :size="14" />
            {{ pack.comment }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import type { PropType } from 'vue'
import { Pencil, Trash2, Copy, AlertTriangle, MessageSquare, Zap, RefreshCw, PlusCircle, Filter, ChevronDown, ChevronUp } from 'lucide-vue-next'
import type { Pack } from '../types'
import { calcularCosto, _, detectUserCountry, fetchUserCountry, guardarEnLocalStorage, cargarDesdeLocalStorage, isValidCountryCode } from '../utils'
import { useOnlineStatus } from '../composables/useOnlineStatus'
import { trackEvent } from '../services/analytics'

const props = defineProps({
  predefinedPacks: {
    type: Array as PropType<Pack[]>,
    required: true
  },
  localPacks: {
    type: Array as PropType<Pack[]>,
    default: () => []
  },
  loading: {
    type: Boolean,
    default: false
  },
  usoDiario: {
    type: Number,
    required: true
  },
  diasUso: {
    type: Number,
    required: true
  },
  diasRestantes: {
    type: Number,
    default: 30
  }
})

const emit = defineEmits(['modificar-pack', 'editar', 'eliminar', 'nuevo-pack', 'reportar-pack', 'contribuir-pack', 'refresh-predefined'])
const { isOnline } = useOnlineStatus()

const filters = ref({
  source: 'all' as 'all' | 'community' | 'local',
  country: detectUserCountry(),
  company: null as string | null,
  offer: null as string | null
})

const showFilters = ref(false)
let isInitialLoad = true

const countries = computed(() => {
  const c1 = props.predefinedPacks.map(p => p.country)
  const c2 = props.localPacks.map(p => p.country)
  return [...new Set([...c1, ...c2].filter(Boolean))] as string[]
})

const ensureValidCountry = () => {
  if (countries.value.length > 0 && !countries.value.includes(filters.value.country)) {
    filters.value.country = countries.value.includes('AR') ? 'AR' : countries.value[0]
  }
}

// Persistence
onMounted(async () => {
  const savedFilters = cargarDesdeLocalStorage<{ source: string; country: string; company: string | null; offer: string | null }>('predefined_filters')
  if (savedFilters) {
    if (savedFilters.source) filters.value.source = savedFilters.source as 'all' | 'community' | 'local'
    if (isValidCountryCode(savedFilters.country)) {
      filters.value.country = savedFilters.country.toUpperCase()
    }
    filters.value.company = savedFilters.company
    filters.value.offer = savedFilters.offer
    if (savedFilters.country && !isValidCountryCode(savedFilters.country)) {
      guardarEnLocalStorage('predefined_filters', filters.value)
    }
  } else {
    const detected = await fetchUserCountry()
    filters.value.country = detected
  }

  ensureValidCountry()
  
  // Use a small timeout to ensure all watchers triggered by initialization are handled
  setTimeout(() => {
    isInitialLoad = false
  }, 100)
})

watch(countries, () => {
  ensureValidCountry()
}, { immediate: true })

watch(filters, (newVal) => {
  guardarEnLocalStorage('predefined_filters', newVal)
}, { deep: true })

// Reset company/offer if country/company changes
watch(() => filters.value.country, () => {
  if (filters.value.company && !companies.value.includes(filters.value.company)) {
    filters.value.company = null
  }
})

watch(() => filters.value.company, () => {
  if (isInitialLoad) return
  // We reset offer when company changes to avoid invalid combinations
  filters.value.offer = null
})

const companies = computed(() => {
  const c1 = props.predefinedPacks
    .filter(p => p.country === filters.value.country)
    .map(p => p.company)
  const c2 = props.localPacks
    .filter(p => p.country === filters.value.country)
    .map(p => p.company)
  return [...new Set([...c1, ...c2])] as string[]
})


const allPacksCombined = computed(() => {
  const community = props.predefinedPacks.map(p => ({ ...p, isCommunity: true }))
  const local = props.localPacks.map(p => ({ ...p, isCommunity: false }))
  
  if (filters.value.source === 'community') return community
  if (filters.value.source === 'local') return local
  return [...community, ...local]
})

const availableOffers = computed(() => {
  const packs = allPacksCombined.value.filter(p => 
    p.country === filters.value.country && 
    (!filters.value.company || p.company === filters.value.company)
  )
  
  const lists = [...new Set(packs.map(p => p.group))].filter(Boolean) as string[]
  return lists.map(l => ({ value: l, label: _(l) }))
})

const filteredPacks = computed(() => {
  return allPacksCombined.value.filter(p => {
    const countryMatch = p.country === filters.value.country
    const companyMatch = !filters.value.company || p.company === filters.value.company
    const offerMatch = !filters.value.offer || p.group === filters.value.offer
    
    return countryMatch && companyMatch && offerMatch
  })
})

const sortedPacks = computed(() => {
  return [...filteredPacks.value].sort((a, b) => {
    return calcularCosto(a, props.usoDiario, props.diasUso, props.diasRestantes) -
      calcularCosto(b, props.usoDiario, props.diasUso, props.diasRestantes)
  })
})

const trackFilterChange = (filterType: 'source' | 'country' | 'company' | 'offer') => {
  const raw = filters.value[filterType]
  trackEvent('filter_changed', {
    filter_type: filterType,
    value: raw ? String(raw) : 'all',
    country: filters.value.country,
    ...(filterType === 'offer' ? { company: filters.value.company || 'all' } : {})
  })
}

const reportarError = () => {
  trackEvent('report_error_clicked', {
    country: filters.value.country,
    company: filters.value.company || 'all'
  })
  window.open('https://github.com/CrysoK/datitos-packs/issues/new', '_blank')
}

const handleNewList = () => {
  emit('contribuir-pack', {
    country: filters.value.country,
    company: filters.value.company || '',
    listName: '',
    packs: [],
    path: undefined
  })
}

const handleContribute = () => {
  const communityPack = filteredPacks.value.find(p => p.isCommunity)
  emit('contribuir-pack', {
    country: filters.value.country,
    company: filters.value.company,
    listName: filters.value.offer,
    packs: filteredPacks.value,
    path: communityPack?.path
  })
}

const filterSummary = computed(() => {
  const parts = []
  
  // Origen
  if (filters.value.source === 'community') parts.push('Comunidad')
  else if (filters.value.source === 'local') parts.push('Propios')
  
  if (filters.value.country) parts.push(_(filters.value.country))
  if (filters.value.company) parts.push(filters.value.company)
  if (filters.value.offer) {
    const label = availableOffers.value.find(o => o.value === filters.value.offer)?.label
    if (label) parts.push(label)
  }
  
  if (parts.length === 0) return 'Todos los packs'
  return parts.join(' • ')
})
</script>

<style scoped>
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.section-header h3 {
  margin: 0;
  font-family: 'Outfit', sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.2;
}

.header-btns {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}



.filter-summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.625rem 1rem;
  background: #f8fafc;
  border: 1px solid var(--color-borde);
  border-radius: 10px;
  cursor: pointer;
  margin-bottom: 0.75rem;
  font-size: 0.875rem;
  color: var(--color-texto-muted);
  transition: all 0.2s;
  width: 100%;
  text-align: left;
  font-family: inherit;
  user-select: none;
}

.filter-summary-bar.active {
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
  margin-bottom: 0;
  background: #f1f5f9;
  border-color: var(--color-borde);
}

.summary-content {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.filter-summary-bar span {
  font-weight: 600;
  color: var(--color-primario);
}

.filters-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
  background: #f1f5f9;
  padding: 1rem;
  border-bottom-left-radius: 12px;
  border-bottom-right-radius: 12px;
  border: 1px solid var(--color-borde);
  border-top: none;
}

@media (max-width: 640px) {
  .section-header {
    flex-direction: column;
    align-items: flex-start;
  }
  
  .header-btns {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }
  
  .nuevo-pack-btn {
    grid-column: span 2;
    order: 1;
  }
  
  .refresh-btn {
    grid-column: span 2;
    order: 2;
  }
  
  .refresh-btn, .nuevo-pack-btn {
    width: 100%;
    margin: 0;
  }
}

.nuevo-pack-btn {
  background: var(--color-primario);
  color: white;
  padding: 0.5rem 1rem;
  white-space: nowrap;
}

.nuevo-pack-btn:hover {
  background: var(--color-primario-hover);
}

.refresh-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.875rem;
  transition: all 0.2s;
  white-space: nowrap;
}

.refresh-btn:hover:not(:disabled) {
  background: var(--bg-hover);
  border-color: var(--color-primary);
}

.refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 2rem;
  color: var(--color-texto-muted);
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 2rem;
  color: var(--color-texto-muted);
  text-align: center;
  gap: 1rem;
}

.empty-state p {
  font-size: 1.125rem;
  font-weight: 500;
  max-width: 300px;
}

.retry-btn {
  margin-top: 1rem;
  padding: 0.5rem 1.5rem;
  background: var(--color-primary);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}



@media (max-width: 640px) {
  .filters-container {
    grid-template-columns: 1fr;
    padding: 1rem;
  }
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.filter-group label {
  font-size: 0.8rem;
  font-weight: 500;
  opacity: 0.8;
  color: var(--color-texto);
}

.filter-group select {
  padding: 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--color-borde);
  background: white;
  color: var(--color-texto);
  width: 100%;
  max-width: 100%;
  text-overflow: ellipsis;
  outline: none;
}

.aviso-reporte {
  text-align: left;
  font-size: 0.875rem;
  color: var(--color-texto-muted);
  margin: 0;
  min-width: 0;
}

.aviso-reporte a {
  white-space: nowrap;
}

.contribuir-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0.25rem 0 0.75rem 0;
  padding: 0.375rem 0.5rem;
  border-bottom: 1px solid var(--color-borde);
  gap: 1rem;
  flex-wrap: wrap;
}

.colaborar-btn {
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
  padding: 0.5rem 1rem;
}

.colaborar-btn:hover {
  background: #dcfce7;
  border-color: #86efac;
}

.contribuir-btns {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.nueva-lista-btn {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  padding: 0.5rem 1rem;
}

.nueva-lista-btn:hover {
  background: #dbeafe;
  border-color: #93c5fd;
}

@media (max-width: 640px) {
  .contribuir-container {
    flex-direction: column;
    align-items: stretch;
  }
  .aviso-reporte {
    text-align: left;
  }
}

.propios-tag {
  padding: 0.125rem 0.5rem;
  background: #fef9c3;
  color: #854d0e;
  font-size: 0.65rem;
  font-weight: 700;
  border-radius: 2rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.pack-local {
  border-left: 4px solid #eab308;
}
.pack-precio-container {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  min-width: 0;
  flex-wrap: wrap;
}

.pack-info {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0 0.75rem;
  min-width: 0;
}

.pack-meta {
  grid-column: 1 / -1;
  display: flex;
  gap: 0.375rem;
  align-items: center;
  flex-wrap: wrap;
}

.pack-info strong {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-texto);
}

.precio-base {
  font-size: 0.8125rem;
  color: var(--color-texto-muted);
  font-weight: 500;
  opacity: 0.8;
}

.pack-specs {
  color: var(--color-texto-muted);
  font-size: 0.875rem;
  font-weight: 500;
  text-align: right;
  white-space: nowrap;
}

.comentario {
  grid-column: 1 / -1;
  min-width: 0;
  margin-top: 0;
  padding: 0.375rem 0.75rem;
  background: #f8fafc;
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  color: var(--color-texto-muted);
  display: flex;
  align-items: center;
  gap: 0.375rem;
  border-left: 3px solid var(--color-borde);
}

@media (max-width: 640px) {
  .pack-info {
    grid-template-columns: 1fr;
    gap: 0.125rem 0;
  }

  .pack-specs {
    text-align: left;
    white-space: normal;
  }
}

@media (max-width: 480px) {
  .btn-text {
    display: none;
  }
  
  .pack-acciones button {
    padding: 0.5rem;
  }
}
</style>
