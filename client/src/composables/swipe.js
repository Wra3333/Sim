// A swipe is committed only on release. Native vertical scrolling cancels it.
const states = new WeakMap()
export const vSwipe = {
  mounted(el, binding) {
    const controller = new AbortController()
    const state = { actions: binding.value, controller }
    states.set(el, state)
    const on = (name, fn) => el.addEventListener(name, fn, { signal: controller.signal, capture: true })
    let start, blockedUntil = 0
    function reset() {
      start = null
      delete el.dataset.swipe
      delete el.dataset.ready
    }
    on('pointerdown', e => {
      reset()
      blockedUntil = 0
      if (!e.isPrimary || e.pointerType !== 'touch' || !state.actions ||
          e.target.closest('button, a, input, select, textarea, summary, [role="button"], [contenteditable]') ||
          e.clientX < 22 || e.clientX > window.innerWidth - 22) return
      start = { x:e.clientX, y:e.clientY, id:e.pointerId, threshold:Math.max(68, Math.min(110, el.clientWidth * .24)) }
    })
    function move(e) {
      if (!start || e.pointerId !== start.id) return
      const dx = e.clientX - start.x, distance = Math.abs(dx), dy = Math.abs(e.clientY - start.y)
      if (dy > 10 && dy * 1.6 > distance) return reset()
      if (distance < 12) { delete el.dataset.swipe; return }
      blockedUntil = performance.now() + 450
      const action = state.actions?.[dx < 0 ? 'left' : 'right']
      if (!action) { delete el.dataset.swipe; return }
      el.dataset.swipe = dx < 0 ? '← ' + action[0] : action[0] + ' →'
      el.dataset.ready = String(distance >= start.threshold)
      if (distance >= start.threshold) return action[1]
    }
    on('pointermove', move)
    on('pointercancel', reset)
    on('pointerup', e => {
      const run = move(e)
      reset()
      run?.()
    })
    on('click', e => {
      if (e.detail && performance.now() < blockedUntil) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    })
    el.classList.toggle('swipe-card', !!binding.value)
  },
  updated(el, binding) {
    states.get(el).actions = binding.value
    el.classList.toggle('swipe-card', !!binding.value)
  },
  unmounted(el) {
    states.get(el)?.controller.abort()
    states.delete(el)
  }
}
