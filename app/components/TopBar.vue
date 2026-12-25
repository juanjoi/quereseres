<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

/**
 * The bar at the top, one row of square cells from edge to edge, as in the
 * shopping list app: the title, fixed on the left; a tab per board, which
 * scrolls sideways (RF-01); and a fixed + on the right to create one (RF-02).
 * Only the open board shows its actions, so the bar stays clean: the pencil
 * renames it (RF-03) and the bin deletes it after confirming (RF-04).
 */
const boards = useBoards()
const store = useBoardView()
const sync = useSync()
const toasts = useToasts()
const route = useRoute()
const confirm = useConfirm()

/** The open board. */
const currentId = computed(() => {
  const id = route.path.startsWith('/boards/') ? String(route.params.id) : null
  return id && boards.boards.value.some(board => board.id === id) ? id : null
})
const current = computed(() => boards.boards.value.find(board => board.id === currentId.value) ?? null)
/** Its actions need the board loaded and a connection. */
const actionable = computed(() => Boolean(current.value) && store.board.value?.id === currentId.value && sync.online.value)

const scroller = ref<HTMLElement>()
const nameInput = ref<HTMLInputElement[] | HTMLInputElement>()
/** Which name is being typed: a new board or the open one. */
const editing = ref<'create' | 'rename' | null>(null)
const name = ref('')
const saving = ref(false)

/** Whether there are more tabs out of sight on each side, to fade that edge. */
const more = reactive({ left: false, right: false })
/** The line under the open tab, in the strip's own coordinates. */
const indicator = reactive({ left: 0, width: 0 })

/** Same pace as the tabs resizing in CSS. */
const SWITCH_MS = 500
const ease = cubicBezier(0.45, 0, 0.15, 1)
let frame = 0

function input() {
  const el = nameInput.value
  return Array.isArray(el) ? el[0] : el
}

function activeTab() {
  return scroller.value?.querySelector<HTMLElement>('.tab.active') ?? null
}

function edges() {
  const el = scroller.value
  if (!el) return
  more.left = el.scrollLeft > 2
  more.right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}

/** Puts the line under the open tab at once, unless a switch is moving it. */
function measure() {
  edges()
  if (frame) return
  const tab = activeTab()
  indicator.left = tab?.offsetLeft ?? 0
  indicator.width = tab?.offsetWidth ?? 0
}

/**
 * Where the open tab will be once the tabs have finished resizing: measured
 * on a hidden copy of the strip with no transitions.
 */
function finalLayout(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement
  copy.classList.add('measuring')
  copy.style.width = `${el.clientWidth}px`
  el.after(copy)
  const tab = copy.querySelector<HTMLElement>('.tab.active')
  const layout = {
    left: tab?.offsetLeft ?? 0,
    width: tab?.offsetWidth ?? 0,
    maxScroll: Math.max(copy.scrollWidth - copy.clientWidth, 0),
  }
  copy.remove()
  return layout
}

/** Where to scroll, starting from `from`, so that the tab is whole in sight. */
function scrollFor(tab: { left: number, width: number, maxScroll: number }, from: number, visible: number) {
  let to = from
  if (tab.left < from) to = tab.left
  else if (tab.left + tab.width > from + visible) to = tab.left + tab.width - visible
  return Math.min(Math.max(to, 0), tab.maxScroll)
}

/**
 * Switching boards. The tabs open and close their actions in CSS; the line
 * and the scroll go to where the new tab will end up with the same easing,
 * so the strip glides instead of jumping.
 */
function animateSwitch(line: { left: number, width: number }) {
  const el = scroller.value
  if (!el) return
  cancelAnimationFrame(frame)
  frame = 0
  if (!activeTab()) {
    measure()
    return
  }
  // Coming from no open tab, the line grows from where the new one is.
  const to = finalLayout(el)
  const from = line.width ? { ...line, scroll: el.scrollLeft } : { left: to.left + to.width / 2, width: 0, scroll: el.scrollLeft }
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SWITCH_MS
  const scroll = scrollFor(to, from.scroll, el.clientWidth)
  const start = performance.now()
  const step = (now: number) => {
    const t = duration ? Math.min(1, (now - start) / duration) : 1
    const e = ease(t)
    indicator.left = from.left + (to.left - from.left) * e
    indicator.width = from.width + (to.width - from.width) * e
    el.scrollLeft = from.scroll + (scroll - from.scroll) * e
    edges()
    frame = t < 1 ? requestAnimationFrame(step) : 0
    if (!frame) measure()
  }
  frame = requestAnimationFrame(step)
}

