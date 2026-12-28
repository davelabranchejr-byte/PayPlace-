// Non-Apple native platforms keep the existing Google ML Kit adapter.
export async function recognizeBillImage(uri) {
  let recognizeText;
  try { ({recognizeText} = require('@infinitered/react-native-mlkit-text-recognition')); }
  catch { throw Error('Bill reading requires the latest native PayPlace build.'); }
  return recognizeText(uri);
}
