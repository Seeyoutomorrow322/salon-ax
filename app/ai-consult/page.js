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
  {
    id: 'waves',
    key: 'hairDesign.styleWaves',
    reasonKey: 'hairDesign.styleWaves.reason',
    cautionKey: 'hairDesign.styleWaves.caution',
    prompt:
      'long voluminous hair with large soft waves, the waves starting around the jawline and flowing down to the shoulders or below',
  },
  {
    id: 'japanese-short',
    key: 'hairDesign.styleJapaneseShort',
    reasonKey: 'hairDesign.styleJapaneseShort.reason',
    cautionKey: 'hairDesign.styleJapaneseShort.caution',
    prompt:
      'a short Japanese-style bob ending above the jawline, light airy texture with soft bangs',
  },
  {
    id: 'french-curls',
    key: 'hairDesign.styleFrenchCurls',
    reasonKey: 'hairDesign.styleFrenchCurls.reason',
    cautionKey: 'hairDesign.styleFrenchCurls.caution',
    prompt:
      'shoulder-length hair with loose natural French curls and a soft airy finish',
  },
];
const PREFERENCE_PROMPT = {
  length: {
    short: 'short hair ending above the jaw',
    shoulder: 'shoulder-length hair',
    medium: 'mid-length hair below the shoulders',
    long: 'long hair',
  },
  style: {
    straight: 'straight smooth texture',
    wavy: 'wavy texture',
    curly: 'curly texture',
  },
  color: {
    black: 'natural black color',
    brown: 'warm brown color',
    ash: 'ash brown color',
    bleached: 'bleached light color',
  },
  difficulty: {
    low: 'low maintenance and easy to style at home',
    medium: 'moderate maintenance',
    high: 'high maintenance that requires daily styling',
  },
};
const PREFERENCE_GROUPS = [
  {
    id: 'length',
    label: 'hairDesign.preferenceLength',
    options: [
      ['short', 'hairDesign.preferenceShort'],
      ['shoulder', 'hairDesign.preferenceShoulder'],
      ['medium', 'hairDesign.preferenceMedium'],
      ['long', 'hairDesign.preferenceLong'],
    ],
  },
  {
    id: 'style',
    label: 'hairDesign.preferenceStyle',
    options: [
      ['straight', 'hairDesign.preferenceStraight'],
      ['wavy', 'hairDesign.preferenceWavy'],
      ['curly', 'hairDesign.preferenceCurly'],
    ],
  },
  {
    id: 'color',
    label: 'hairDesign.preferenceColor',
    options: [
      ['black', 'hairDesign.preferenceBlack'],
      ['brown', 'hairDesign.preferenceBrown'],
      ['ash', 'hairDesign.preferenceAsh'],
      ['bleached', 'hairDesign.preferenceBleached'],
    ],
  },
  {
    id: 'difficulty',
    label: 'hairDesign.preferenceDifficulty',
    options: [
      ['low', 'hairDesign.preferenceLow'],
      ['medium', 'hairDesign.preferenceMediumDifficulty'],
      ['high', 'hairDesign.preferenceHigh'],
    ],
  },
];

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

async function uploadOriginalPhoto(supabase, imageFile, uploadErrorMessage) {
  const extensionByType = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  const randomSuffix = crypto.randomUUID().replaceAll('-', '');
  const fileName = `${Date.now()}-${randomSuffix}.${extensionByType[imageFile.type]}`;
  const { data: uploadedFile, error: uploadError } = await supabase.storage
    .from('customer-photos')
    .upload(fileName, imageFile, {
      contentType: imageFile.type,
      upsert: false,
    });

  if (uploadError || !uploadedFile?.path) {
    throw new Error(uploadErrorMessage);
  }

  const { data: publicUrlData } = supabase.storage
    .from('customer-photos')
    .getPublicUrl(uploadedFile.path);
  if (!publicUrlData?.publicUrl) {
    throw new Error(uploadErrorMessage);
  }

  return { publicUrl: publicUrlData.publicUrl, path: uploadedFile.path };
}

