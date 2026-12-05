import { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import { speak } from '../lib/speech';

export default function CameraView({
  onDescriptorReady,
  active = true,
  statusLabel = 'Ready',
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const processingRef = useRef(false);
  const onDescriptorReadyRef = useRef(onDescriptorReady);

  useEffect(() => {
    onDescriptorReadyRef.current = onDescriptorReady;
  }, [onDescriptorReady]);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadModels() {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models'),
          faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
        ]);
        if (!cancelled) {
          setModelsLoaded(true);
        }
      } catch (err) {
        const msg = 'Failed to load face models. Check public/models folder.';
        if (!cancelled) {
          setCameraError(msg);
          speak(msg, { cooldownMs: 5000 });
        }
      }
    }

    loadModels();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    async function startCamera() {
      if (!active || !modelsLoaded) return;
      setCameraError('');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        speak('Camera ready. Scanning for face.', { cooldownMs: 6000 });
      } catch (err) {
        const msg =
          err?.name === 'NotAllowedError'
            ? 'Camera permission denied. Please allow camera access in browser settings.'
            : 'Unable to access camera. Please check your device camera.';
        setCameraError(msg);
        speak(msg, { cooldownMs: 4500 });
      }
    }

    function stopCamera() {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    }

    startCamera();
    return () => {
      stopCamera();
    };
  }, [active, modelsLoaded]);

  useEffect(() => {
    if (!active || !modelsLoaded || cameraError) return;

    intervalRef.current = setInterval(async () => {
      if (processingRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || video.readyState < 2 || video.paused || video.ended) {
        return;
      }

      processingRef.current = true;
      try {
        const detections = await faceapi
          .detectAllFaces(
            video,
            new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
          )
          .withFaceLandmarks(true)
          .withFaceDescriptors();

        if (canvas) {
          const displaySize = {
            width: video.videoWidth || 640,
            height: video.videoHeight || 480,
          };
          canvas.width = displaySize.width;
          canvas.height = displaySize.height;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const resized = faceapi.resizeResults(detections, displaySize);
          faceapi.draw.drawDetections(canvas, resized);
        }

        if (detections.length === 0) {
          speak('Scanning face, please look at the camera', { cooldownMs: 6500 });
          return;
        }

        if (detections.length > 1) {
          speak('Multiple faces detected. Please stand one person at a time.', {
            cooldownMs: 4500,
          });
          return;
        }

        const single = detections[0];
        const landmarks = single.landmarks;
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();
        const nose = landmarks.getNose();
        const mouth = landmarks.getMouth();

        if (!leftEye?.length || !rightEye?.length || !nose?.length || !mouth?.length) {
          speak('Face alignment unclear. Please face the camera straight.', {
            cooldownMs: 4000,
          });
          return;
        }

        const descriptorArray = Array.from(single.descriptor);
        if (onDescriptorReadyRef.current) {
          await onDescriptorReadyRef.current(descriptorArray);
        }
      } catch (err) {
        speak('Error while scanning face. Please try again.', { cooldownMs: 4500 });
      } finally {
        processingRef.current = false;
      }
    }, 900);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [active, modelsLoaded, cameraError]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
      {cameraError ? (
        <div className="flex min-h-72 flex-col items-center justify-center p-6 text-center text-red-400">
          <p className="font-medium">{cameraError}</p>
        </div>
      ) : (
        <div className="relative aspect-video w-full bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full -scale-x-100 object-cover"
          />
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100"
          />
          <div className="absolute bottom-3 left-3 rounded-full bg-slate-900/85 px-3 py-1 text-xs font-medium text-slate-100">
            {modelsLoaded ? statusLabel : 'Loading face models...'}
          </div>
        </div>
      )}
    </div>
  );
}