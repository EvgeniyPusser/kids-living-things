// Looks for a person's face in a picture before upload, inside the browser: MediaPipe Face Detector and its model
// lie on our own site (assets/vendor/mediapipe), the picture is not sent anywhere for this.
// Loaded only when a child chooses a picture (about 15 MB the first time, then from the browser cache).
// If the detector cannot run on this device, the answer is "face": the class teacher looks, nothing slips through.
const base = new URL('../assets/vendor/mediapipe/', import.meta.url);
let detector;

async function load() {
  const { FilesetResolver, FaceDetector } = await import(new URL('vision_bundle.mjs', base).href);
  const files = await FilesetResolver.forVisionTasks(new URL('wasm', base).href);
  return FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('blaze_face_short_range.tflite', base).href, delegate: 'CPU' },
    runningMode: 'IMAGE', minDetectionConfidence: 0.5
  });
}

export async function hasFace(blob) {
  try {
    detector ??= load().catch(error => { detector = null; throw error; });
    const bitmap = await createImageBitmap(blob);
    try { return (await detector).detect(bitmap).detections.length > 0; } finally { bitmap.close?.(); }
  } catch (error) {
    console.warn('Face check could not run; the teacher will look at the picture.', error);
    return true;
  }
}