async function buildMask(
  imageFile,
  supabase,
  failureMessage,
  setMaskWarning,
) {
  try {
    const maskBlob = await autoGenerateHairMask(imageFile);
    if (!maskBlob) {
      console.warn('自动识别头发区域失败');
      setMaskWarning(failureMessage);
      return null;
    }

    const maskFileName = `mask-${Date.now()}.png`;
    const { data: uploadedMask, error: maskUploadError } = await supabase.storage
      .from('customer-photos')
      .upload(maskFileName, maskBlob, {
        contentType: 'image/png',
        upsert: false,
      });
    if (maskUploadError || !uploadedMask?.path) {
        console.warn('自动识别蒙版上传失败', maskUploadError);
        setMaskWarning(failureMessage);
      return null;
    }

    const { data: maskPublicUrlData } = supabase.storage
      .from('customer-photos')
      .getPublicUrl(uploadedMask.path);
    if (!maskPublicUrlData?.publicUrl) {
      console.warn('获取自动识别蒙版 URL 失败');
      setMaskWarning(failureMessage);
      return null;
    }

    return maskPublicUrlData.publicUrl;
  } catch (error) {
    console.error('[mask] 自动识别抛异常:', error);
    setMaskWarning(failureMessage);
    return null;
  }
}

async function createManualHairMask(imageFile, selection, errorMessage) {
  let imageBitmap;
  try {
    imageBitmap = await createImageBitmap(imageFile);
    const left = Math.max(0, Math.floor(selection.x));
    const top = Math.max(0, Math.floor(selection.y));
    const right = Math.min(
      imageBitmap.width,
      Math.ceil(selection.x + selection.width),
    );
    const bottom = Math.min(
      imageBitmap.height,
      Math.ceil(selection.y + selection.height),
    );
    const width = right - left;
    const height = bottom - top;
    if (!width || !height) throw new Error(errorMessage);

    const sampleScale = Math.min(1, 400 / Math.max(width, height));
    const sampleWidth = Math.max(1, Math.round(width * sampleScale));
    const sampleHeight = Math.max(1, Math.round(height * sampleScale));
    const regionCanvas = document.createElement('canvas');
    regionCanvas.width = sampleWidth;
    regionCanvas.height = sampleHeight;
    const regionContext = regionCanvas.getContext('2d', {
      willReadFrequently: true,
    });
    if (!regionContext) throw new Error(errorMessage);
    regionContext.imageSmoothingEnabled = false;
    regionContext.drawImage(
      imageBitmap,
      left,
      top,
      width,
      height,
      0,
      0,
      sampleWidth,
      sampleHeight,
    );
    const sourcePixels = regionContext.getImageData(
      0,
      0,
      sampleWidth,
      sampleHeight,
    );
    const pixelCount = sampleWidth * sampleHeight;
    let mask = null;

    for (const threshold of [60, 50, 70, 45]) {
      const candidate = new Uint8Array(pixelCount);
      let whitePixelCount = 0;
      for (let index = 0; index < pixelCount; index += 1) {
        const pixelOffset = index * 4;
        const luminance =
          0.299 * sourcePixels.data[pixelOffset] +
          0.587 * sourcePixels.data[pixelOffset + 1] +
          0.114 * sourcePixels.data[pixelOffset + 2];
        if (luminance < threshold) {
          candidate[index] = 1;
          whitePixelCount += 1;
        }
      }

      const whiteRatio = whitePixelCount / pixelCount;
      if (whiteRatio >= 0.08 && whiteRatio <= 0.98) {
        mask = candidate;
        break;
      }
    }

    if (mask) {
      for (let iteration = 0; iteration < 6; iteration += 1) {
        mask = applyMorphology(mask, sampleWidth, sampleHeight, true);
      }
      for (let iteration = 0; iteration < 5; iteration += 1) {
        mask = applyMorphology(mask, sampleWidth, sampleHeight, false);
      }
    } else {
      mask = new Uint8Array(pixelCount).fill(1);
    }

    const maskRegion = regionContext.createImageData(sampleWidth, sampleHeight);
    for (let index = 0; index < pixelCount; index += 1) {
      const color = mask[index] ? 255 : 0;
      const pixelOffset = index * 4;
      maskRegion.data[pixelOffset] = color;
      maskRegion.data[pixelOffset + 1] = color;
      maskRegion.data[pixelOffset + 2] = color;
      maskRegion.data[pixelOffset + 3] = 255;
    }

    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = imageBitmap.width;
    outputCanvas.height = imageBitmap.height;
    const outputContext = outputCanvas.getContext('2d');
    if (!outputContext) throw new Error(errorMessage);
    outputContext.fillStyle = '#000';
    outputContext.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
    regionContext.putImageData(maskRegion, 0, 0);
    outputContext.imageSmoothingEnabled = false;
    outputContext.drawImage(regionCanvas, left, top, width, height);

    return await new Promise((resolve, reject) => {
      outputCanvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(errorMessage));
      }, 'image/png');
    });
  } catch (error) {
    if (error instanceof Error && error.message === errorMessage) throw error;
    throw new Error(errorMessage);
  } finally {
    imageBitmap?.close();
  }
}

