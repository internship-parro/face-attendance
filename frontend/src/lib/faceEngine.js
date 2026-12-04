import * as faceapi from '@vladmandic/face-api'

const MODEL_URL = '/models'
let modelsLoadedPromise = null

export async function ensureFaceModelsLoaded() {
  if (modelsLoadedPromise) {
    return modelsLoadedPromise
  }

  modelsLoadedPromise = (async () => {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ])
  })().catch((err) => {
    modelsLoadedPromise = null
    throw err
  })

  return modelsLoadedPromise
}

function averagePoint(pts) {
  const sum = pts.reduce(
    (acc, pt) => ({ x: acc.x + pt.x, y: acc.y + pt.y }),
    { x: 0, y: 0 },
  )
  return { x: sum.x / pts.length, y: sum.y / pts.length }
}

export function extractFivePoints(landmarks) {
  const leftEye = averagePoint(landmarks.getLeftEye())
  const rightEye = averagePoint(landmarks.getRightEye())
  const nosePts = landmarks.getNose()
  const noseTip = nosePts[nosePts.length - 1] || nosePts[Math.floor(nosePts.length / 2)]
  const mouth = landmarks.getMouth()
  const leftMouth = mouth[0]
  const rightMouth = mouth[6] || mouth[mouth.length - 1]

  return {
    leftEye,
    rightEye,
    noseTip,
    leftMouth,
    rightMouth,
    points: [leftEye, rightEye, noseTip, leftMouth, rightMouth],
  }
}

export function evaluateFaceQuality(detection, videoWidth, videoHeight) {
  if (!detection) {
    return { ready: false, reason: 'No face detected. Look directly at the camera.' }
  }

  const box = detection.detection.box
  const minWidth = videoWidth * 0.16
  const minHeight = videoHeight * 0.16

  if (box.width < minWidth || box.height < minHeight) {
    return { ready: false, reason: 'Move slightly closer so your face fills more of the frame.' }
  }

  const five = extractFivePoints(detection.landmarks)
  const dx = five.rightEye.x - five.leftEye.x
  const dy = five.rightEye.y - five.leftEye.y
  const eyeDistance = Math.hypot(dx, dy)

  if (eyeDistance < 28) {
    return { ready: false, reason: 'Face is too small or angled away for reliable features.' }
  }

  const tiltAngleDeg = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI)
  if (tiltAngleDeg > 22) {
    return { ready: false, reason: 'Level your head straight instead of tilting sharply.' }
  }

  return {
    ready: true,
    reason: 'Face aligned — ready to capture sample.',
    fivePoints: five.points,
    box,
  }
}

export async function analyzeVideoFrame(videoEl) {
  if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
    return {
      faceCount: 0,
      detection: null,
      quality: { ready: false, reason: 'Waiting for camera frames...' },
      descriptor: null,
    }
  }

  await ensureFaceModelsLoaded()

  const options = new faceapi.TinyFaceDetectorOptions({
    inputSize: 320,
    scoreThreshold: 0.5,
  })

  const results = await faceapi
    .detectAllFaces(videoEl, options)
    .withFaceLandmarks()
    .withFaceDescriptors()

  if (results.length === 0) {
    return {
      faceCount: 0,
      detection: null,
      quality: { ready: false, reason: 'No face detected. Center your face in view.' },
      descriptor: null,
    }
  }

  if (results.length > 1) {
    return {
      faceCount: results.length,
      detection: null,
      quality: {
        ready: false,
        reason: 'Multiple faces detected. Only one person should be in front of the camera.',
      },
      descriptor: null,
    }
  }

  const primary = results[0]
  const quality = evaluateFaceQuality(primary, videoEl.videoWidth, videoEl.videoHeight)
  const descriptor = Array.from(primary.descriptor).map((n) => Number(n.toFixed(6)))

  return {
    faceCount: 1,
    detection: primary,
    quality,
    descriptor,
  }
}