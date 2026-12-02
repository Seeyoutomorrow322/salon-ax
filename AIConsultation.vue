<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const props = defineProps<{
  customerId: string
}>()
const route = useRoute()
const router = useRouter()
const currentStep = computed(() => route.params.step)

const API_BASE_URL = 'http://127.0.0.1:3000'
const CHANGE_HAIR_API_URL = `${API_BASE_URL}/api/ai/change-hair`
// Uses the local mock API until the production consultations API is available.
const SAVE_CONSULTATION_API_URL = `${API_BASE_URL}/api/consultations`
const GENERATION_TIMEOUT_MS = 60_000
const SAVE_TIMEOUT_MS = 15_000

const styleOptions = [
  { name: '大波浪', description: '柔和蓬松，修饰脸部轮廓', icon: '〰' },
  { name: '日系短发', description: '轻盈利落，突出五官线条', icon: '✦' },
  { name: '法式微卷', description: '慵懒自然，提升氛围感', icon: '⌁' },
] as const
const styles = styleOptions.map((style) => style.name) as ['大波浪', '日系短发', '法式微卷']
type HairStyle = (typeof styles)[number]

const authorized = ref(false)
const selectedStyle = ref<HairStyle>('大波浪')
const originalFile = ref<File | null>(null)
const originalPreviewUrl = ref('')
const originalImageUrl = ref('')
const generatedImageUrl = ref('')
const isReadingFile = ref(false)
const isGenerating = ref(false)
const isSaving = ref(false)
const isDragging = ref(false)
const errorMessage = ref('')
const toastMessage = ref('')
const savedConsultationId = ref('')

let generationController: AbortController | null = null
let toastTimer: ReturnType<typeof setTimeout> | undefined
const fileInput = ref<HTMLInputElement | null>(null)

function goToStep(step: 'photo' | 'style' | 'archive') {
  void router.push({ name: 'consultation-step', params: { step } })
}

watch(
  () => route.params.step,
  (step) => {
    if (step === 'style' && (!authorized.value || !originalFile.value)) {
      void router.replace({ name: 'consultation-step', params: { step: 'photo' } })
      return
    }

    if (step === 'archive' && (!authorized.value || !originalFile.value || !generatedImageUrl.value)) {
      const fallbackStep = authorized.value && originalFile.value ? 'style' : 'photo'
      void router.replace({ name: 'consultation-step', params: { step: fallbackStep } })
    }
  },
  { immediate: true },
)

function revokePreviewUrl() {
  if (originalPreviewUrl.value) {
    URL.revokeObjectURL(originalPreviewUrl.value)
    originalPreviewUrl.value = ''
  }
}

function clearPhoto() {
  revokePreviewUrl()
  originalFile.value = null
  originalImageUrl.value = ''
  generatedImageUrl.value = ''
  savedConsultationId.value = ''
  errorMessage.value = ''
}

function selectStyle(style: HairStyle) {
  if (selectedStyle.value !== style) {
    generatedImageUrl.value = ''
    savedConsultationId.value = ''
  }
  selectedStyle.value = style
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('无法读取所选图片。'))
    }
    reader.onerror = () => reject(new Error('读取图片失败，请重新选择。'))
    reader.readAsDataURL(file)
  })
}

async function setPhoto(file?: File) {
  if (!file || !authorized.value || isGenerating.value) return

  isDragging.value = false
  if (!file.type.startsWith('image/')) {
    errorMessage.value = '请选择有效的图片文件。'
    return
  }

  isReadingFile.value = true
  errorMessage.value = ''
  generatedImageUrl.value = ''
  savedConsultationId.value = ''
  revokePreviewUrl()
  originalFile.value = null
  originalImageUrl.value = ''

  try {
    const dataUrl = await readAsDataUrl(file)
    if (!authorized.value) return
    originalFile.value = file
    originalImageUrl.value = dataUrl
    originalPreviewUrl.value = URL.createObjectURL(file)
    goToStep('style')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '读取图片失败，请重试。'
  } finally {
    isReadingFile.value = false
  }
}

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  void setPhoto(input.files?.[0])
  input.value = ''
}

function handleDrop(event: DragEvent) {
  isDragging.value = false
  void setPhoto(event.dataTransfer?.files[0])
}