export default function AiConsultPage() {
  const { t } = useLanguage();
  const [authorized, setAuthorized] = useState(false);
  const [preferences, setPreferences] = useState({
    length: '',
    style: '',
    color: '',
    difficulty: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [results, setResults] = useState([]);
  const [selectedResult, setSelectedResult] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [maskWarning, setMaskWarning] = useState('');
  const [maskChoiceRequired, setMaskChoiceRequired] = useState(false);
  const [isManualSelectionOpen, setIsManualSelectionOpen] = useState(false);
  const [isManualCanvasReady, setIsManualCanvasReady] = useState(false);
  const [manualSelectionRect, setManualSelectionRect] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(true);
  const [customersError, setCustomersError] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [photoPath, setPhotoPath] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveToast, setSaveToast] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);
  const [downloadFallbackUrl, setDownloadFallbackUrl] = useState('');
  const fileInputRef = useRef(null);
  const manualCanvasRef = useRef(null);
  const manualImageBitmapRef = useRef(null);
  const manualDragRef = useRef(null);
  const manualSelectionRectRef = useRef(null);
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
      manualImageBitmapRef.current?.close();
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

  useEffect(() => {
    if (!isManualSelectionOpen || !imageFile) return undefined;

    let active = true;
    setIsManualCanvasReady(false);
    createImageBitmap(imageFile)
      .then((imageBitmap) => {
        if (!active) {
          imageBitmap.close();
          return;
        }
        const canvas = manualCanvasRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !context) {
          imageBitmap.close();
          setErrorMessage(t('hairDesign.errorManualMask'));
          return;
        }
        manualImageBitmapRef.current = imageBitmap;
        canvas.width = imageBitmap.width;
        canvas.height = imageBitmap.height;
        context.drawImage(imageBitmap, 0, 0);
        drawManualSelection(manualSelectionRectRef.current);
        setIsManualCanvasReady(true);
      })
      .catch(() => {
        if (active) setErrorMessage(t('hairDesign.errorManualMask'));
      });

    return () => {
      active = false;
      manualImageBitmapRef.current?.close();
      manualImageBitmapRef.current = null;
    };
  }, [imageFile, isManualSelectionOpen, t]);

  function drawManualSelection(selection) {
    const canvas = manualCanvasRef.current;
    const imageBitmap = manualImageBitmapRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !imageBitmap || !context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(imageBitmap, 0, 0);
    if (!selection) return;

    context.fillStyle = 'rgba(255,0,0,0.25)';
    context.fillRect(
      selection.x,
      selection.y,
      selection.width,
      selection.height,
    );
    context.strokeStyle = 'rgba(255,0,0,0.95)';
    context.lineWidth =
      2 * (canvas.width / canvas.getBoundingClientRect().width);
    context.strokeRect(
      selection.x,
      selection.y,
      selection.width,
      selection.height,
    );
  }

  function getManualCanvasPoint(event) {
    const canvas = manualCanvasRef.current;
    if (!canvas) return null;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;

    return {
      x: Math.max(
        0,
        Math.min(
          canvas.width,
          (event.clientX - bounds.left) * (canvas.width / bounds.width),
        ),
      ),
      y: Math.max(
        0,
        Math.min(
          canvas.height,
          (event.clientY - bounds.top) * (canvas.height / bounds.height),
        ),
      ),
    };
  }

  function handleManualPointerDown(event) {
    if (!isManualCanvasReady) return;
    event.preventDefault();
    const point = getManualCanvasPoint(event);
    if (!point) return;

    manualDragRef.current = {
      pointerId: event.pointerId,
      start: point,
    };
    manualSelectionRectRef.current = null;
    setManualSelectionRect(null);
    drawManualSelection(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleManualPointerMove(event) {
    const drag = manualDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = getManualCanvasPoint(event);
    if (!point) return;

    drawManualSelection({
      x: Math.min(drag.start.x, point.x),
      y: Math.min(drag.start.y, point.y),
      width: Math.abs(point.x - drag.start.x),
      height: Math.abs(point.y - drag.start.y),
    });
  }

  function handleManualPointerUp(event) {
    const drag = manualDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = getManualCanvasPoint(event);
    manualDragRef.current = null;
    if (!point) return;

    const selection = {
      x: Math.min(drag.start.x, point.x),
      y: Math.min(drag.start.y, point.y),
      width: Math.abs(point.x - drag.start.x),
      height: Math.abs(point.y - drag.start.y),
    };
    if (selection.width < 1 || selection.height < 1) {
      manualSelectionRectRef.current = null;
      setManualSelectionRect(null);
      drawManualSelection(null);
      return;
    }

    manualSelectionRectRef.current = selection;
    setManualSelectionRect(selection);
    drawManualSelection(selection);
  }

  function redrawManualSelection() {
    manualDragRef.current = null;
    manualSelectionRectRef.current = null;
    setManualSelectionRect(null);
    drawManualSelection(null);
  }

  function clearPhoto() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = '';
    setPreviewUrl('');
    setImageFile(null);
    setResults([]);
    setSelectedResult(null);
    setPhotoPath('');
    setElapsedSeconds(0);
    setErrorMessage('');
    setMaskWarning('');
    setMaskChoiceRequired(false);
    setIsManualSelectionOpen(false);
    manualSelectionRectRef.current = null;
    setManualSelectionRect(null);
    setSaveError('');
    setSaveToast('');
    setDownloadFailed(false);
    setDownloadFallbackUrl('');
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
    setResults([]);
    setSelectedResult(null);
    setPhotoPath('');
    setErrorMessage('');
    setMaskWarning('');
    setMaskChoiceRequired(false);
    setIsManualSelectionOpen(false);
    manualSelectionRectRef.current = null;
    setManualSelectionRect(null);
    setSaveError('');
    setSaveToast('');
    setDownloadFailed(false);
    setDownloadFallbackUrl('');
  }

  function handleFileChange(event) {
    handleFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function handleDrop(event) {
    event.preventDefault();
    handleFile(event.dataTransfer.files?.[0]);
  }

  async function generateAll(options = {}) {
    if (!authorized || !imageFile || isGenerating) return;

    setErrorMessage('');
    setMaskWarning('');
    setSaveError('');
    setSaveToast('');
    setDownloadFailed(false);
    setDownloadFallbackUrl('');
    setResults([]);
    setSelectedResult(null);
    setElapsedSeconds(0);
    setPhotoPath('');
    setIsGenerating(true);
    const controller = new AbortController();
    generationControllerRef.current = controller;
    let timeout;
    let timedOut = false;

    try {
      const supabase = createClient();
      let maskImageUrl = null;
      if (options.manualSelection) {
        const maskBlob = await createManualHairMask(
          imageFile,
          options.manualSelection,
          t('hairDesign.errorManualMask'),
        );
        const maskFileName = `mask-manual-${Date.now()}.png`;
        const { data: uploadedMask, error: maskUploadError } =
          await supabase.storage
            .from('customer-photos')
            .upload(maskFileName, maskBlob, {
              contentType: 'image/png',
              upsert: false,
            });
        if (maskUploadError || !uploadedMask?.path) {
          throw new Error(t('hairDesign.errorUpload'));
        }
        const { data: maskPublicUrlData } = supabase.storage
          .from('customer-photos')
          .getPublicUrl(uploadedMask.path);
        if (!maskPublicUrlData?.publicUrl) {
          throw new Error(t('hairDesign.errorUpload'));
        }
        maskImageUrl = maskPublicUrlData.publicUrl;
      } else if (!options.generateWithoutMask) {
        maskImageUrl = await buildMask(
          imageFile,
          supabase,
          t('hairDesign.maskRecognitionFailed'),
          setMaskWarning,
        );
        if (!maskImageUrl) {
          setMaskChoiceRequired(true);
          return;
        }
      }

      setMaskChoiceRequired(false);
      setIsManualSelectionOpen(false);
      manualSelectionRectRef.current = null;
      setManualSelectionRect(null);
      setMaskWarning('');
      const { publicUrl, path } = await uploadOriginalPhoto(
        supabase,
        imageFile,
        t('hairDesign.errorUpload'),
      );
      setPhotoPath(path);

      async function submitStyle(style) {
        const preferenceFragments = Object.entries(preferences)
          .map(([key, value]) => PREFERENCE_PROMPT[key]?.[value])
          .filter(Boolean);
        const preferencePrompt = preferenceFragments.length
          ? `, ${preferenceFragments.join(', ')}`
          : '';
        const prompt = `Replace only the hair with ${style.prompt}${preferencePrompt}. Everything else in the photo stays exactly as it is.`;
        const response = await fetch('/api/hairstyle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageUrl: publicUrl,
            prompt,
            ...(maskImageUrl ? { maskImageUrl } : {}),
          }),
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
        return submission.taskId;
      }

      async function pollTask(taskId) {
        for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
          await waitForNextPoll(controller.signal);
          const pollResponse = await fetch(
            `/api/hairstyle/${encodeURIComponent(taskId)}`,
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
            return task.imageUrl;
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
        throw new Error(t('hairDesign.errorTimeout'));
      }

      function formatGenerationError(error) {
        if (timedOut) return t('hairDesign.errorTimeout');
        return error instanceof TypeError
          ? t('hairDesign.errorNetwork')
          : error instanceof Error
            ? error.message
            : t('hairDesign.errorGenerate');
      }

      const submissions = await Promise.all(
        HAIR_STYLES.map(async (style) => {
          try {
            return { style, taskId: await submitStyle(style) };
          } catch (error) {
            return { style, error };
          }
        }),
      );

      const pendingTasks = submissions.filter((submission) => submission.taskId);
      if (pendingTasks.length) {
        const startedAt = Date.now();
        elapsedIntervalRef.current = window.setInterval(() => {
          setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
        }, 1000);
        timeout = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, POLL_TIMEOUT_MS);
      }

      const nextResults = await Promise.all(
        submissions.map(async ({ style, taskId, error }) => {
          if (error) {
            return {
              styleId: style.id,
              styleName: style.key,
              imageUrl: '',
              error: formatGenerationError(error),
            };
          }

          try {
            return {
              styleId: style.id,
              styleName: style.key,
              imageUrl: await pollTask(taskId),
              error: '',
            };
          } catch (pollError) {
            return {
              styleId: style.id,
              styleName: style.key,
              imageUrl: '',
              error: formatGenerationError(pollError),
            };
          }
        }),
      );

      if (!controller.signal.aborted || timedOut) {
        setResults(nextResults);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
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

  const selectedResultData = results.find(
    (result) => result.styleId === selectedResult && result.imageUrl,
  );
  const selectedStyleConfig = HAIR_STYLES.find(
    (style) => style.id === selectedResult,
  );

  async function saveConsultation() {
    if (
      !selectedCustomerId ||
      !photoPath ||
      !selectedResultData ||
      !selectedStyleConfig ||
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
          customerId: selectedCustomerId,
          photoPath,
          chosenStyle: t(selectedStyleConfig.key),
          suggestions: [
            t(selectedStyleConfig.reasonKey),
            t(selectedStyleConfig.cautionKey),
          ],
          generatedImageUrl: selectedResultData.imageUrl,
          preferences,
        }),
      });

      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error(t('hairDesign.errorResponse'));
      }

      if (!response.ok) {
        throw new Error(result?.message || t('hairDesign.saveError'));
      }
      if (typeof result?.consultationId !== 'string' || !result.consultationId) {
        throw new Error(t('hairDesign.errorResponse'));
      }

      setSaveToast(t('hairDesign.saveSuccess'));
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

  async function downloadSelectedResult() {
    if (!selectedResultData || !selectedStyleConfig || isDownloading) return;

    setIsDownloading(true);
    setDownloadFailed(false);
    setDownloadFallbackUrl('');
    let objectUrl;

    try {
      const response = await fetch(selectedResultData.imageUrl);
      if (!response.ok) throw new Error('Image download failed');

      const imageBlob = await response.blob();
      objectUrl = URL.createObjectURL(imageBlob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `hairstyle-${selectedStyleConfig.id}-${Date.now()}.png`;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
      }
    } catch {
      setDownloadFailed(true);
      setDownloadFallbackUrl(selectedResultData.imageUrl);
    } finally {
      if (objectUrl) {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
      setIsDownloading(false);
    }
  }

  return (
    <section className="max-w-6xl space-y-5">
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
            onChange={(event) => setSelectedCustomerId(event.target.value)}
            disabled={customersLoading || isGenerating || isSaving}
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

        <div className="mt-6 space-y-4">
          <h2 className="text-sm font-semibold text-stone-800">
            {t('hairDesign.customerPreferences')}
          </h2>
          {PREFERENCE_GROUPS.map((group) => (
            <div key={group.id}>
              <p className="mb-2 text-sm text-stone-700">{t(group.label)}</p>
              <div className="flex flex-wrap gap-2">
                {group.options.map(([value, label]) => {
                  const isSelected = preferences[group.id] === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setPreferences((current) => ({
                          ...current,
                          [group.id]: value,
                        }));
                        setResults([]);
                        setSelectedResult(null);
                      }}
                      disabled={!authorized || isGenerating}
                      aria-pressed={isSelected}
                      className={`rounded-full border px-3 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? 'border-stone-500 bg-stone-100 text-stone-900'
                          : 'border-stone-200 text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {t(label)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 text-center">
          {isGenerating ? (
            <p className="mb-3 text-sm font-medium text-stone-700" role="status">
              {t('hairDesign.generatingAll')} · {t('hairDesign.elapsed')}{' '}
              {elapsedSeconds}
              {t('hairDesign.seconds')}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => generateAll()}
            disabled={
              !authorized || !imageFile || isGenerating || maskChoiceRequired
            }
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating
              ? t('hairDesign.generatingAll')
              : t('hairDesign.generateAll')}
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
        {maskChoiceRequired ? (
          <div
            className="mt-4 rounded-lg border border-stone-300 bg-stone-50 p-4"
            role="status"
          >
            <p className="mb-3 text-sm font-medium text-stone-800">
              {maskWarning || t('hairDesign.maskRecognitionFailed')}
            </p>
            {isManualSelectionOpen ? (
              <div>
                <p className="mb-3 text-sm text-stone-700">
                  {t('hairDesign.maskManualHint')}
                </p>
                <canvas
                  ref={manualCanvasRef}
                  aria-label={t('hairDesign.maskManualHint')}
                  onPointerDown={handleManualPointerDown}
                  onPointerMove={handleManualPointerMove}
                  onPointerUp={handleManualPointerUp}
                  onPointerCancel={handleManualPointerUp}
                  className="block h-auto w-full touch-none rounded-lg bg-stone-100"
                />
                <div className="mt-3 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={redrawManualSelection}
                    disabled={isGenerating}
                    className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t('hairDesign.maskRedraw')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      generateAll({ manualSelection: manualSelectionRect })
                    }
                    disabled={
                      !manualSelectionRect ||
                      !isManualCanvasReady ||
                      isGenerating
                    }
                    className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t('hairDesign.maskConfirmSelection')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage('');
                    setIsManualSelectionOpen(true);
                  }}
                  disabled={isGenerating}
                  className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t('hairDesign.maskManualSelect')}
                </button>
                <button
                  type="button"
                  onClick={() => generateAll({ generateWithoutMask: true })}
                  disabled={isGenerating}
                  className="rounded-lg border border-stone-400 px-4 py-2 text-sm text-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t('hairDesign.maskDirectGenerate')}
                </button>
              </div>
            )}
          </div>
        ) : maskWarning ? (
          <p
            className="mt-3 rounded-lg border border-stone-300 bg-stone-50 p-3 text-sm text-stone-700"
            role="status"
          >
            {maskWarning}
          </p>
        ) : null}
      </div>

      {results.length > 0 ? (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-stone-900">
            {t('hairDesign.result')}
          </h2>
          <p className="mb-3 text-center text-xs text-stone-400">
            {t('hairDesign.sampleAdviceNote')}
          </p>
          <div className="mb-5 flex items-center gap-4">
            <div className="flex h-40 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-stone-100">
              <img
                src={previewUrl}
                alt={t('hairDesign.photoPreview')}
                className="h-full w-full object-contain"
              />
            </div>
            <span className="text-sm font-medium text-stone-700">
              {t('hairDesign.originalImage')}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {HAIR_STYLES.map((style) => {
              const result = results.find(
                (item) => item.styleId === style.id,
              );
              const isSelected = selectedResult === style.id;
              return (
                <div
                  key={style.id}
                  className={`relative rounded-xl border p-3 transition ${
                    isSelected
                      ? 'border-2 border-stone-900'
                      : 'border-stone-200 hover:border-stone-400'
                  }`}
                >
                  {result?.imageUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedResult(style.id);
                        setSaveError('');
                        setSaveToast('');
                        setDownloadFailed(false);
                        setDownloadFallbackUrl('');
                      }}
                      disabled={isGenerating}
                      aria-pressed={isSelected}
                      className="w-full text-left disabled:cursor-not-allowed"
                    >
                      <img
                        src={result.imageUrl}
                        alt={`${t('hairDesign.aiGenerated')} · ${t(
                          result.styleName,
                        )}`}
                        className="h-72 w-full rounded-lg bg-stone-50 object-contain"
                      />
                      <span className="mt-3 block w-full break-words text-center text-sm font-semibold text-stone-900">
                        {t(style.key)}
                      </span>
                      <span className="mt-1 line-clamp-3 block w-full break-words text-center text-xs leading-relaxed text-stone-500">
                        {t(style.reasonKey)}
                      </span>
                      <span className="mt-1 line-clamp-2 block w-full break-words text-center text-xs leading-relaxed text-stone-400">
                        ⚠️ {t(style.cautionKey)}
                      </span>
                    </button>
                  ) : (
                    <>
                      <div className="flex h-72 items-center justify-center rounded-lg bg-stone-100 p-4 text-center text-sm text-stone-600">
                        {t('hairDesign.resultFailed')}
                      </div>
                      <span className="mt-3 block w-full break-words text-center text-sm font-semibold text-stone-900">
                        {t(style.key)}
                      </span>
                      <span className="mt-1 line-clamp-3 block w-full break-words text-center text-xs leading-relaxed text-stone-500">
                        {t(style.reasonKey)}
                      </span>
                      <span className="mt-1 line-clamp-2 block w-full break-words text-center text-xs leading-relaxed text-stone-400">
                        ⚠️ {t(style.cautionKey)}
                      </span>
                      <button
                        type="button"
                        onClick={generateAll}
                        disabled={!authorized || !imageFile || isGenerating}
                        className="mt-3 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-700 hover:border-stone-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {t('hairDesign.regenerateAll')}
                      </button>
                    </>
                  )}
                  {isSelected && result?.imageUrl ? (
                    <span className="pointer-events-none absolute right-5 top-5 flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-sm text-white">
                      ✔
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-stone-500">
            {!selectedResult
              ? t('hairDesign.selectResultHint')
              : !selectedCustomerId
                ? t('hairDesign.selectCustomerHint')
                : `${t('hairDesign.selectedPlanHint')} ${
                    selectedStyleConfig
                      ? t(selectedStyleConfig.key)
                      : ''
                  }`}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={saveConsultation}
              disabled={
                !selectedCustomerId ||
                !photoPath ||
                !selectedResultData ||
                isSaving
              }
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving
                ? t('hairDesign.savingPlan')
                : t('hairDesign.savePlan')}
            </button>
            <button
              type="button"
              onClick={downloadSelectedResult}
              disabled={!selectedResultData || isDownloading}
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDownloading
                ? t('hairDesign.downloading')
                : downloadFailed
                  ? t('hairDesign.downloadFailed')
                  : t('hairDesign.download')}
            </button>
            <button
              type="button"
              onClick={generateAll}
              disabled={!authorized || !imageFile || isGenerating}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('hairDesign.regenerate')}
            </button>
          </div>
          {downloadFallbackUrl ? (
            <p className="mt-3 text-center text-xs text-stone-500">
              <a
                href={downloadFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2"
              >
                {t('hairDesign.downloadFallback')}
              </a>
            </p>
          ) : null}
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
