'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageProvider';
import { getHairDesignCopy } from '@/i18n/hairDesign';
import { createClient } from '@/lib/supabase/client';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const TRANSFORM_TIMEOUT_MS = 130_000;

function applyMorphology(mask, width, height, dilate) {
  const result = new Uint8Array(mask.length);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let value = dilate ? 0 : 1;

      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
          const neighborX = x + offsetX;
          const neighborY = y + offsetY;
          const isOutside =
            neighborX < 0 ||
            neighborX >= width ||
            neighborY < 0 ||
            neighborY >= height;

          if (isOutside) {
            if (!dilate) value = 0;
            continue;
          }

          const neighbor = mask[neighborY * width + neighborX];
          if (dilate && neighbor) {
            value = 1;
            break;
          }
          if (!dilate && !neighbor) {
            value = 0;
            break;
          }
        }
        if ((dilate && value) || (!dilate && !value)) break;
      }

      result[y * width + x] = value;
    }
  }

  return result;
}

function findLargestHairComponent(mask, width, height) {
  const visited = new Uint8Array(mask.length);
  let largestIndexes = [];
  let largestArea = 0;

  for (let index = 0; index < mask.length; index += 1) {
    if (!mask[index] || visited[index]) continue;

    const stack = [index];
    const componentIndexes = [];
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let sumX = 0;
    let sumY = 0;
    visited[index] = 1;

    while (stack.length) {
      const currentIndex = stack.pop();
      const x = currentIndex % width;
      const y = Math.floor(currentIndex / width);
      componentIndexes.push(currentIndex);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      sumX += x;
      sumY += y;

      const addNeighbor = (neighborIndex) => {
        if (mask[neighborIndex] && !visited[neighborIndex]) {
          visited[neighborIndex] = 1;
          stack.push(neighborIndex);
        }
      };

      if (x > 0) addNeighbor(currentIndex - 1);
      if (x < width - 1) addNeighbor(currentIndex + 1);
      if (y > 0) addNeighbor(currentIndex - width);
      if (y < height - 1) addNeighbor(currentIndex + width);
    }

    const area = componentIndexes.length;
    const componentWidth = maxX - minX + 1;
    const componentHeight = maxY - minY + 1;
    const areaRatio = area / mask.length;
    const centerX = sumX / area;
    const centerY = sumY / area;
    const isValid =
      areaRatio >= 0.05 &&
      areaRatio <= 0.35 &&
      centerY < 0.6 * height &&
      centerX >= 0.28 * width &&
      centerX <= 0.72 * width &&
      componentWidth >= 0.25 * width &&
      componentWidth <= 0.85 * width &&
      componentHeight >= 0.12 * height &&
      componentHeight <= 0.6 * height &&
      minY < 0.55 * height;

    if (isValid && area > largestArea) {
      largestIndexes = componentIndexes;
      largestArea = area;
    }
  }

  if (!largestIndexes.length) return null;

  const largestMask = new Uint8Array(mask.length);
  for (const index of largestIndexes) largestMask[index] = 1;
  return largestMask;
}
    
