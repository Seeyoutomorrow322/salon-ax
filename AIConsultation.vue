<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{
  customerId: string
}>()

const API_BASE_URL = 'http://127.0.0.1:3000'
const CHANGE_HAIR_API_URL = `${API_BASE_URL}/api/ai/change-hair`
// Uses the local mock API until the production consultations API is available.
const SAVE_CONSULTATION_API_URL = `${API_BASE_URL}/api/consultations`
const GENERATION_TIMEOUT_MS = 60_000
const SAVE_TIMEOUT_MS = 15_000

const styles = ['大波浪', '日系短发', '法式微卷'] as const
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
const errorMessage = ref('')
const toastMessage = ref('')

let generationController: AbortController | null = null
let toastTimer: ReturnType<typeof setTimeout> | undefined
const fileInput = ref<HTMLInputElement | null>(null)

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
  errorMessage.value = ''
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

  if (!file.type.startsWith('image/')) {
    errorMessage.value = '请选择有效的图片文件。'
    return
  }

  isReadingFile.value = true
  errorMessage.value = ''
  generatedImageUrl.value = ''
  revokePreviewUrl()
  originalFile.value = null
  originalImageUrl.value = ''

  try {
    const dataUrl = await readAsDataUrl(file)
    if (!authorized.value) return
    originalFile.value = file
    originalImageUrl.value = dataUrl
    originalPreviewUrl.value = URL.createObjectURL(file)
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
  }
})

onBeforeUnmount(() => {
  generationController?.abort()
  revokePreviewUrl()
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<template>
  <section class="mx-auto w-full max-w-3xl rounded-2xl bg-white p-6 shadow-lg sm:p-8">
    <header class="mb-6">
      <p class="text-sm font-semibold uppercase tracking-wide text-fuchsia-600">Salon AX · AI</p>
      <h2 class="mt-1 text-2xl font-bold text-slate-900">AI 发型设计</h2>
      <p class="mt-2 text-sm text-slate-500">上传客户照片，预览不同发型设计效果。</p>
    </header>

    <label class="mb-6 flex cursor-pointer items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm text-slate-700">
      <input
        v-model="authorized"
        type="checkbox"
        class="mt-0.5 h-4 w-4 rounded border-slate-300 text-fuchsia-600 focus:ring-fuchsia-500"
      />
      <span>我已获得客户照片授权，同意将照片用于 AI 发型设计。</span>
    </label>

    <div
      class="rounded-xl border-2 border-dashed border-slate-300 p-5 text-center transition-colors"
      :class="authorized ? 'hover:border-fuchsia-400' : 'bg-slate-50 opacity-60'"
      @dragover.prevent
      @drop.prevent="handleDrop"
    >
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        class="hidden"
        :disabled="!authorized || isGenerating"
        @change="handleFileChange"
      />
      <div v-if="originalPreviewUrl" class="space-y-3">
        <img
          :src="originalPreviewUrl"
          alt="客户原始照片预览"
          class="mx-auto max-h-72 rounded-lg object-contain"
        />
        <p class="text-sm text-slate-500">{{ originalFile?.name }}</p>
        <button
          type="button"
          class="text-sm font-medium text-fuchsia-700 underline disabled:cursor-not-allowed disabled:text-slate-400"
          :disabled="!authorized || isGenerating"
          @click="fileInput?.click()"
        >
          更换照片
        </button>
      </div>
      <div v-else>
        <p class="text-slate-600">将照片拖到这里，或点击下方按钮选择</p>
        <button
          type="button"
          class="mt-3 rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!authorized || isGenerating || isReadingFile"
          @click="fileInput?.click()"
        >
          {{ isReadingFile ? '照片读取中...' : '选择照片' }}
        </button>
      </div>
    </div>

    <div class="mt-7">
      <h3 class="mb-3 text-sm font-semibold text-slate-800">选择心仪发型</h3>
      <div class="grid gap-3 sm:grid-cols-3">
        <button
          v-for="style in styles"
          :key="style"
          type="button"
          class="rounded-xl border px-3 py-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          :class="
            selectedStyle === style
              ? 'border-fuchsia-600 bg-fuchsia-50 text-fuchsia-800 ring-2 ring-fuchsia-200'
              : 'border-slate-200 text-slate-700 hover:border-fuchsia-300'
          "
          :disabled="!authorized || isGenerating"
          :aria-pressed="selectedStyle === style"
          @click="selectedStyle = style"
        >
          {{ style }}
        </button>
      </div>
    </div>

    <div class="mt-6 text-center">
      <p v-if="isReadingFile" class="mb-3 text-sm text-slate-500">正在准备照片...</p>
      <p v-if="isGenerating" class="mb-3 font-semibold text-fuchsia-700" role="status">
        AI 正在疯狂画图...
      </p>
      <button
        v-if="!isGenerating"
        type="button"
        class="rounded-xl bg-fuchsia-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-fuchsia-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!authorized || !originalFile || isReadingFile"
        @click="generate"
      >
        开始 AI 生成
      </button>
    </div>

    <div v-if="generatedImageUrl" class="mt-8">
      <h3 class="mb-4 text-center text-lg font-bold text-slate-900">发型效果对比</h3>
      <div class="grid gap-4 sm:grid-cols-2">
        <figure class="relative overflow-hidden rounded-xl bg-slate-100">
          <img
            :src="originalPreviewUrl"
            alt="原图"
            class="h-64 w-full object-cover brightness-50"
          />
          <figcaption class="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
            原图
          </figcaption>
        </figure>
        <figure class="relative overflow-hidden rounded-xl bg-slate-100 ring-2 ring-fuchsia-300">
          <img
            :src="generatedImageUrl"
            alt="AI 生成的发型效果"
            class="h-64 w-full object-cover"
          />
          <figcaption class="absolute bottom-3 left-3 rounded-full bg-fuchsia-700/90 px-3 py-1 text-sm text-white">
            AI 生成 · {{ selectedStyle }}
          </figcaption>
        </figure>
      </div>
      <div class="mt-5 text-center">
        <button
          type="button"
          class="rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
          :disabled="!authorized || isSaving"
          @click="saveConsultation"
        >
          {{ isSaving ? '正在保存...' : '保存此方案' }}
        </button>
      </div>
    </div>

    <div v-if="errorMessage" class="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
      <p>{{ errorMessage }}</p>
      <button
        v-if="originalFile && !generatedImageUrl"
        type="button"
        class="mt-2 font-semibold underline disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!authorized || isGenerating"
        @click="generate"
      >
        重试
      </button>
    </div>

    <div
      v-if="toastMessage"
      class="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-600 px-5 py-3 font-medium text-white shadow-lg"
      role="status"
      aria-live="polite"
    >
      {{ toastMessage }}
    </div>
  </section>
</template>