async function requestJson(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, { ...init, signal: controller.signal })
    let result: unknown
    try {
      result = await response.json()
    } catch {
      throw new Error('服务器返回了无法识别的响应。')
    }

    if (!response.ok) {
      const message =
        typeof result === 'object' && result !== null && 'message' in result &&
        typeof result.message === 'string'
          ? result.message
          : `请求失败（HTTP ${response.status}）。`
      throw new Error(message)
    }
    if (typeof result !== 'object' || result === null) {
      throw new Error('服务器返回了无法识别的响应。')
    }
    return result
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('请求超时，请检查网络后重试。')
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

async function generate() {
  if (!authorized.value || !originalFile.value || isGenerating.value) return

  errorMessage.value = ''
  generatedImageUrl.value = ''
  isGenerating.value = true
  generationController = new AbortController()
  const formData = new FormData()
  formData.append('image', originalFile.value)
  formData.append('style', selectedStyle.value)
  const timeout = setTimeout(() => generationController?.abort(), GENERATION_TIMEOUT_MS)

  try {
    const response = await fetch(CHANGE_HAIR_API_URL, {
      method: 'POST',
      body: formData,
      signal: generationController.signal,
    })
    let result: unknown
    try {
      result = await response.json()
    } catch {
      throw new Error('AI 接口返回了无法识别的响应。')
    }

    if (!response.ok) throw new Error(`AI 生成失败（HTTP ${response.status}）。`)
    if (
      typeof result !== 'object' ||
      result === null ||
      !('status' in result) ||
      result.status !== 'success' ||
      !('data' in result) ||
      typeof result.data !== 'object' ||
      result.data === null ||
      !('generatedImageUrl' in result.data) ||
      typeof result.data.generatedImageUrl !== 'string' ||
      !result.data.generatedImageUrl
    ) {
      throw new Error('AI 接口未返回有效的生成图片地址。')
    }
    generatedImageUrl.value = result.data.generatedImageUrl
    goToStep('archive')
  } catch (error) {
    if (authorized.value && originalFile.value) {
      errorMessage.value =
        error instanceof Error
          ? error.message
          : 'AI 生成失败，请重试。'
    }
  } finally {
    clearTimeout(timeout)
    generationController = null
    isGenerating.value = false
  }
}

async function saveConsultation() {
  if (
    !authorized.value ||
    !generatedImageUrl.value ||
    !originalImageUrl.value ||
    isSaving.value
  ) {
    return
  }

  isSaving.value = true
  errorMessage.value = ''

  try {
    const result = await requestJson(
      SAVE_CONSULTATION_API_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: props.customerId,
          // There is no original-photo upload endpoint in this contract, so send its data URL
          // instead of the temporary blob preview URL. Joseph's API must store/accept this value.
          originalImageUrl: originalImageUrl.value,
          generatedImageUrl: generatedImageUrl.value,
          style: selectedStyle.value,
        }),
      },
      SAVE_TIMEOUT_MS,
    )

    if (
      typeof result !== 'object' ||
      result === null ||
      !('status' in result) ||
      result.status !== 'success' ||
      !('consultationId' in result) ||
      typeof result.consultationId !== 'string'
    ) {
      throw new Error('归档接口未返回有效的咨询记录编号。')
    }

    toastMessage.value = '已归档至客户档案'
    savedConsultationId.value = result.consultationId
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toastMessage.value = ''
    }, 3_000)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '保存失败，请重试。'
  } finally {
    isSaving.value = false
  }
}

watch(authorized, (hasAuthorization) => {
  if (!hasAuthorization) {
    generationController?.abort()
    clearPhoto()
    if (currentStep.value !== 'photo') {
      goToStep('photo')
    }
  }
})