async function autoGenerateHairMask(imageFile) {
  let imageBitmap;
  try {
    imageBitmap = await createImageBitmap(imageFile);
  } catch {
    return null;
  }

  try {
    if (!imageBitmap.width || !imageBitmap.height) return null;

    const sampleWidth = 200;
    const sampleHeight = Math.max(
      1,
      Math.round((imageBitmap.height * sampleWidth) / imageBitmap.width),
    );
    console.log('[mask] 采样尺寸', sampleWidth, sampleHeight, '原图', imageBitmap.width, imageBitmap.height);
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sampleWidth;
    sampleCanvas.height = sampleHeight;
    const sampleContext = sampleCanvas.getContext('2d', {
      willReadFrequently: true,
    });
    if (!sampleContext) return null;

    sampleContext.imageSmoothingEnabled = false;
    sampleContext.drawImage(imageBitmap, 0, 0, sampleWidth, sampleHeight);
    const imageData = sampleContext.getImageData(
      0,
      0,
      sampleWidth,
      sampleHeight,
    );
    const pixelCount = sampleWidth * sampleHeight;
    const darkPixels = new Uint8Array(pixelCount);

    for (let index = 0; index < pixelCount; index += 1) {
      const pixelOffset = index * 4;
      const red = imageData.data[pixelOffset];
      const green = imageData.data[pixelOffset + 1];
      const blue = imageData.data[pixelOffset + 2];
      const luminance = 0.299 * red + 0.587 * green + 0.114 * blue;
      if (luminance < 60) darkPixels[index] = 1;
    }
    // 先腐蚀 1 次，断开头发与衣服、暗背景之间的细连接
    const erodedDarkPixels = applyMorphology(
      darkPixels,
      sampleWidth,
      sampleHeight,
      false,
    );
        let processedMask = findLargestHairComponent(
      erodedDarkPixels,        // ← 把 darkPixels 改成这个
      sampleWidth,
      sampleHeight,
    );
    if (!processedMask) return null;
        console.log('[mask] 找到候选块，面积', ((processedMask.reduce((a, b) => a + b, 0) / pixelCount) * 100).toFixed(1) + '%');
    for (let iteration = 0; iteration < 8; iteration += 1) {
      processedMask = applyMorphology(
        processedMask,
        sampleWidth,
        sampleHeight,
        true,
      );
    }
    for (let iteration = 0; iteration < 7; iteration += 1) {
      processedMask = applyMorphology(
        processedMask,
        sampleWidth,
        sampleHeight,
        false,
      );
    }

    let whitePixelCount = 0;
    for (const pixel of processedMask) whitePixelCount += pixel;
    const whitePixelRatio = whitePixelCount / pixelCount;
    if (whitePixelRatio < 0.05 || whitePixelRatio > 0.35) return null;

    const binaryMaskCanvas = document.createElement('canvas');
    binaryMaskCanvas.width = sampleWidth;
    binaryMaskCanvas.height = sampleHeight;
    const binaryMaskContext = binaryMaskCanvas.getContext('2d');
    if (!binaryMaskContext) return null;

    const binaryImageData = binaryMaskContext.createImageData(
      sampleWidth,
      sampleHeight,
    );
    for (let index = 0; index < processedMask.length; index += 1) {
      const pixelOffset = index * 4;
      const color = processedMask[index] ? 255 : 0;
      binaryImageData.data[pixelOffset] = color;
      binaryImageData.data[pixelOffset + 1] = color;
      binaryImageData.data[pixelOffset + 2] = color;
      binaryImageData.data[pixelOffset + 3] = 255;
    }
    binaryMaskContext.putImageData(binaryImageData, 0, 0);

    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = imageBitmap.width;
    outputCanvas.height = imageBitmap.height;
    const outputContext = outputCanvas.getContext('2d');
    if (!outputContext) return null;
    outputContext.imageSmoothingEnabled = false;
    outputContext.drawImage(
      binaryMaskCanvas,
      0,
      0,
      imageBitmap.width,
      imageBitmap.height,
    );

    return await new Promise((resolve) => {
      outputCanvas.toBlob(resolve, 'image/png');
    });
  } finally {
    imageBitmap.close();
  }
}

