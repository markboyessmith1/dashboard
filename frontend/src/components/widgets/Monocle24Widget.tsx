import { useState, useRef, useEffect } from 'react';
import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import type { Widget as WidgetType } from '@/lib/api';
import { Volume2, VolumeX } from 'lucide-react';

interface StreamData {
  streamUrl: string;
  title: string;
}

interface Monocle24WidgetProps {
  widget: WidgetType;
  compact?: boolean;
}

/**
 * Maps linear FFT frequency bins to logarithmic frequency bands.
 * This provides a more accurate representation of human hearing perception,
 * where octaves (doubling of frequency) are perceived as equal intervals.
 * 
 * @param sampleRate - Audio context sample rate (typically 44100 or 48000 Hz)
 * @param fftSize - FFT size used by analyser (256 in this case)
 * @param numBins - Number of frequency bins from analyser (fftSize / 2)
 * @param numDisplayBars - Number of bars to display (fewer than numBins)
 * @returns Array mapping each display bar index to an array of source bin indices
 */
function mapToLogarithmicBins(
  sampleRate: number,
  fftSize: number,
  numBins: number,
  numDisplayBars: number
): number[][] {
  const nyquistFrequency = sampleRate / 2;
  const minFrequency = 20; // Lowest audible frequency (Hz)
  const maxFrequency = Math.min(25000, nyquistFrequency); // Highest audible frequency (Hz)
  
  // Calculate frequency for each linear bin
  const binFrequencies: number[] = [];
  for (let i = 0; i < numBins; i++) {
    const frequency = (i * sampleRate) / fftSize;
    binFrequencies.push(frequency);
  }
  
  // Create logarithmic bands
  const logMin = Math.log2(minFrequency);
  const logMax = Math.log2(maxFrequency);
  const logRange = logMax - logMin;
  
  const mapping: number[][] = [];
  
  for (let barIndex = 0; barIndex < numDisplayBars; barIndex++) {
    // Calculate logarithmic frequency range for this bar
    const logStart = logMin + (barIndex / numDisplayBars) * logRange;
    const logEnd = logMin + ((barIndex + 1) / numDisplayBars) * logRange;
    const freqStart = Math.pow(2, logStart);
    const freqEnd = Math.pow(2, logEnd);
    
    // Find all bins that fall within this frequency range
    const binsInRange: number[] = [];
    for (let binIndex = 0; binIndex < numBins; binIndex++) {
      const binFreq = binFrequencies[binIndex];
      if (binFreq >= freqStart && binFreq < freqEnd) {
        binsInRange.push(binIndex);
      }
    }
    
    // If no bins found, use the closest bin (edge case for very low/high frequencies)
    if (binsInRange.length === 0) {
      let closestBin = 0;
      let minDistance = Infinity;
      for (let binIndex = 0; binIndex < numBins; binIndex++) {
        const binFreq = binFrequencies[binIndex];
        const centerFreq = (freqStart + freqEnd) / 2;
        const distance = Math.abs(binFreq - centerFreq);
        if (distance < minDistance) {
          minDistance = distance;
          closestBin = binIndex;
        }
      }
      binsInRange.push(closestBin);
    }
    
    mapping.push(binsInRange);
  }
  
  return mapping;
}

