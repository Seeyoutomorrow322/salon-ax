'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageProvider';
import { createClient } from '@/lib/supabase/client';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const POLL_INTERVAL_MS = 3_000;
const MAX_POLL_ATTEMPTS = 40;
const POLL_TIMEOUT_MS = POLL_INTERVAL_MS * MAX_POLL_ATTEMPTS;
const HAIR_STYLES = [
  { id: 'waves', key: 'hairDesign.styleWaves' },
  { id: 'japanese-short', key: 'hairDesign.styleJapaneseShort' },
  { id: 'french-curls', key: 'hairDesign.styleFrenchCurls' },
];

function waitForNextPoll(signal) {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      signal.removeEventListener('abort', handleAbort);
      resolve();
    }, POLL_INTERVAL_MS);
    const handleAbort = () => {
      window.clearTimeout(timeout);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', handleAbort, { once: true });
  });
}

export default function AiConsultPage() {
  const { t } = useLanguage();
  const [authorized, setAuthorized] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [generatedImageUrl, setGeneratedImageUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef('');
  const generationControllerRef = useRef(null);
  const elapsedIntervalRef = useRef(null);

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      generationControllerRef.current?.abort();
      if (elapsedIntervalRef.current) {
        window.clearInterval(elapsedIntervalRef.current);
      }
    },
    [],
  );

  function clearPhoto() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = '';
    setPreviewUrl('');
    setImageFile(null);
    setGeneratedImageUrl('');
    setElapsedSeconds(0);
    setErrorMessage('');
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
    setGeneratedImageUrl('');
    setErrorMessage('');
  }

  function handleFileChange(event) {
    handleFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function handleDrop(event) {
    event.preventDefault();
    handleFile(event.dataTransfer.files?.[0]);
  }

  async function generate() {
    if (!authorized || !imageFile || !selectedStyle || isGenerating) return;

    setErrorMessage('');
    setGeneratedImageUrl('');
    setElapsedSeconds(0);
    setIsGenerating(true);
    const controller = new AbortController();
    generationControllerRef.current = controller;
    let timeout;
    let timedOut = false;

    try {
      const extensionByType = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      };
      const randomSuffix = crypto.randomUUID().replaceAll('-', '');
      const fileName = `${Date.now()}-${randomSuffix}.${extensionByType[imageFile.type]}`;
      const supabase = createClient();
      const { data: uploadedFile, error: uploadError } = await supabase.storage
        .from('customer-photos')
        .upload(fileName, imageFile, {
          contentType: imageFile.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(t('hairDesign.errorUpload'));
      }

      const { data: publicUrlData } = supabase.storage
        .from('customer-photos')
        .getPublicUrl(uploadedFile.path);
      if (!publicUrlData?.publicUrl) {
        throw new Error(t('hairDesign.errorUpload'));
      }

      const selectedStyleConfig = HAIR_STYLES.find(
        (style) => style.id === selectedStyle,
      );
      const prompt = `Change the hairstyle to ${t(
        selectedStyleConfig.key,
      )}. Preserve the person's identity, face, pose, and background.`;
      const response = await fetch('/api/hairstyle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: publicUrlData.publicUrl, prompt }),
        signal: controller.signal,
      });

      let submission;
      try {
        submission = await response.json();
      } catch {
        throw new Error(t('hairDesign.errorResponse'));
      }

      if (!response.ok) {
        throw new Error(submission?.message || t('hairDesign.errorGenerate'));
      }
      if (typeof submission?.taskId !== 'string' || !submission.taskId) {
        throw new Error(t('hairDesign.errorResponse'));
      }

      const startedAt = Date.now();
      elapsedIntervalRef.current = window.setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);
      timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, POLL_TIMEOUT_MS);

      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
        await waitForNextPoll(controller.signal);
        const pollResponse = await fetch(
          `/api/hairstyle/${encodeURIComponent(submission.taskId)}`,
          { signal: controller.signal, cache: 'no-store' },
        );
        let task;
        try {
          task = await pollResponse.json();
        } catch {
          throw new Error(t('hairDesign.errorResponse'));
        }

        if (!pollResponse.ok) {
          throw new Error(task?.message || t('hairDesign.errorNetwork'));
        }
        if (task?.status === 'SUCCEEDED') {
          if (typeof task.imageUrl !== 'string' || !task.imageUrl) {
            throw new Error(t('hairDesign.errorResponse'));
          }
          setGeneratedImageUrl(task.imageUrl);
          break;
        }
        if (task?.status === 'FAILED') {
          throw new Error(task.error || t('hairDesign.errorGenerate'));
        }
        if (!['PENDING', 'RUNNING'].includes(task?.status)) {
          throw new Error(t('hairDesign.errorResponse'));
        }

        if (attempt === MAX_POLL_ATTEMPTS - 1) {
          throw new Error(t('hairDesign.errorTimeout'));
        }
      }
    } catch (error) {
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
          disabled={!authorized || isGenerating}
          className="hidden"
          aria-label={t('hairDesign.selectPhoto')}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
          disabled={!authorized || isGenerating}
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

        <div className="mt-6">
          <h2 className="mb-3 text-sm font-semibold text-stone-800">
            {t('hairDesign.chooseStyle')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {HAIR_STYLES.map((style) => {
              const isSelected = selectedStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setSelectedStyle(style.id)}
                  disabled={!authorized || isGenerating}
                  aria-pressed={isSelected}
                  className={`rounded-lg border px-3 py-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSelected
                      ? 'border-stone-500 bg-stone-100 text-stone-900 ring-2 ring-stone-200'
                      : 'border-stone-200 text-stone-700 hover:border-stone-400'
                  }`}
                >
                  {t(style.key)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 text-center">
          {isGenerating ? (
            <p className="mb-3 text-sm font-medium text-stone-700" role="status">
              {t('hairDesign.generating')} {elapsedSeconds}
              {t('hairDesign.seconds')}
            </p>
          ) : null}
          <button
            type="button"
            onClick={generate}
            disabled={!authorized || !imageFile || !selectedStyle || isGenerating}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating ? t('hairDesign.generating') : t('hairDesign.start')}
          </button>
        </div>

        {errorMessage ? (
          <p
            className="mt-5 rounded-lg border border-stone-300 bg-stone-50 p-3 text-sm text-stone-700"
            role="alert"
          >
            {errorMessage}
          </p>
        ) : null}
      </div>

      {generatedImageUrl ? (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-stone-900">
            {t('hairDesign.result')}
          </h2>
          <div className="rounded-lg bg-stone-50 p-3">
            <img
              src={generatedImageUrl}
              alt={`${t('hairDesign.result')} - ${t(
                HAIR_STYLES.find((style) => style.id === selectedStyle).key,
              )}`}
              className="mx-auto max-h-96 w-full rounded-lg object-contain"
            />
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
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
        </section>
      ) : null}
    </section>
  );
}
