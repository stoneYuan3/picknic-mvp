import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

// The bits of the Web Speech API we use. Chrome and Safari still ship it as webkitSpeechRecognition, and TypeScript's
// DOM types don't include it, so it's typed here.
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// Voice input for search boxes, web only (free browser API, no library; native is post-MVP). `supported` is false
// where the browser has no speech recognition, so the mic can be hidden. One phrase per start(): interim results
// stream into onText, and listening stops on its own after a pause. Errors (mic blocked, no internet) just stop it.
export function useVoiceInput() {
  const [supported] = useState(() => recognitionConstructor() !== null);
  const [listening, setListening] = useState(false);
  const active = useRef<Recognition | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  function start(onText: (text: string) => void) {
    const Ctor = recognitionConstructor();
    if (!Ctor || active.current) return;
    const recognition = new Ctor();
    recognition.lang = 'en-CA';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const text = Array.from(event.results, (result) => result[0]?.transcript ?? '').join('');
      onText(text.trim());
    };
    recognition.onend = () => {
      active.current = null;
      setListening(false);
    };
    recognition.onerror = () => recognition.abort();
    active.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      active.current = null;
      setListening(false);
    }
  }

  function stop() {
    active.current?.stop();
  }

  return { supported, listening, start, stop };
}