// The open tab changes size when its name changes: the line follows.
let resizeObserver: ResizeObserver | undefined
function observe() {
  resizeObserver?.disconnect()
  resizeObserver = new ResizeObserver(measure)
  if (scroller.value) resizeObserver.observe(scroller.value)
  const tab = activeTab()
  if (tab) resizeObserver.observe(tab)
}
onMounted(async () => {
  await nextTick()
  observe()
  measure()
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  cancelAnimationFrame(frame)
})

// Also when the board changes from the address or Back.
watch(currentId, async () => {
  editing.value = null
  const line = { left: indicator.left, width: indicator.width }
  await nextTick()
  animateSwitch(line)
  observe()
})
watch(() => [boards.boards.value.length, boards.loaded.value, editing.value], async () => {
  await nextTick()
  observe()
  measure()
})

function choose(id: string) {
  if (editing.value) return
  void navigateTo(`/boards/${id}`)
}

async function startEditing(mode: 'create' | 'rename') {
  name.value = mode === 'rename' ? current.value?.title ?? '' : ''
  editing.value = mode
  await nextTick()
  const el = input()
  el?.focus()
  el?.select()
  el?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
}

async function saveName() {
  const mode = editing.value
  if (!mode || saving.value) return
  const value = name.value.trim()
  if (!value) {
    editing.value = null
    return
  }
  if (mode === 'rename') {
    editing.value = null
    if (value !== current.value?.title) await store.renameBoard(value)
    return
  }
  saving.value = true
  try {
    const board = await boards.create(value)
    editing.value = null
    await navigateTo(`/boards/${board.id}`)
  }
  catch (error) {
    toasts.show(errorMessage(error))
    input()?.focus()
  }
  finally {
    saving.value = false
  }
}

function cancelEditing() {
  editing.value = null
}

async function remove() {
  const board = current.value
  if (!board) return
  const tasks = store.board.value?.id === board.id ? store.view.value?.tasks.length ?? 0 : 0
  const ok = await confirm.ask({
    title: `¿Borrar «${board.title}»?`,
    text: `${tasks === 1 ? 'Se borrará también su tarea con su historial. ' : tasks ? `Se borrarán también sus ${tasks} tareas con su historial. ` : ''}No se puede deshacer.`,
    action: 'Borrar',
    danger: true,
  })
  if (!ok || currentId.value !== board.id) return
  if (await store.deleteBoard()) {
    toasts.show(`«${board.title}» borrado.`)
    await navigateTo('/', { replace: true })
  }
}
</script>

<template>
  <div class="bar">
    <NuxtLink
      to="/"
      class="cell title"
      aria-label="Quereseres, inicio"
    >
      <span class="brand">Quereseres</span>
    </NuxtLink>

    <nav
      ref="scroller"
      class="tabs"
      :class="{ 'more-left': more.left, 'more-right': more.right }"
      aria-label="Paneles"
      @scroll.passive="measure"
    >
      <!--
        Every tab has every action; only the open one shows them. They open
        and close in CSS, so switching resizes the tabs smoothly.
      -->
      <div
        v-for="board in boards.boards.value"
        :key="board.id"
        class="tab"
        :class="{ active: board.id === currentId }"
        :role="board.id === currentId ? undefined : 'link'"
        :tabindex="board.id === currentId ? undefined : 0"
        :aria-current="board.id === currentId ? 'page' : undefined"
        @click="board.id !== currentId && choose(board.id)"
        @keydown.enter="board.id !== currentId && choose(board.id)"
      >
        <input
          v-if="board.id === currentId && editing === 'rename'"
          ref="nameInput"
          v-model="name"
          class="name-input"
          :maxlength="LIMITS.boardTitle"
          aria-label="Título del panel"
          enterkeyhint="done"
          @keydown.enter.prevent="saveName"
          @keydown.esc.prevent="cancelEditing"
          @blur="saveName"
        >
        <span
          v-else
          class="name"
          :title="board.title"
        >{{ board.title }}</span>
        <button
          type="button"
          class="act icon"
          :tabindex="board.id === currentId ? 0 : -1"
          :aria-hidden="board.id !== currentId"
          :disabled="board.id === currentId && !actionable"
          title="Cambiar el título"
          :aria-label="`Cambiar el título de «${board.title}»`"
          @pointerdown.prevent
          @click="editing === 'rename' ? saveName() : startEditing('rename')"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
          >
            <path
              d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          class="act icon bin"
          :tabindex="board.id === currentId ? 0 : -1"
          :aria-hidden="board.id !== currentId"
          :disabled="board.id === currentId && !actionable"
          title="Borrar el panel"
          :aria-label="`Borrar «${board.title}»`"
          @click="remove"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
          >
            <path
              d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
      <div
        v-if="editing === 'create'"
        class="tab new"
      >
        <input
          ref="nameInput"
          v-model="name"
          class="name-input"
          :maxlength="LIMITS.boardTitle"
          placeholder="Panel nuevo"
          aria-label="Título del panel nuevo"
          enterkeyhint="done"
          :disabled="saving"
          @keydown.enter.prevent="saveName"
          @keydown.esc.prevent="cancelEditing"
          @blur="saveName"
        >
      </div>
      <span
        class="indicator"
        :style="{ transform: `translateX(${indicator.left}px)`, width: `${indicator.width}px` }"
        aria-hidden="true"
      />
    </nav>

    <button
      type="button"
      class="cell add"
      title="Panel nuevo"
      aria-label="Panel nuevo"
      :disabled="!sync.online.value"
      @pointerdown.prevent
      @click="editing === 'create' ? saveName() : startEditing('create')"
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        aria-hidden="true"
      >
        <path
          d="M12 5v14M5 12h14"
          fill="none"
          stroke="currentColor"
          stroke-width="2.6"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  height: var(--bar-height);
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.cell {
  flex: none;
  display: grid;
  place-items: center;
  height: 100%;
}