export default function AiConsultPage() {
  const { t, lang } = useLanguage();
  const aiText = (key) => getHairDesignCopy(lang, key);
  const [authorized, setAuthorized] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState(null);
  const [preferences, setPreferences] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [isRecommending, setIsRecommending] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [generatedImageUrl, setGeneratedImageUrl] = useState('');
  const [originalImagePath, setOriginalImagePath] = useState('');
  const [generatedImagePath, setGeneratedImagePath] = useState('');
  const [consultationId, setConsultationId] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorStage, setErrorStage] = useState('');
  const [requestId, setRequestId] = useState('');
  const [maskWarning, setMaskWarning] = useState('');
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(true);
  const [customersError, setCustomersError] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveToast, setSaveToast] = useState('');
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef('');
  const generationControllerRef = useRef(null);
  const elapsedIntervalRef = useRef(null);
  const saveToastTimeoutRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadCustomers() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('customers')
          .select('id, name_cn, phone')
          .order('name_cn');
        if (error) throw new Error('Customer list query failed');
        if (active) setCustomers(data ?? []);
      } catch {
        if (active) setCustomersError(t('hairDesign.customerLoadError'));
      } finally {
        if (active) setCustomersLoading(false);
      }
    }

    loadCustomers();
    return () => {
      active = false;
    };
  }, [t]);

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      generationControllerRef.current?.abort();
      if (elapsedIntervalRef.current) {
        window.clearInterval(elapsedIntervalRef.current);
      }
      if (saveToastTimeoutRef.current) {
        window.clearTimeout(saveToastTimeoutRef.current);
      }
    },
    [],
  );

  function clearPhoto() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = '';
    setPreviewUrl('');
    setImageFile(null);
    setRecommendations([]);
    setSelectedStyle(null);
    setGeneratedImageUrl('');
    setOriginalImagePath('');
    setGeneratedImagePath('');
    setConsultationId('');
    setIsSaved(false);
    setElapsedSeconds(0);
    setErrorMessage('');
    setErrorStage('');
    setRequestId('');
    setMaskWarning('');
    setSaveError('');
    setSaveToast('');
  }

  function handleAuthorizationChange(event) {
    const nextAuthorized = event.target.checked;
    setAuthorized(nextAuthorized);
    if (!nextAuthorized) {
      generationControllerRef.current?.abort();
      if (elapsedIntervalRef.current) {
        window.clearInterval(elapsedIntervalRef.current);
        elapsedIntervalRef.current = null;
      }
      clearPhoto();
    }
  }

  function handleFile(file) {
    if (!file || !authorized || isGenerating) return;

    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage(t('hairDesign.errorTooLarge'));
      return;
    }

    if (!ALLOWED_FILE_TYPES.has(file.type)) {
      setErrorMessage(t('hairDesign.errorInvalidType'));
      return;
    }

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextPreviewUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextPreviewUrl;
    setPreviewUrl(nextPreviewUrl);
    setImageFile(file);
    setRecommendations([]);
    setSelectedStyle(null);
    setGeneratedImageUrl('');
    setOriginalImagePath('');
    setGeneratedImagePath('');
    setConsultationId('');
    setIsSaved(false);
    setErrorMessage('');
    setErrorStage('');
    setRequestId('');
    setMaskWarning('');
    setSaveError('');
    setSaveToast('');
  }

  function handleFileChange(event) {
    handleFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function handleDrop(event) {
    event.preventDefault();
    handleFile(event.dataTransfer.files?.[0]);
  }

  async function getRecommendations() {
    if (
      !authorized ||
      !selectedCustomerId ||
      !imageFile ||
      !preferences.trim() ||
      isRecommending
    ) {
      return;
    }

    setErrorMessage('');
    setErrorStage('');
    setRequestId('');
    setRecommendations([]);
    setSelectedStyle(null);
    setGeneratedImageUrl('');
    setIsSaved(false);
    setIsRecommending(true);

    try {
      const response = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: preferences.trim() }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(result?.recommendations)) {
        setRequestId(result?.requestId || '');
        throw new Error(
          result?.errorMessage || result?.message || t('hairDesign.errorGenerate'),
        );
      }

      setRecommendations(result.recommendations);
      setRequestId(result.requestId || '');
      setIsSaved(false);
    } catch (error) {
      setErrorStage('recommend');
      setErrorMessage(
        error instanceof Error ? error.message : t('hairDesign.errorGenerate'),
      );
    } finally {
      setIsRecommending(false);
    }
  }

  async function generate() {
    if (
      !authorized ||
      !imageFile ||
      !selectedCustomerId ||
      !selectedStyle ||
      isGenerating
    ) {
      return;
    }

    setErrorMessage('');
    setErrorStage('');
    setRequestId('');
    setMaskWarning('');
    setSaveError('');
    setSaveToast('');
    setGeneratedImageUrl('');
    setIsSaved(false);
    setElapsedSeconds(0);
    setIsGenerating(true);
    const nextConsultationId = crypto.randomUUID();
    setConsultationId(nextConsultationId);
    const controller = new AbortController();
    generationControllerRef.current = controller;
    let timeout;
    let timedOut = false;

    try {
      const selectedRecommendation = recommendations.find(
        (recommendation) => recommendation.style === selectedStyle,
      );
      if (!selectedRecommendation) {
        throw new Error(t('hairDesign.errorResponse'));
      }

      const maskBlob = await autoGenerateHairMask(imageFile);
      if (!maskBlob) {
        setMaskWarning('自动识别头发区域失败，本次未限制编辑范围');
      }

      const formData = new FormData();
      formData.append('consultationId', nextConsultationId);
      formData.append('customerId', selectedCustomerId);
      formData.append('photoConsent', 'true');
      formData.append('photo', imageFile);
      formData.append(
        'stylePrompt',
        `Replace only the hair with ${selectedRecommendation.style}. Preserve the person's face, identity, pose, clothing, background, and lighting.`,
      );
      if (maskBlob) {
        formData.append('mask', new File([maskBlob], 'hair-mask.png', { type: 'image/png' }));
      }

      const startedAt = Date.now();
      elapsedIntervalRef.current = window.setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);
      timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, TRANSFORM_TIMEOUT_MS);

      const response = await fetch('/api/ai/transform', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      setRequestId(result?.requestId || '');
      if (
        !response.ok ||
        result?.status !== 'success' ||
        typeof result?.resultUrl !== 'string' ||
        typeof result?.originalImagePath !== 'string' ||
        typeof result?.resultImagePath !== 'string'
      ) {
        throw new Error(
          result?.errorMessage || result?.message || t('hairDesign.errorGenerate'),
        );
      }

      setGeneratedImageUrl(result.resultUrl);
      setOriginalImagePath(result.originalImagePath);
      setGeneratedImagePath(result.resultImagePath);
    } catch (error) {
      setErrorStage('transform');
      if (timedOut) {
        setErrorMessage(t('hairDesign.errorTimeout'));
      } else if (!controller.signal.aborted) {
        setErrorMessage(
          error instanceof TypeError
            ? t('hairDesign.errorNetwork')
            : error instanceof Error
              ? error.message
              : t('hairDesign.errorGenerate'),
        );
      }
    } finally {
      if (timeout) window.clearTimeout(timeout);
      if (elapsedIntervalRef.current) {
        window.clearInterval(elapsedIntervalRef.current);
        elapsedIntervalRef.current = null;
      }
      generationControllerRef.current = null;
      setIsGenerating(false);
    }
  }

  async function saveConsultation() {
    if (
      !selectedCustomerId ||
      !consultationId ||
      !originalImagePath ||
      !generatedImagePath ||
      !selectedStyle ||
      !generatedImageUrl ||
      isSaving
    ) {
      return;
    }

    setIsSaving(true);
    setSaveError('');
    setSaveToast('');

    try {
      const response = await fetch('/api/consultations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consultationId,
          customerId: selectedCustomerId,
          originalPhotoPath: originalImagePath,
          generatedImagePath,
          chosenStyle: selectedStyle,
          recommendations,
          preferences: { request: preferences.trim() },
          requestId,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.status !== 'success') {
        throw new Error(result?.message || t('hairDesign.saveError'));
      }

      setSaveToast(t('hairDesign.saveSuccess'));
      setIsSaved(true);
      if (saveToastTimeoutRef.current) {
        window.clearTimeout(saveToastTimeoutRef.current);
      }
      saveToastTimeoutRef.current = window.setTimeout(() => {
        setSaveToast('');
        saveToastTimeoutRef.current = null;
      }, 3000);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : t('hairDesign.saveError'),
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="max-w-3xl space-y-5">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-stone-900">
          {t('hairDesign.title')}
        </h1>
        <p className="mt-2 text-sm text-stone-500">
          {t('hairDesign.subtitle')}
        </p>
      </header>

      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="mb-5">
          <label
            htmlFor="consultation-customer"
            className="mb-2 block text-sm font-medium text-stone-800"
          >
            {t('hairDesign.selectCustomer')}
          </label>
          <select
            id="consultation-customer"
            value={selectedCustomerId}
            onChange={(event) => {
              setSelectedCustomerId(event.target.value);
              setRecommendations([]);
              setSelectedStyle(null);
              setGeneratedImageUrl('');
              setOriginalImagePath('');
              setGeneratedImagePath('');
              setConsultationId('');
              setIsSaved(false);
            }}
            disabled={customersLoading || isGenerating || isRecommending || isSaving}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200 disabled:bg-stone-100"
          >
            <option value="">
              {customersLoading
                ? t('hairDesign.loadingCustomers')
                : t('hairDesign.selectCustomerPlaceholder')}
            </option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name_cn}
                {customer.phone ? ` · ${customer.phone}` : ''}
              </option>
            ))}
          </select>
          {customersError ? (
            <p className="mt-2 text-sm text-stone-600" role="alert">
              {customersError}
            </p>
          ) : null}
        </div>

        <label className="mb-5 flex cursor-pointer items-start gap-3 rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
          <input
            type="checkbox"
            checked={authorized}
            onChange={handleAuthorizationChange}
            className="mt-0.5 h-4 w-4 rounded border-stone-300 accent-stone-900 focus:ring-stone-500"
          />
          <span>{t('hairDesign.authorization')}</span>
        </label>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          disabled={!authorized || isGenerating || isRecommending}
          className="hidden"
          aria-label={t('hairDesign.selectPhoto')}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
          disabled={!authorized || isGenerating || isRecommending}
          className="flex min-h-48 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-stone-300 bg-white p-5 text-center transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {previewUrl ? (
            <>
              <img
                src={previewUrl}
                alt={t('hairDesign.photoPreview')}
                className="max-h-72 max-w-full rounded-lg object-contain"
              />
              <span className="mt-3 text-sm text-stone-600">
                {imageFile?.name}
              </span>
              <span className="mt-1 text-sm font-medium text-stone-900">
                {t('hairDesign.changePhoto')}
              </span>
            </>
          ) : (
            <>
              <span className="text-sm text-stone-600">
                {t('hairDesign.dropHint')}
              </span>
              <span className="mt-3 rounded-lg bg-stone-900 px-4 py-2 text-sm text-white">
                {t('hairDesign.selectPhoto')}
              </span>
              <span className="mt-2 text-xs text-stone-500">
                {t('hairDesign.photoLimit')}
              </span>
            </>
          )}
        </button>

        <label className="mt-6 block">
          <span className="mb-2 block text-sm font-semibold text-stone-800">
            {aiText('preferences')}
          </span>
          <textarea
            value={preferences}
            onChange={(event) => {
              setPreferences(event.target.value);
              setRecommendations([]);
              setSelectedStyle(null);
              setGeneratedImageUrl('');
              setOriginalImagePath('');
              setGeneratedImagePath('');
              setConsultationId('');
              setIsSaved(false);
            }}
            placeholder={aiText('preferencesPlaceholder')}
            maxLength={2000}
            rows={3}
            disabled={!authorized || isGenerating || isRecommending}
            className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm disabled:bg-stone-100"
          />
        </label>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={getRecommendations}
            disabled={
              !authorized ||
              !selectedCustomerId ||
              !imageFile ||
              !preferences.trim() ||
              isRecommending ||
              isGenerating
            }
            className="rounded-lg border border-stone-400 px-4 py-2 text-sm text-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isRecommending
              ? aiText('recommending')
              : aiText('getRecommendations')}
          </button>
        </div>

        {recommendations.length ? (
          <div className="mt-6">
            <h2 className="mb-3 text-sm font-semibold text-stone-800">
              {aiText('chooseStyle')}
            </h2>
            <div className="grid gap-3 md:grid-cols-3">
              {recommendations.map((recommendation) => {
                const isSelected = selectedStyle === recommendation.style;
                return (
                  <button
                    key={recommendation.style}
                    type="button"
                    onClick={() => {
                      setSelectedStyle(recommendation.style);
                      setGeneratedImageUrl('');
                      setIsSaved(false);
                    }}
                    disabled={!authorized || isGenerating || isRecommending}
                    aria-pressed={isSelected}
                    className={`rounded-lg border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSelected
                        ? 'border-stone-500 bg-stone-100 ring-2 ring-stone-200'
                        : 'border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <span className="block font-semibold text-stone-900">
                      {recommendation.style}
                    </span>
                    <span className="mt-3 block text-xs font-medium text-stone-500">
                      {aiText('reason')}
                    </span>
                    <span className="mt-1 block text-sm text-stone-700">
                      {recommendation.reason}
                    </span>
                    <span className="mt-3 block text-xs font-medium text-stone-500">
                      {aiText('caution')}
                    </span>
                    <span className="mt-1 block text-sm text-stone-700">
                      {recommendation.caution}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-6 text-center">
          {isGenerating ? (
            <p className="mb-3 text-sm font-medium text-stone-700" role="status">
              {t('hairDesign.generating')} {elapsedSeconds}
              {t('hairDesign.seconds')}
            </p>
          ) : (
            <button
              type="button"
              onClick={generate}
              disabled={
                !authorized ||
                !imageFile ||
                !selectedCustomerId ||
                !selectedStyle ||
                isRecommending
              }
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('hairDesign.start')}
            </button>
          )}
        </div>

        {errorMessage ? (
          <p
            className="mt-5 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
            role="alert"
          >
            <strong className="block">{aiText('failed')}</strong>
            <span className="mt-1 block">{errorMessage}</span>
            {requestId ? <span className="mt-1 block text-xs">requestId: {requestId}</span> : null}
            {!isGenerating && !isRecommending ? (
              <button
                type="button"
                onClick={errorStage === 'recommend' ? getRecommendations : generate}
                className="mt-3 rounded-md border border-red-400 px-3 py-1.5 font-medium"
              >
                {errorStage === 'recommend'
                  ? aiText('retryRecommendation')
                  : aiText('retryTransform')}
              </button>
            ) : null}
          </p>
        ) : null}
        {maskWarning ? (
          <p
            className="mt-3 rounded-lg border border-stone-300 bg-stone-50 p-3 text-sm text-stone-700"
            role="status"
          >
            {maskWarning}
          </p>
        ) : null}
      </div>

      {generatedImageUrl ? (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-stone-900">
            {t('hairDesign.result')}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="relative flex min-h-64 items-center justify-center overflow-hidden rounded-lg bg-stone-100">
              <img
                src={previewUrl}
                alt={t('hairDesign.photoPreview')}
                className="max-h-96 w-full object-contain"
              />
              <div
                className="absolute inset-0 bg-black/25"
                aria-hidden="true"
              />
              <span className="absolute bottom-3 left-3 rounded-md bg-stone-900/80 px-3 py-1 text-sm font-medium text-white">
                {t('hairDesign.originalImage')}
              </span>
            </div>
            <div className="relative flex min-h-64 items-center justify-center overflow-hidden rounded-lg border-2 border-stone-400 bg-stone-50">
              <img
                src={generatedImageUrl}
                alt={`${t('hairDesign.aiGenerated')} · ${selectedStyle}`}
                className="max-h-96 w-full object-contain"
              />
              <span className="absolute bottom-3 left-3 rounded-md bg-stone-900/80 px-3 py-1 text-sm font-medium text-white">
                {t('hairDesign.aiGenerated')} · {selectedStyle}
              </span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={saveConsultation}
              disabled={
                !selectedCustomerId ||
                !consultationId ||
                !originalImagePath ||
                !generatedImagePath ||
                isSaving ||
                isSaved
              }
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving
                ? t('hairDesign.savingPlan')
                : t('hairDesign.savePlan')}
            </button>
            <a
              href={generatedImageUrl}
              download="hairstyle-design.png"
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700"
            >
              {t('hairDesign.download')}
            </a>
            <button
              type="button"
              onClick={generate}
              disabled={isGenerating}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('hairDesign.regenerate')}
            </button>
          </div>
          {saveError ? (
            <p
              className="mt-4 rounded-lg border border-stone-300 bg-stone-50 p-3 text-sm text-stone-700"
              role="alert"
            >
              {saveError}
            </p>
          ) : null}
        </section>
      ) : null}

      <p className="text-center text-xs text-stone-500">
        {t('hairDesign.disclaimer')}
      </p>

      {saveToast ? (
        <div
          className="fixed bottom-4 right-4 z-50 rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm text-stone-800 shadow-lg"
          role="status"
        >
          {saveToast}
        </div>
      ) : null}
    </section>
  );
}
