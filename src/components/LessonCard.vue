<template>
  <div class="lesson-card-root">
    <div class="period-line">
      <div class="number">{{ periodNumber }}</div>
      <div class="time">
        <span class="time-start">{{ startTime }}</span>
        <span class="time-sep">-</span>
        <span class="time-end">{{ endTime }}</span>
      </div>
    </div>

    <div class="content-col">
      <div v-if="hasSecondRow" class="second-row">
        <template v-if="single">
          <LessonInfo
            @open-entity="(e) => emit('open-entity', e)"
            :lesson="lessons[0]"
            :groupsMap="groupsMap"
            :teachersMap="teachersMap"
            :showSubject="showSubject"
            :prefer="prefer"
          />
        </template>
        <LessonSubject v-else :subject="commonSubject" :annotation="commonAnnotation" />
      </div>

      <div v-if="!single" class="multiple-blocks">
        <div v-for="l in lessons" :key="l.id" class="inner-block">
          <LessonInfo
            @open-entity="(e) => emit('open-entity', e)"
            :lesson="l"
            :groupsMap="groupsMap"
            :teachersMap="teachersMap"
            :showSubject="showSubject && !sameSubject"
            :prefer="prefer"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import LessonInfo from './LessonInfo.vue'
import LessonSubject from './LessonSubject.vue'

const emit = defineEmits(['open-entity'])

const props = defineProps({
  lessons: { type: Array, required: true },
  groupsMap: { type: Object, default: () => ({}) },
  teachersMap: { type: Object, default: () => ({}) },
  showSubject: { type: Boolean, default: true },
  prefer: { type: String, default: 'auto' }
})

const single = computed(() => (props.lessons || []).length === 1)
const lessons = computed(() => props.lessons || [])

const periodNumber = computed(() => {
  const attrs = lessons.value[0]?.attributes
  const number = attrs?.number
  const part = attrs?.part

  if (number === undefined || number === null || number === '') return ''
  if (part === undefined || part === null || Number(part) === 0) return String(number)

  return `${number}.${part}`
})
const startTime = computed(() => {
  const a = lessons.value[0]?.attributes
  return a?.startTime?.slice(0, 5) || ''
})
const endTime = computed(() => {
  const a = lessons.value[0]?.attributes
  return a?.endTime?.slice(0, 5) || ''
})

const commonSubject = computed(() => lessons.value[0]?.attributes?.subject || '')
const commonAnnotation = computed(() => lessons.value[0]?.attributes?.annotation?.trim() || '')
const sameSubject = computed(() => lessons.value.length > 1 && lessons.value.every(({ attributes }) =>
  (attributes?.subject || '') === commonSubject.value &&
  (attributes?.annotation?.trim() || '') === commonAnnotation.value
))
const hasSecondRow = computed(() => single.value || (sameSubject.value && props.showSubject))
</script>

<style scoped>
.lesson-card-root {
  --card-pad: 10px;

  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  min-width: 0;
  padding: var(--card-pad);
  border-radius: 16px;

  background: linear-gradient(135deg,
      var(--color-accent-bg-subtle) 0%,
      var(--color-accent-soft-bg-subtle) 100%
    ), var(--color-bg-surface-strong);
  backdrop-filter: blur(16px) saturate(150%);
  border: 1px solid var(--color-accent-border);
  box-shadow:
    0 8px 32px var(--color-backdrop),
    0 0 0 1px var(--color-accent-bg),
    inset 0 0 16px var(--color-accent-bg-subtle);

  transition: all 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.period-line {
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  align-items: center;
  gap: 12px;
}

.second-row{
  padding: 0 2px 0 8px;
}

.number {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--color-accent-bg);
  border: 1px solid var(--color-accent-border);
  color: var(--color-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 1.18rem;
  font-variant-numeric: tabular-nums;
  box-shadow: inset 0 0 0 1px var(--color-accent-bg-subtle);
  flex-shrink: 0;
}

.time {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--color-accent-soft);
  white-space: nowrap;
}


.time-sep { opacity: 0.5; }

.content-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.multiple-blocks {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.inner-block {
  background: var(--color-bg-surface-elevated);
  backdrop-filter: blur(8px);
  box-shadow: inset 0 0 0 1px var(--color-border);
  border-radius: 12px;
  padding: 6px 2px 6px 8px;
}



/* ── ≥ 420px ── number и time вертикально слева, content справа ── */
@container (min-width: 420px) {
  .lesson-card-root {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 12px;
    align-items: start;
  }

  .period-line {
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
  }

  .time {
    flex-direction: column;
    gap: 2px;
    font-size: 0.88rem;
    line-height: 1.15;
    text-align: center;
  }

  .time-sep {
    display: none;
  }

  .second-row{
  padding: 0 2px 0 6px;
}

}

/* ── ≥ 480px ── number слева, time справа от него (горизонтально), на одной высоте с центром number ── */
@container (min-width: 480px) {
  .lesson-card-root {
    grid-template-columns: 44px auto 1fr;
    column-gap: 12px;
  }

  .period-line {
    grid-column: 1 / 3;
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 12px;
    height: 44px;                    /* точно по высоте number */
  }

  /* .number {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
  } */

  .time {
    flex: 0 0 auto;
    min-width: 40px;
    justify-content: center;
    font-size: 0.9rem;
    text-align: center;
  }

  .time-sep {
    display: none;
  }

  .content-col {
    grid-column: 3;
    grid-row: 1;
  }
}


</style>
