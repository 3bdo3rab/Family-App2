// Sound player utility supporting both real Base64 audio recordings and Web Audio API melodic presets

export function playMemoryAudio(audioData?: string, onEnded?: () => void): void {
  if (!audioData) {
    if (onEnded) onEnded();
    return;
  }

  // If real recorded base64 / data URL audio
  if (audioData.startsWith('data:audio') || audioData.startsWith('blob:')) {
    const audio = new Audio(audioData);
    audio.onended = () => {
      if (onEnded) onEnded();
    };
    audio.onerror = () => {
      playSyntheticMelody('synth-baby-laugh', onEnded);
    };
    audio.play().catch(() => {
      playSyntheticMelody('synth-baby-laugh', onEnded);
    });
    return;
  }

  // Otherwise play rich synthesized melody for seed/demo memories
  playSyntheticMelody(audioData, onEnded);
}

function playSyntheticMelody(preset: string, onEnded?: () => void): void {
  try {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioContextClass();

    let notes: Array<{ freq: number; delay: number; dur: number }> = [];

    if (preset === 'synth-birthday-song') {
      // Happy Birthday melody notes
      notes = [
        { freq: 523.25, delay: 0.0, dur: 0.22 },
        { freq: 523.25, delay: 0.25, dur: 0.22 },
        { freq: 587.33, delay: 0.5, dur: 0.4 },
        { freq: 523.25, delay: 0.95, dur: 0.4 },
        { freq: 698.46, delay: 1.4, dur: 0.4 },
        { freq: 659.25, delay: 1.85, dur: 0.65 }
      ];
    } else if (preset === 'synth-baby-word') {
      // Cute two-syllable "Ma-Ma" chime
      notes = [
        { freq: 659.25, delay: 0.0, dur: 0.28 },
        { freq: 783.99, delay: 0.32, dur: 0.35 },
        { freq: 659.25, delay: 0.75, dur: 0.28 },
        { freq: 880.0, delay: 1.08, dur: 0.45 }
      ];
    } else {
      // Playful ascending giggle chime
      notes = [
        { freq: 587.33, delay: 0.0, dur: 0.16 },
        { freq: 659.25, delay: 0.18, dur: 0.16 },
        { freq: 783.99, delay: 0.36, dur: 0.18 },
        { freq: 880.0, delay: 0.56, dur: 0.2 },
        { freq: 1046.5, delay: 0.78, dur: 0.35 }
      ];
    }

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, ctx.currentTime + n.delay);
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + n.delay);
      gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + n.delay + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + n.delay + n.dur);
      osc.start(ctx.currentTime + n.delay);
      osc.stop(ctx.currentTime + n.delay + n.dur + 0.05);
    });

    const totalMs = (notes[notes.length - 1].delay + notes[notes.length - 1].dur) * 1000 + 100;
    setTimeout(() => {
      if (onEnded) onEnded();
    }, totalMs);
  } catch {
    if (onEnded) onEnded();
  }
}
