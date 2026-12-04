import { useCallback, useEffect, useRef, useState } from 'react'
import { analyzeVideoFrame, ensureFaceModelsLoaded } from '../lib/faceEngine'

function describeError(err) {
  switch (err && err.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera access was blocked. Click the camera icon in the address bar, allow access, then try again.'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device.'
    case 'NotReadableError':
    case 'TrackStartError':
      return 'The camera is being used by another app. Close that app and try again.'
    default:
      return 'The camera could not be started. Please try again.'
  }
}

export default function CameraView({
  detectFaces = false,
  detectionIntervalMs = 220,
  onAnalysisChange,
  children,
}) {
  const videoRef = useRef(null)
  const overlayRef = useRef(null)
  const streamRef = useRef(null)
  const requestRef = useRef(0)
  const busyRef = useRef(false)
  const callbackRef = useRef(onAnalysisChange)

  const [status, setStatus] = useState('starting') // starting | live | error
  const [error, setError] = useState('')
  const [modelStatus, setModelStatus] = useState(detectFaces ? 'loading' : 'idle')

  useEffect(() => {
    callbackRef.current = onAnalysisChange
  }, [onAnalysisChange])

  const clearOverlay = useCallback(() => {
    const canvas = overlayRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
  }, [])

  const drawFaceOverlay = useCallback((analysis) => {
    const canvas = overlayRef.current
    const video = videoRef.current
    if (!canvas || !video) return

    const width = video.clientWidth || video.videoWidth
    const height = video.clientHeight || video.videoHeight
    if (!width || !height || !video.videoWidth || !video.videoHeight) return

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, width, height)

    if (!analysis || !analysis.detection || !analysis.quality?.fivePoints) return

    // Mirror X coordinates to match the -scale-x-100 mirrored video preview
    const scaleX = width / video.videoWidth
    const scaleY = height / video.videoHeight
    const toMirroredCanvasPt = (pt) => ({
      x: width - pt.x * scaleX,
      y: pt.y * scaleY,
    })

    const box = analysis.detection.detection.box
    const topLeft = toMirroredCanvasPt({ x: box.x + box.width, y: box.y })
    const boxW = box.width * scaleX
    const boxH = box.height * scaleY
    const strokeColor = analysis.quality.ready ? '#34d399' : '#fbbf24'

    ctx.save()
    ctx.strokeStyle = strokeColor
    ctx.lineWidth = 2.5
    ctx.strokeRect(topLeft.x, topLeft.y, boxW, boxH)

    // Draw the 5 facial landmark points (eyes, nose tip, mouth corners)
    analysis.quality.fivePoints.forEach((rawPt) => {
      const pt = toMirroredCanvasPt(rawPt)
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2)
      ctx.fillStyle = '#38bdf8'
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#0f172a'
      ctx.stroke()
    })
    ctx.restore()
  }, [])

  const stop = useCallback(() => {
    requestRef.current += 1
    clearOverlay()
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }, [clearOverlay])

  const start = useCallback(async () => {
    stop()
    const id = requestRef.current
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(
        'This browser cannot use the camera here. Open the page on http://localhost or HTTPS, using a recent Chrome, Edge or Firefox.',
      )
      setStatus('error')
      return
    }
    setError('')
    setStatus('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      })
      if (id !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        try {
          await videoRef.current.play()
        } catch {
          /* video replaced during teardown */
        }
      }
      setStatus('live')
    } catch (err) {
      if (id !== requestRef.current) return
      setError(describeError(err))
      setStatus('error')
    }
  }, [stop])

  useEffect(() => {
    start()
    return stop
  }, [start, stop])

  useEffect(() => {
    if (!detectFaces || status !== 'live') {
      clearOverlay()
      return
    }

    let cancelled = false
    setModelStatus('loading')

    ensureFaceModelsLoaded()
      .then(() => {
        if (!cancelled) setModelStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setModelStatus('error')
      })

    const timer = window.setInterval(async () => {
      if (cancelled || busyRef.current || !videoRef.current) return
      busyRef.current = true
      try {
        const analysis = await analyzeVideoFrame(videoRef.current)
        if (cancelled) return
        drawFaceOverlay(analysis)
        if (callbackRef.current) callbackRef.current(analysis)
      } catch {
        if (!cancelled) clearOverlay()
      } finally {
        busyRef.current = false
      }
    }, detectionIntervalMs)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      clearOverlay()
    }
  }, [detectFaces, status, detectionIntervalMs, drawFaceOverlay, clearOverlay])

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-900">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`h-full w-full -scale-x-100 object-cover ${status === 'live' ? '' : 'invisible'}`}
      />

      <canvas
        ref={overlayRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full ${
          detectFaces && status === 'live' ? '' : 'hidden'
        }`}
      />

      {status === 'live' && (
        <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Camera live
          </div>
          {detectFaces && (
            <div className="rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-sky-200">
              {modelStatus === 'loading'
                ? 'Loading face models...'
                : modelStatus === 'error'
                  ? 'Model load failed'
                  : '5-point detector active'}
            </div>
          )}
        </div>
      )}

      {children}

      {status !== 'live' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-slate-200">
          {status === 'starting' && (
            <>
              <span className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-indigo-400" />
              <p>Starting camera...</p>
            </>
          )}
          {status === 'error' && (
            <>
              <p role="alert" className="max-w-sm text-sm text-red-300">
                {error}
              </p>
              <button
                type="button"
                onClick={start}
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Try again
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}