export function Monocle24Widget({ widget, compact = false }: Monocle24WidgetProps) {
  const { data, loading, error } = useWidgetData<StreamData>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 3600, // Default 1 hour (streams don't need frequent refresh)
    enabled: true,
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [analyserReady, setAnalyserReady] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const logarithmicMappingRef = useRef<number[][] | null>(null);

  // Initialize Web Audio API when audio element is ready
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !data?.streamUrl) return;

    // Create AudioContext (must be created after user interaction due to browser autoplay policy)
    const initAudioContext = () => {
      if (audioContextRef.current) return; // Already initialized

      try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;

        // Connect audio element to analyser
        const source = audioContext.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(audioContext.destination);

        audioContextRef.current = audioContext;
        analyserRef.current = analyser;
        sourceRef.current = source;
        
        // Calculate logarithmic frequency mapping
        const numBins = analyser.frequencyBinCount;
        const numDisplayBars = compact ? 32 : 32; // Doubled from previous count
        const mapping = mapToLogarithmicBins(
          audioContext.sampleRate,
          analyser.fftSize,
          numBins,
          numDisplayBars
        );
        logarithmicMappingRef.current = mapping;
        
        setAnalyserReady(true);
      } catch (err) {
        console.error('Failed to initialize Web Audio API:', err);
        setAnalyserReady(false);
      }
    };

    // Initialize audio context when audio metadata is loaded
    const handleLoadedMetadata = () => {
      initAudioContext();
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, [data?.streamUrl]);

  // Draw waveform on canvas - adapted from Stack Overflow snippet
  // Source: https://stackoverflow.com/a (user9255534, CC BY-SA 3.0)
  useEffect(() => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas) return;
    
    if (!analyser) {
      // Clear canvas when paused - transparent background for compact mode
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Don't fill background - keep transparent
      }
      return;
    }

    const buffLen = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(buffLen);

    // Use fixed dimensions for compact mode, responsive for regular mode
    const canvasWidth = compact ? 100 : (canvas.getBoundingClientRect().width || 500);
    const canvasHeight = compact ? 32 : (canvas.getBoundingClientRect().height || 180);

    if (canvasWidth === 0 || canvasHeight === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set up canvas context style - transparent background, neutral-400 bars for compact mode
    const strokeColor = compact ? '#a3a3a3' : 'white'; // neutral-400 for compact, white for regular
    ctx.fillStyle = compact ? 'transparent' : 'black';
    ctx.strokeStyle = strokeColor;
    ctx.lineCap = 'round';

    // Get logarithmic frequency mapping
    const logarithmicMapping = logarithmicMappingRef.current;
    if (!logarithmicMapping || logarithmicMapping.length === 0) {
      // Fallback to linear if mapping not ready
      return;
    }
    
    const numDisplayBars = logarithmicMapping.length;
    
    // Calculate bar width and spacing to maintain resolution with gaps
    let barWidth: number;
    let barSpacing: number;
    let sidePadding: number;
    if (compact) {
      // For compact mode: use fixed bar width with gaps
      sidePadding = 4; // 4px padding on each side
      const availableWidth = canvasWidth - (sidePadding * 2);
      const baseGapSize = 3; // Base 2px gap between bars
      // First calculate original bar width
      const totalBaseGapWidth = baseGapSize * (numDisplayBars - 1);
      const originalBarWidth = Math.max(1, (availableWidth - totalBaseGapWidth) / numDisplayBars);
      // Reduce bar width by 20%
      barWidth = originalBarWidth * 0.2;
      // Increase gap size by 20%
      const gapSize = baseGapSize * 2;
      barSpacing = barWidth + gapSize;
    } else {
      // For regular mode: use fixed bar width with gaps
      sidePadding = 4;
      const availableWidth = canvasWidth - (sidePadding * 2);
      const baseGapSize = 1.5; // Base 3px gap between bars
      // First calculate original bar width
      const totalBaseGapWidth = baseGapSize * (numDisplayBars - 1);
      const originalBarWidth = Math.max(2, (availableWidth - totalBaseGapWidth) / numDisplayBars);
      // Reduce bar width by 20%
      barWidth = originalBarWidth * 0.8;
      // Increase gap size by 20%
      const gapSize = baseGapSize * 1.2;
      barSpacing = barWidth + gapSize;
    }
    ctx.lineWidth = barWidth;

    const draw = () => {
      // Check current state from refs instead of closure - use analyserRef to get latest
      const currentAnalyser = analyserRef.current;
      if (!isPlaying || !currentAnalyser) {
        animationFrameRef.current = null;
        return;
      }

      animationFrameRef.current = requestAnimationFrame(draw);

      // Reset transform and clear canvas
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // For compact mode, use fixed dimensions directly (no scaling needed)
      // For regular mode, apply scaling for high DPI
      if (!compact) {
        const dpr = window.devicePixelRatio || 1;
        ctx.scale(dpr, dpr);
      }

      // Re-set styles after transform reset
      const strokeColor = compact ? '#a3a3a3' : 'white'; // neutral-400 for compact, white for regular
      ctx.fillStyle = compact ? 'transparent' : 'black';
      ctx.strokeStyle = strokeColor;
      ctx.lineCap = 'round';
      ctx.lineWidth = barWidth;

      // Fill background only if not compact (transparent for compact)
      if (!compact) {
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }

      // Get frequency data - use analyserRef to get latest analyser
      const analyserToUse = analyserRef.current || analyser;
      analyserToUse.getByteFrequencyData(dataArray);

      // Get logarithmic mapping (should be available, but check for safety)
      const mapping = logarithmicMappingRef.current;
      if (!mapping || mapping.length === 0) return;

      // Calculate taper multiplier function
      // Tapers to 0 on left 15% and right 15% using smooth cosine curve
      const getTaperMultiplier = (barIndex: number, totalBars: number): number => {
        const position = barIndex / (totalBars - 1); // 0 to 1
        const taperWidth = 0.15; // 15% on each side
        
        if (position < taperWidth) {
          // Left taper: smooth transition from 0 to 1
          // Use cosine curve: 0.5 * (1 - cos(π * t)) where t goes from 0 to 1
          const t = position / taperWidth;
          return 0.5 * (1 - Math.cos(Math.PI * t));
        } else if (position > 1 - taperWidth) {
          // Right taper: smooth transition from 1 to 0
          const t = (1 - position) / taperWidth;
          return 0.5 * (1 - Math.cos(Math.PI * t));
        } else {
          // Middle section: full amplitude
          return 1.0;
        }
      };

      // Draw bars using logarithmic frequency mapping
      for (let barIndex = 0; barIndex < mapping.length; barIndex++) {
        // Get the source bins for this display bar
        const sourceBins = mapping[barIndex];
        if (sourceBins.length === 0) continue;
        
        // Calculate the value for this bar (use max value from grouped bins)
        let maxValue = 0;
        for (const binIndex of sourceBins) {
          if (binIndex < dataArray.length) {
            maxValue = Math.max(maxValue, dataArray[binIndex]);
          }
        }
        
        // Apply taper multiplier to reduce amplitude at edges
        const taperMultiplier = getTaperMultiplier(barIndex, mapping.length);
        maxValue = maxValue * taperMultiplier;
        
        // Calculate bar position with proper spacing
        const x = sidePadding + barIndex * barSpacing + barWidth / 2;
        
        // Calculate bar height - center bars vertically for compact mode
        let topY: number;
        let bottomY: number;
        
        if (compact) {
          // For compact mode: bars grow from center line
          const centerY = canvasHeight / 2; // Center line at 16px for 32px height
          const maxBarHeight = canvasHeight - 6; // Leave 2px padding top and bottom (28px max)
          const scaledHeight = (maxValue / 255) * maxBarHeight; // Normalize to 0-1, then scale
          
          // Draw symmetric bars from center
          topY = centerY - scaledHeight / 2;
          bottomY = centerY + scaledHeight / 2;
        } else {
          // For regular mode: bars grow from bottom
          bottomY = canvasHeight - barWidth / 2;
          topY = canvasHeight - (maxValue / 255) * (canvasHeight - barWidth) - barWidth / 2;
        }

        ctx.beginPath();
        ctx.moveTo(x, topY);
        ctx.lineTo(x, bottomY);
        ctx.stroke();
      }
    };

    // Check if we should start drawing - use analyserRef.current to get latest analyser
    const currentAnalyser = analyserRef.current || analyser;
    if (isPlaying && currentAnalyser) {
      draw();
    } else {
      // Clear canvas when paused - transparent for compact mode
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Don't fill background - keep transparent
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [isPlaying, data, analyserReady, compact]);

  // Handle canvas resize - improved version (skip for compact mode with fixed dimensions)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Skip resize logic for compact mode (fixed dimensions)
    if (compact) {
      // Ensure canvas has correct dimensions for compact mode
      canvas.width = 100;
      canvas.height = 32;
      return;
    }

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return; // Skip if not visible
      
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;

      // Set canvas display size
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';
    };

    // Use ResizeObserver for better resize detection
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
    
    // Initial resize
    setTimeout(resizeCanvas, 0);

    return () => {
      resizeObserver.disconnect();
    };
  }, [data, compact]);

  // Audio event handlers and auto-play
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !data?.streamUrl) return;

    // Set audio to muted initially
    audio.muted = true;
    setIsMuted(true);

    // Resume audio context when user interacts (browser autoplay policy)
    const handlePlay = async () => {
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        try {
          await audioContextRef.current.resume();
        } catch (err) {
          console.error('Failed to resume audio context:', err);
        }
      }
      setIsPlaying(true);
    };

    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => setIsPlaying(false);
    const handleError = (e: Event) => {
      console.error('Audio playback error:', e);
      setIsPlaying(false);
    };

    // Auto-play audio when stream URL is available
    const autoPlay = async () => {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        // Auto-play failed (likely due to browser policy), user will need to interact
        console.log('Auto-play prevented, waiting for user interaction');
      }
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    // Attempt auto-play
    autoPlay();

    // Cleanup
    return () => {
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, [data?.streamUrl]);

  // Cleanup audio context on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (sourceRef.current) {
        sourceRef.current.disconnect();
      }
      if (analyserRef.current) {
        analyserRef.current.disconnect();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(console.error);
      }
    };
  }, []);

  const handleMuteToggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    // Initialize audio context on first interaction (user interaction)
    if (!audioContextRef.current) {
      try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;

        const source = audioContext.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(audioContext.destination);

        audioContextRef.current = audioContext;
        analyserRef.current = analyser;
        sourceRef.current = source;
        
        // Calculate logarithmic frequency mapping
        const numBins = analyser.frequencyBinCount;
        const numDisplayBars = compact ? 12 : 26; // Doubled from previous count
        const mapping = mapToLogarithmicBins(
          audioContext.sampleRate,
          analyser.fftSize,
          numBins,
          numDisplayBars
        );
        logarithmicMappingRef.current = mapping;
        
        setAnalyserReady(true);
      } catch (err) {
        console.error('Failed to initialize Web Audio API:', err);
      }
    }

    // Start playing if not already playing
    if (!isPlaying) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.error('Failed to play audio:', err);
        return;
      }
    }

    // Toggle mute
    const newMutedState = !audio.muted;
    audio.muted = newMutedState;
    setIsMuted(newMutedState);
  };

  const widgetTitle = widget.title || 'Monocle 24';

  // Compact header version
  if (compact) {
    if (loading) {
      return (
        <div className="flex items-center gap-2 h-[50px] text-sm text-gray-500 dark:text-gray-400">
          <span>Loading...</span>
        </div>
      );
    }
    
    if (error) {
      return null; // Don't show error in header, just hide widget
    }
    
    if (!data) {
      return null;
    }
    
    return (
      <>
        {/* Hidden audio element */}
        <audio
          ref={audioRef}
          src={data.streamUrl}
          preload="none"
          crossOrigin="anonymous"
          muted={true}
        />
        <div className="flex items-center gap-2 h-[50px] text-sm">
          <span className="text-sm font-medium whitespace-nowrap">
            Monocle 24
          </span>
          <button
            onClick={handleMuteToggle}
            disabled={!data.streamUrl}
            className={`
              flex items-center justify-center w-6 h-6 rounded-full
              transition-all duration-200 flex-shrink-0
              bg-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800
              border border-neutral-300 dark:border-neutral-600
              text-neutral-700 dark:text-neutral-300
              disabled:opacity-50 disabled:cursor-not-allowed
              focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-neutral-500
            `}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <div 
            className={`
              flex-shrink-0
              transition-all duration-300 ease-in-out
              ${isPlaying ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none w-0 overflow-hidden'}
            `}
          >
            <canvas
              ref={canvasRef}
              width={100}
              height={32}
              className="w-[100px] h-[32px]"
            />
          </div>
        </div>
      </>
    );
  }

  // Regular widget version
  return (
    <Widget title={widgetTitle} loading={loading} error={error}>
      {data && (
        <div className="flex flex-col h-full">
          {/* Hidden audio element */}
          <audio
            ref={audioRef}
            src={data.streamUrl}
            preload="none"
            crossOrigin="anonymous"
            muted={true}
          />

          {/* Station Info */}
          <div className="mb-4 text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isPlaying ? 'Now Playing' : 'Paused'}
            </p>
          </div>

          {/* Waveform Canvas */}
          <div 
            className={`
              flex-1 min-h-0 mb-4 w-full
              transition-all duration-300 ease-in-out
              ${isPlaying ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none h-0 overflow-hidden'}
            `}
            style={{ minHeight: isPlaying ? '120px' : '0' }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full rounded-lg bg-black"
            />
          </div>

          {/* Mute/Unmute Controls */}
          <div className="flex justify-center">
            <button
              onClick={handleMuteToggle}
              disabled={!data.streamUrl}
              className={`
                flex items-center justify-center w-16 h-16 rounded-full
                transition-all duration-200
                bg-neutral-600 dark:bg-neutral-500 hover:bg-neutral-700 dark:hover:bg-neutral-600
                disabled:opacity-50 disabled:cursor-not-allowed
                focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-neutral-500
              `}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? (
                <VolumeX className="w-6 h-6 text-white" />
              ) : (
                <Volume2 className="w-6 h-6 text-white" />
              )}
            </button>
          </div>
        </div>
      )}
    </Widget>
  );
}