onBeforeUnmount(() => {
  generationController?.abort()
  revokePreviewUrl()
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<template>
  <section class="mx-auto w-full max-w-6xl overflow-hidden rounded-[32px] border border-white/80 bg-[#fbfaf8] shadow-[0_30px_90px_-50px_rgba(40,34,32,0.45)]">
    <header class="relative overflow-hidden border-b border-stone-200/80 bg-gradient-to-br from-white via-[#fbfaf8] to-[#f1f0eb] px-6 py-8 sm:px-10 sm:py-10">
      <div class="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-[#d6d4ca]/50"></div>
      <div class="pointer-events-none absolute right-16 top-10 h-40 w-40 rounded-full border border-[#d6d4ca]/40"></div>
      <div class="relative flex flex-wrap items-start justify-between gap-6">
        <div>
          <div class="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#777a6b]">
            <span class="flex h-9 w-9 items-center justify-center rounded-full bg-[#e7e8df] font-serif text-base tracking-normal text-[#626858]">S</span>
            Salon AX <span class="text-stone-300">/</span> 智能咨询
          </div>
          <h1 class="mt-6 font-serif text-4xl font-medium tracking-tight text-[#272925] sm:text-5xl">设计一场<span class="text-[#8f9480]">新的相遇</span></h1>
          <p class="mt-3 max-w-xl text-sm leading-7 text-stone-500 sm:text-base">AI 发型咨询 · 将灵感变成客户看得见的选择</p>
        </div>
        <div class="relative rounded-2xl border border-white/90 bg-white/75 px-4 py-3 shadow-sm backdrop-blur">
          <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-400">Consultation</p>
          <p class="mt-1 text-sm font-semibold tracking-wide text-stone-700">{{ customerId }}</p>
        </div>
      </div>

      <nav aria-label="咨询步骤" class="relative mt-9">
        <ol class="flex max-w-2xl items-center gap-2 text-xs font-medium sm:text-sm">
          <li>
            <RouterLink
              :to="{ name: 'consultation-step', params: { step: 'photo' } }"
              :aria-current="currentStep === 'photo' ? 'step' : undefined"
              class="flex items-center gap-2 transition-colors"
              :class="currentStep === 'photo' ? 'text-[#4f5547]' : 'text-stone-400 hover:text-stone-700'"
            >
              <span class="flex h-8 w-8 items-center justify-center rounded-full text-xs transition" :class="currentStep === 'photo' ? 'bg-[#737966] text-white shadow-sm' : 'border border-stone-300 bg-white text-stone-500'">1</span>
              <span>照片</span>
            </RouterLink>
          </li>
          <li class="h-px flex-1 bg-stone-200"></li>
          <li>
            <RouterLink
              :to="{ name: 'consultation-step', params: { step: 'style' } }"
              :aria-current="currentStep === 'style' ? 'step' : undefined"
              class="flex items-center gap-2 transition-colors"
              :class="currentStep === 'style' ? 'text-[#4f5547]' : originalFile ? 'text-stone-600 hover:text-stone-900' : 'text-stone-400'"
            >
              <span class="flex h-8 w-8 items-center justify-center rounded-full text-xs transition" :class="currentStep === 'style' ? 'bg-[#737966] text-white shadow-sm' : originalFile ? 'border border-[#c7cbbd] bg-[#f1f2ec] text-[#626858]' : 'border border-stone-300 bg-white text-stone-400'">2</span>
              <span>方案</span>
            </RouterLink>
          </li>
          <li class="h-px flex-1 bg-stone-200"></li>
          <li>
            <RouterLink
              :to="{ name: 'consultation-step', params: { step: 'archive' } }"
              :aria-current="currentStep === 'archive' ? 'step' : undefined"
              class="flex items-center gap-2 transition-colors"
              :class="currentStep === 'archive' ? 'text-[#4f5547]' : generatedImageUrl ? 'text-stone-600 hover:text-stone-900' : 'text-stone-400'"
            >
              <span class="flex h-8 w-8 items-center justify-center rounded-full text-xs transition" :class="currentStep === 'archive' ? 'bg-[#737966] text-white shadow-sm' : generatedImageUrl ? 'border border-[#c7cbbd] bg-[#f1f2ec] text-[#626858]' : 'border border-stone-300 bg-white text-stone-400'">3</span>
              <span>归档</span>
            </RouterLink>
          </li>
        </ol>
      </nav>
    </header>

    <div class="px-5 py-7 sm:px-10 sm:py-10">
      <label v-if="currentStep === 'photo'" class="mb-8 flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e4e5dc] bg-[#f2f3ed] p-4 text-sm text-stone-600 transition hover:border-[#c8cbbb] hover:bg-[#eef0e8] sm:p-5">
        <input
          v-model="authorized"
          type="checkbox"
          class="mt-0.5 h-5 w-5 rounded border-stone-300 text-[#737966] focus:ring-[#a6ab98]"
        />
        <span>
          <strong class="font-semibold text-stone-800">客户照片授权</strong>
          <span class="mt-1 block leading-6 text-stone-500">我已获得客户同意，将照片用于本次 AI 发型效果预览。</span>
        </span>
      </label>

      <div class="grid gap-8">
        <div v-if="currentStep === 'photo'" class="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div class="mb-4 flex items-end justify-between gap-4">
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#858a77]">01 / Portrait</p>
                <h2 class="mt-2 text-2xl font-medium tracking-tight text-[#292b26]">客户正面照片</h2>
              </div>
              <span class="rounded-full bg-[#f1f0eb] px-3 py-1.5 text-xs text-stone-500">清晰正面照最佳</span>
            </div>
            <div
              class="group flex min-h-[340px] flex-col items-center justify-center rounded-[26px] border border-dashed px-6 py-9 text-center transition-all duration-300"
              :class="isDragging
                ? 'border-[#858a77] bg-[#f0f1eb] ring-4 ring-[#e6e8df]'
                : authorized
                  ? 'border-[#d2d3c9] bg-white hover:border-[#aeb3a1] hover:bg-[#fdfdfa] hover:shadow-[0_18px_40px_-32px_rgba(80,85,71,0.6)]'
                  : 'border-stone-200 bg-[#f7f7f4]'"
              :aria-disabled="!authorized"
              @dragenter.prevent="isDragging = authorized"
              @dragover.prevent="isDragging = authorized"
              @dragleave.prevent="isDragging = false"
              @drop.prevent="handleDrop"
            >
              <input ref="fileInput" type="file" accept="image/*" class="hidden" :disabled="!authorized || isGenerating" @change="handleFileChange" />
              <div v-if="originalPreviewUrl" class="w-full space-y-4">
                <img :src="originalPreviewUrl" alt="客户原始照片预览" class="mx-auto h-72 w-full rounded-2xl object-cover shadow-sm" />
                <div class="flex items-center justify-between gap-3 rounded-xl bg-[#f6f5f1] px-4 py-3 text-left">
                  <p class="truncate text-sm text-stone-600">{{ originalFile?.name }}</p>
                  <button type="button" class="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-[#686e5b] transition hover:bg-white hover:text-[#454b3b] disabled:cursor-not-allowed disabled:text-stone-400" :disabled="!authorized || isGenerating" @click="fileInput?.click()">更换照片</button>
                </div>
              </div>
              <div v-else class="flex flex-col items-center">
                <div class="flex h-[72px] w-[72px] items-center justify-center rounded-[24px] border border-[#e4e5dc] bg-[#f4f4ef] text-[#858a77] shadow-sm transition duration-300" :class="authorized ? 'group-hover:-translate-y-1 group-hover:bg-[#eceee6]' : 'text-stone-400'">
                  <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4 16.5v1A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5v-1M12 15V4m0 0L8 8m4-4 4 4" />
                  </svg>
                </div>
                <p class="mt-5 text-base font-medium text-stone-800">{{ authorized ? '将客户照片拖放到这里' : '请先完成照片授权' }}</p>
                <p class="mt-2 max-w-xs text-sm leading-6 text-stone-500">
                  {{ authorized ? '或从设备中选择一张清晰的正面照片，开始 AI 发型设计。' : '勾选上方授权确认后，即可上传客户照片。' }}
                </p>
                <button type="button" class="mt-6 inline-flex items-center gap-2 rounded-full bg-[#737966] px-6 py-3 text-sm font-medium text-white shadow-[0_8px_20px_-12px_rgba(73,79,63,0.8)] transition hover:-translate-y-0.5 hover:bg-[#626858] hover:shadow-md disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500 disabled:shadow-none" :disabled="!authorized || isGenerating || isReadingFile" @click="fileInput?.click()">
                  <svg v-if="!isReadingFile" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14m-7-7h14" />
                  </svg>
                  {{ isReadingFile ? '照片读取中...' : '选择照片' }}
                </button>
                <span class="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-stone-400">JPG · PNG · WEBP</span>
              </div>
            </div>
          </div>

          <aside class="flex flex-col justify-between rounded-[26px] bg-[#f2f1ec] p-6 sm:p-7">
            <div>
              <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#858a77]">A little guidance</p>
              <h3 class="mt-3 font-serif text-2xl text-[#33352f]">一张好照片，<br />让灵感更真实。</h3>
              <p class="mt-3 text-sm leading-6 text-stone-500">选择光线自然、面部清晰的正面照片，AI 预览将更贴近客户本身。</p>
            </div>
            <ul class="mt-8 space-y-4 text-sm text-stone-600">
              <li class="flex gap-3"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs text-[#737966]">01</span><span>面部正对镜头，尽量露出完整发际线</span></li>
              <li class="flex gap-3"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs text-[#737966]">02</span><span>使用柔和光线，避免强逆光与重滤镜</span></li>
              <li class="flex gap-3"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs text-[#737966]">03</span><span>确保照片已获得客户授权</span></li>
            </ul>
            <div class="mt-8 flex items-center gap-2 border-t border-stone-300/70 pt-5 text-xs text-stone-400">
              <svg class="h-4 w-4 text-[#858a77]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3 5 6v5c0 4.5 2.9 8.3 7 10 4.1-1.7 7-5.5 7-10V6l-7-3Z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4" />
              </svg>
              照片仅用于本次发型效果预览
            </div>
          </aside>
        </div>

        <div v-if="currentStep === 'style'" class="mx-auto w-full max-w-5xl">
          <div class="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#858a77]">02 / Direction</p>
              <h2 class="mt-2 text-2xl font-medium tracking-tight text-[#292b26]">选择发型方向</h2>
              <p class="mt-2 text-sm leading-6 text-stone-500">挑选适合客户气质的造型，生成专属效果预览。</p>
            </div>
            <div class="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-2.5 pr-4 shadow-sm">
              <img v-if="originalPreviewUrl" :src="originalPreviewUrl" alt="已选择的客户照片" class="h-12 w-12 rounded-xl object-cover" />
              <div>
                <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">客户照片</p>
                <p class="mt-1 max-w-[180px] truncate text-xs font-medium text-stone-700">{{ originalFile?.name }}</p>
              </div>
              <button type="button" class="ml-1 rounded-full px-2 py-1 text-xs font-medium text-[#737966] transition hover:bg-[#f2f3ed]" @click="goToStep('photo')">更换</button>
            </div>
          </div>

          <div class="grid gap-4 md:grid-cols-3">
            <button
              v-for="style in styleOptions"
              :key="style.name"
              type="button"
              class="group relative flex min-h-[190px] flex-col items-start rounded-[24px] border p-5 text-left transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_35px_-24px_rgba(73,79,63,0.45)] disabled:cursor-not-allowed disabled:opacity-50"
              :class="
                selectedStyle === style.name
                  ? 'border-[#9da38f] bg-[#f0f1eb] shadow-[0_12px_30px_-22px_rgba(73,79,63,0.55)] ring-1 ring-[#c6cabb]'
                  : 'border-stone-200 bg-white hover:border-[#c4c9b8]'
              "
              :disabled="!authorized || !originalFile || isGenerating"
              :aria-pressed="selectedStyle === style.name"
              @click="selectStyle(style.name)"
            >
              <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f1ec] text-xl text-[#777d68] transition group-hover:bg-white">{{ style.icon }}</span>
              <span class="mt-5 text-base font-semibold text-stone-800">{{ style.name }}</span>
              <span class="mt-1 text-sm leading-6 text-stone-500">{{ style.description }}</span>
              <span v-if="selectedStyle === style.name" class="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-[#737966] text-xs text-white">✓</span>
            </button>
          </div>

          <div v-if="isGenerating" class="mt-8 rounded-[26px] border border-stone-200 bg-white p-5 sm:p-6">
            <div class="flex items-center gap-3">
              <span class="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#eff0e9]">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#c6cabb] opacity-40"></span>
                <span class="relative h-2.5 w-2.5 rounded-full bg-[#737966]"></span>
              </span>
              <div>
                <p class="text-sm font-semibold text-stone-800" role="status">正在为客户生成专属造型...</p>
                <p class="mt-1 text-xs text-stone-400">AI 正在融合照片与所选风格，请稍候</p>
              </div>
            </div>
            <div class="mt-5 grid gap-3 sm:grid-cols-2">
              <div v-for="placeholder in 2" :key="placeholder" class="h-36 animate-pulse rounded-2xl bg-gradient-to-r from-[#f1f1ec] via-[#f8f8f5] to-[#f1f1ec]"></div>
            </div>
          </div>

          <div v-else class="mt-8 flex flex-col items-start justify-between gap-5 rounded-[26px] bg-[#f2f1ec] p-5 sm:flex-row sm:items-center sm:px-7">
            <div>
              <p class="font-semibold text-stone-800">为客户预览新造型</p>
              <p class="mt-1 text-sm leading-6 text-stone-500">生成通常需要几秒钟，完成后可查看对比并保存方案。</p>
            </div>
            <button
              type="button"
              class="inline-flex shrink-0 items-center gap-3 rounded-full bg-[#737966] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_10px_25px_-14px_rgba(73,79,63,0.8)] transition hover:-translate-y-0.5 hover:bg-[#626858] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="!authorized || !originalFile || isReadingFile"
              @click="generate"
            >
              生成效果图并继续
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        <section v-if="currentStep === 'archive' && generatedImageUrl" class="mx-auto w-full max-w-5xl">
          <div class="mb-8 text-center">
            <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#858a77]">03 / Archive</p>
            <h2 class="mt-2 text-3xl font-medium tracking-tight text-[#292b26]">确认效果并归档</h2>
            <p class="mt-3 text-sm leading-6 text-stone-500">细看造型前后变化，满意后保存到客户档案。</p>
          </div>
          <div class="grid gap-5 sm:grid-cols-2">
            <figure class="group relative overflow-hidden rounded-[26px] bg-[#f1f0eb] shadow-sm ring-1 ring-stone-200/80">
              <div class="absolute left-4 top-4 z-10 rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur">原始照片</div>
              <img
                :src="originalPreviewUrl"
                alt="原图"
                class="h-80 w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04]"
              />
              <figcaption class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent px-5 pb-4 pt-12 text-sm font-medium text-white">
                客户原貌
              </figcaption>
            </figure>
            <figure class="group relative overflow-hidden rounded-[26px] bg-[#f1f0eb] shadow-sm ring-1 ring-stone-200/80">
              <div class="absolute left-4 top-4 z-10 rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur">AI 造型预览</div>
              <img
                :src="generatedImageUrl"
                alt="AI 生成的发型效果"
                class="h-80 w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04]"
              />
              <figcaption class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent px-5 pb-4 pt-12 text-sm font-medium text-white">
                {{ selectedStyle }} · 专属设计
              </figcaption>
            </figure>
          </div>

          <div class="mt-7 flex flex-col items-center justify-between gap-5 rounded-[26px] bg-[#f2f1ec] p-5 sm:flex-row sm:px-7">
            <div>
              <p class="font-semibold text-stone-800">方案已准备就绪</p>
              <p class="mt-1 text-sm text-stone-500">确认后将本次效果保存至客户档案。</p>
            </div>
            <div class="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <button
                type="button"
                class="rounded-full border border-stone-300 bg-white px-5 py-3 text-sm font-medium text-stone-600 transition hover:border-[#aeb3a1] hover:text-stone-800"
                @click="goToStep('style')"
              >
                返回修改方案
              </button>
              <button
                type="button"
                class="inline-flex items-center justify-center gap-2 rounded-full bg-[#737966] px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_25px_-14px_rgba(73,79,63,0.8)] transition hover:-translate-y-0.5 hover:bg-[#626858] hover:shadow-md disabled:cursor-wait disabled:opacity-60"
                :disabled="!authorized || isSaving || Boolean(savedConsultationId)"
                @click="saveConsultation"
              >
                <svg v-if="isSaving" class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4Zm2 5.291A7.962 7.962 0 0 1 4 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647Z" />
                </svg>
                {{ isSaving ? '正在保存...' : savedConsultationId ? '已保存至客户档案' : '确认并保存归档' }}
              </button>
            </div>
          </div>
          <p v-if="savedConsultationId" class="mt-5 rounded-2xl border border-[#dce4d8] bg-[#f1f5ef] px-5 py-4 text-center text-sm text-[#5b705b]" role="status">
            已归档，记录编号：{{ savedConsultationId }}
          </p>
        </section>
      </div>

      <div v-if="errorMessage" class="mt-7 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-100 font-semibold">!</span>
        <div>
          <p>{{ errorMessage }}</p>
          <button
            v-if="originalFile && !generatedImageUrl"
            type="button"
            class="mt-2 font-semibold underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!authorized || isGenerating"
            @click="generate"
          >
            重试
          </button>
        </div>
      </div>

      <div
        v-if="toastMessage"
        class="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/20 bg-[#4f5547]/95 px-6 py-3.5 text-sm font-medium text-white shadow-xl backdrop-blur"
        role="status"
        aria-live="polite"
      >
        {{ toastMessage }}
      </div>
    </div>
  </section>
</template>