/* Title */
.title {
  padding: 0 0.7rem 0 calc(0.7rem + env(safe-area-inset-left));
  background: var(--brand);
  color: #fff;
  text-decoration: none;
}
.brand { font-size: 1.15rem; font-weight: 800; letter-spacing: -0.01em; }
.title:active { filter: brightness(0.92); }

/* Boards */
.tabs {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.tabs::-webkit-scrollbar { display: none; }
.tabs.more-left { mask-image: linear-gradient(to right, transparent, #000 1rem); }
.tabs.more-right { mask-image: linear-gradient(to left, transparent, #000 1rem); }
.tabs.more-left.more-right { mask-image: linear-gradient(to right, transparent, #000 1rem, #000 calc(100% - 1rem), transparent); }

.tab {
  --switch: 0.5s cubic-bezier(0.45, 0, 0.15, 1);
  flex: none;
  display: flex;
  align-items: center;
  max-width: 16rem;
  height: 100%;
  padding: 0 0.8rem;
  overflow: hidden;
  border-right: 1px solid var(--border);
  background: transparent;
  color: var(--text-muted);
  font-size: 0.95rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: padding var(--switch), background-color var(--switch), color var(--switch);
}
.tab:active:not(.active) { background: var(--surface-2); }
.tab.active {
  padding: 0 0.25rem 0 0.65rem;
  background: var(--accent-soft);
  color: var(--accent-strong);
  cursor: default;
}
.tab.new { padding: 0 0.5rem; background: var(--accent-soft); cursor: default; }
.name {
  min-width: 0;
  max-width: 12rem;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: max-width var(--switch), margin var(--switch);
}
.tab.active .name { max-width: 9rem; margin-right: 0.15rem; }

/*
 * The actions of a tab, folded away while it is not the open one. They
 * unfold and grow as it opens, and fold back as it closes.
 */
.act {
  max-width: 0;
  overflow: hidden;
  transform: scale(0.3);
  pointer-events: none;
  transition: max-width var(--switch), transform var(--switch);
}
.tab.active .act {
  max-width: 2rem;
  transform: none;
  pointer-events: auto;
}

/* Hidden copy of the strip, to measure where the tabs will end up. */
.tabs.measuring {
  position: absolute;
  visibility: hidden;
  pointer-events: none;
}
.measuring .tab,
.measuring .name,
.measuring .act { transition: none; }

.indicator {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 3px;
  background: var(--brand);
  pointer-events: none;
}

.name-input {
  width: 8rem;
  height: 2rem;
  padding: 0 0.45rem;
  border: 1px solid var(--accent);
  border-radius: 0;
  background: var(--surface);
  font-weight: 700;
  outline: none;
}

.icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 2.25rem;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: none;
  color: inherit;
  opacity: 0.75;
  cursor: pointer;
}
.icon:hover:not(:disabled),
.icon:active:not(:disabled) { opacity: 1; background: color-mix(in srgb, currentColor 12%, transparent); }
.icon:disabled { opacity: 0.3; cursor: default; }

/* New board: a fixed cell on the right. */
.add {
  width: calc(var(--bar-height) + env(safe-area-inset-right));
  padding: 0 env(safe-area-inset-right) 0 0;
  border: 0;
  border-left: 1px solid var(--border);
  border-radius: 0;
  background: var(--surface);
  color: var(--accent);
  cursor: pointer;
}
.add:active:not(:disabled) { background: var(--surface-2); }
.add:disabled { color: var(--text-muted); opacity: 0.45; cursor: default; }
.bin:hover:not(:disabled),
.bin:active:not(:disabled) { color: var(--danger); }

@media (prefers-reduced-motion: reduce) {
  .tab, .name, .act { transition: none; }
}
</style>
