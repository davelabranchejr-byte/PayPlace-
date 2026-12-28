import { requireNativeModule } from 'expo';
import { readVisionBillImage } from './bill-ocr-layout.mjs';

export function recognizeBillImage(uri) {
  return readVisionBillImage(uri, requireNativeModule);
}
