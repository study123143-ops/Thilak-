import React, { useState } from 'react';
import { ImagePlus, Upload, X } from 'lucide-react';
import { STUDIO_IMAGE_PRESETS } from '../data/catalogSeed';
import {
  DEVICE_CATEGORIES,
  DEVICE_CONDITIONS,
  DeviceCategory,
  DeviceCondition,
  DeviceItem,
  VALIDATION_LIMITS,
} from '../types/marketplace';
import { compressImageFile } from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface UploadDeviceModalProps {
  onClose: () => void;
  onSubmitDevice: (
    payload: Omit<DeviceItem, 'id' | 'ownerId' | 'ownerName' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

export const UploadDeviceModal: React.FC<UploadDeviceModalProps> = ({
  onClose,
  onSubmitDevice,
}) => {
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<DeviceCategory>('Cameras & Optics');
  const [condition, setCondition] = useState<DeviceCondition>('Mint');
  const [description, setDescription] = useState('');
  const [specsInput, setSpecsInput] = useState('');
  const [imageUrl, setImageUrl] = useState(STUDIO_IMAGE_PRESETS[1].url);
  const [imageMode, setImageMode] = useState<'upload' | 'url' | 'preset'>('upload');
  const [urlInput, setUrlInput] = useState('');
  const [originalPrice, setOriginalPrice] = useState('149900');
  const [rentPricePerDay, setRentPricePerDay] = useState('3500');
  const [forSale, setForSale] = useState(false);
  const [buyPrice, setBuyPrice] = useState('135000');
  const [stock, setStock] = useState('1');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploadingImage(true);
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleApplyImageUrl = (rawUrl: string) => {
    setUrlInput(rawUrl);
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (/^https?:\/\/.+/i.test(trimmed)) {
      setErrorMsg(null);
      setImageUrl(trimmed);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    const trimmedBrand = brand.trim();
    const trimmedDesc = description.trim();
    const origNum = Number(originalPrice);
    const rentNum = Number(rentPricePerDay);
    const buyNum = forSale ? Number(buyPrice) : 0;
    const stockNum = Math.floor(Number(stock));

    if (trimmedTitle.length < VALIDATION_LIMITS.TITLE_MIN) {
      setErrorMsg(`Device title must be at least ${VALIDATION_LIMITS.TITLE_MIN} characters.`);
      return;
    }
    if (trimmedBrand.length < VALIDATION_LIMITS.BRAND_MIN) {
      setErrorMsg('Brand name is required.');
      return;
    }
    if (trimmedDesc.length < VALIDATION_LIMITS.DESCRIPTION_MIN) {
      setErrorMsg(`Description must be at least ${VALIDATION_LIMITS.DESCRIPTION_MIN} characters.`);
      return;
    }
    if (imageMode === 'url' && !/^https?:\/\/.+/i.test(imageUrl.trim())) {
      setErrorMsg('Please enter a valid http:// or https:// image URL.');
      return;
    }
    if (!imageUrl.trim()) {
      setErrorMsg('Please upload, paste an internet URL, or choose a product photo.');
      return;
    }
    if (!Number.isFinite(origNum) || origNum <= 0 || origNum > VALIDATION_LIMITS.ORIGINAL_PRICE_MAX) {
      setErrorMsg('Enter a valid original price between ₹1 and ₹1,00,00,000.');
      return;
    }
    if (!Number.isFinite(rentNum) || rentNum <= 0 || rentNum > VALIDATION_LIMITS.RENT_PRICE_MAX) {
      setErrorMsg('Enter a valid daily rent price between ₹1 and ₹10,00,000.');
      return;
    }
    if (forSale && (!Number.isFinite(buyNum) || buyNum <= 0 || buyNum > VALIDATION_LIMITS.ORIGINAL_PRICE_MAX)) {
      setErrorMsg('Enter a valid purchase price between ₹1 and ₹1,00,00,000.');
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 1 || stockNum > VALIDATION_LIMITS.STOCK_MAX) {
      setErrorMsg('Stock quantity must be between 1 and 100.');
      return;
    }

    const specs = specsInput
      .split(',')
      .map((s) => s.trim().slice(0, VALIDATION_LIMITS.SPEC_MAX_LENGTH))
      .filter(Boolean)
      .slice(0, VALIDATION_LIMITS.SPECS_MAX_ITEMS);

    setSubmitting(true);
    try {
      await onSubmitDevice({
        title: trimmedTitle,
        brand: trimmedBrand,
        category,
        condition,
        description: trimmedDesc,
        specs,
        imageUrl: imageUrl.trim(),
        originalPrice: origNum,
        buyPrice: buyNum,
        rentPricePerDay: rentNum,
        forSale,
        forRent: true,
        availabilityStatus: 'available',
        stock: stockNum,
        blockedDates: [],
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to publish device.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-device-title"
    >
      <div className="bg-white border border-zinc-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 id="upload-device-title" className="font-display text-lg font-bold text-zinc-900">
              Upload Electronic Device
            </h2>
            <p className="text-xs text-zinc-500">
              List your hardware for others to rent and manage availability anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Image Upload & Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-5 aspect-[4/3] rounded-xl overflow-hidden border border-zinc-200 bg-[#EFEFEA]">
              <DeviceImage src={imageUrl} alt={title || 'Device Preview'} />
            </div>
            <div className="sm:col-span-7 space-y-3">
              <span className="text-xs font-medium text-zinc-700 block">
                Device Photo Source
              </span>

              <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFEFEA] rounded-lg">
                <button
                  type="button"
                  onClick={() => setImageMode('upload')}
                  className={`py-1.5 px-2 text-[11px] font-semibold rounded-md cursor-pointer ${
                    imageMode === 'upload'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode('url')}
                  className={`py-1.5 px-2 text-[11px] font-semibold rounded-md cursor-pointer ${
                    imageMode === 'url'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Image URL
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode('preset')}
                  className={`py-1.5 px-2 text-[11px] font-semibold rounded-md cursor-pointer ${
                    imageMode === 'preset'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Presets
                </button>
              </div>

              {imageMode === 'upload' && (
                <div className="space-y-1.5">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#F7F7F5] border border-zinc-200 rounded-lg text-xs font-medium text-zinc-800 hover:bg-zinc-200/70 cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>{uploadingImage ? 'Compressing photo...' : 'Choose Photo from Device'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  <p className="text-[11px] text-zinc-500">
                    Automatically resized for fast cloud sync.
                  </p>
                </div>
              )}

              {imageMode === 'url' && (
                <div className="space-y-1.5">
                  <input
                    type="url"
                    placeholder="https://example.com/device-photo.jpg"
                    value={urlInput}
                    onChange={(e) => handleApplyImageUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                  <p className="text-[11px] text-zinc-500">
                    Paste any direct HTTPS image link from the internet.
                  </p>
                </div>
              )}

              {imageMode === 'preset' && (
                <div className="flex flex-wrap gap-1.5">
                  {STUDIO_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                        imageUrl === preset.url
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Device Title
              </label>
              <input
                type="text"
                placeholder="e.g. Fujifilm X-T5 + 35mm f/1.4"
                value={title}
                maxLength={VALIDATION_LIMITS.TITLE_MAX}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Brand / Manufacturer
              </label>
              <input
                type="text"
                placeholder="e.g. Fujifilm"
                value={brand}
                maxLength={VALIDATION_LIMITS.BRAND_MAX}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DeviceCategory)}
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                {DEVICE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as DeviceCondition)}
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                {DEVICE_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Units Available
              </label>
              <input
                type="number"
                min={1}
                max={VALIDATION_LIMITS.STOCK_MAX}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Original Price (INR ₹)
              </label>
              <input
                type="number"
                min={1}
                max={VALIDATION_LIMITS.ORIGINAL_PRICE_MAX}
                step="1"
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Rent Price per Day (INR ₹)
              </label>
              <input
                type="number"
                min={1}
                max={VALIDATION_LIMITS.RENT_PRICE_MAX}
                step="1"
                value={rentPricePerDay}
                onChange={(e) => setRentPricePerDay(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
                required
              />
            </div>
          </div>

          <div className="bg-[#F7F7F5] border border-zinc-200 rounded-xl p-4 space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={forSale}
                onChange={(e) => setForSale(e.target.checked)}
                className="w-4 h-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
              />
              <span className="text-xs font-medium text-zinc-900">
                Also allow buyers to purchase this device outright
              </span>
            </label>
            {forSale && (
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Direct Purchase Price (INR ₹)
                </label>
                <input
                  type="number"
                  min={1}
                  max={VALIDATION_LIMITS.ORIGINAL_PRICE_MAX}
                  step="1"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
                  required
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Description &amp; Included Accessories
            </label>
            <textarea
              rows={3}
              placeholder="Describe hardware condition, included cables/cases, and usage notes..."
              value={description}
              maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Key Specs (comma-separated, up to 8)
            </label>
            <input
              type="text"
              placeholder="e.g. 40MP APS-C Sensor, Dual SD Slots, 2 Batteries Included"
              value={specsInput}
              onChange={(e) => setSpecsInput(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{submitting ? 'Publishing...' : 'Publish Listing'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
