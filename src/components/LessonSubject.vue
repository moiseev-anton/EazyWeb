<template>
  <div ref="container" class="subject">
    <component
      :is="expandable ? 'button' : 'div'"
      class="subject-title"
      :type="expandable ? 'button' : undefined"
      :aria-expanded="expandable ? expanded : undefined"
      @click="expandable && (expanded = !expanded)"
    >
      <span ref="titleText" :class="{ clamped: !expanded }">{{ subject }}</span>
    </component>
    <span v-if="annotation" class="annotation">{{ annotation }}</span>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
  subject: { type: String, default: '' },
  annotation: { type: String, default: '' }
})

const maxLines = 3
const container = ref(null)
const titleText = ref(null)
const expandable = ref(false)
const expanded = ref(false)
let observer
let mobile

function measureTitle() {
  const text = titleText.value
  if (!text) return
  // scrollHeight includes the lines hidden by line-clamp.
  expandable.value = mobile.matches &&
    text.scrollHeight > maxLines * parseFloat(getComputedStyle(text).lineHeight) + 1
  if (!expandable.value) expanded.value = false
}

onMounted(() => {
  mobile = window.matchMedia('(max-width: 767px)')
  mobile.addEventListener('change', measureTitle)
  observer = new ResizeObserver(measureTitle)
  observer.observe(container.value)
  document.fonts.ready.then(measureTitle)
})

watch(() => props.subject, () => {
  expanded.value = false
  measureTitle()
}, { flush: 'post' })

onUnmounted(() => {
  observer.disconnect()
  mobile.removeEventListener('change', measureTitle)
})
</script>

<style scoped>
.subject {
  font-weight: 700;
  font-size: 1.05rem;
  line-height: 1.3;
  color: var(--color-text-primary);
  overflow-wrap: anywhere;
}

.subject-title {
  letter-spacing: -0.01em;
}

.subject-title span {
  display: block;
}

button.subject-title {
  display: block;
  width: 100%;
  padding: 0;
  background: transparent;
  text-align: inherit;
  overflow-wrap: anywhere;
  cursor: pointer;
}

@media (max-width: 767px) {
  .subject-title {
    font-size: 1rem;
  }

  .subject-title .clamped {
    display: -webkit-box;
    -webkit-line-clamp: v-bind(maxLines);
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

.annotation {
  display: block;
  width: fit-content;
  margin-top: 4px;
  padding: 0.06em 0.38em;
  border-radius: 0.35em;
  background: var(--color-accent-soft-bg);
  font-size: 0.86em;
  font-weight: 500;
}
</style>
