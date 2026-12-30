/* Tamil Speech Recognition (Web Speech API) + Tamil Voice Reply (SpeechSynthesis) */
(function (global) {
  const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;

  let activeRec = null;

  function isRecognitionSupported() {
    return Boolean(SpeechRec);
  }

  function stopListening() {
    if (activeRec) {
      try {
        activeRec.stop();
      } catch {
        // ignore
      }
      activeRec = null;
    }
  }

  function startListening({ lang = 'ta-IN', onInterim, onResult, onError, onEnd }) {
    if (!SpeechRec) {
      onError && onError('இந்த browser-இல் குரல் பதிவு வசதி இல்லை. Android Chrome பயன்படுத்துங்கள்.');
      return null;
    }

    stopListening();
    stopSpeaking();

    const rec = new SpeechRec();
    rec.lang = lang;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    let finalTranscript = '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res[0] ? res[0].transcript : '';
        if (res.isFinal) {
          finalTranscript += piece + ' ';
        } else {
          interim += piece;
        }
      }
      const display = (finalTranscript + interim).trim();
      if (display && onInterim) onInterim(display);
    };

    rec.onerror = (event) => {
      let msg = 'குரல் புரியவில்லை. மீண்டும் பேசுங்கள்.';
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        msg = 'மைக் (Microphone) அனுமதி தேவை. Browser settings-இல் Allow செய்யவும்.';
      } else if (event.error === 'no-speech') {
        msg = 'குரல் கேட்கவில்லை. மைக் பட்டனை அழுத்திச் சத்தமாகப் பேசுங்கள்.';
      } else if (event.error === 'network') {
        msg = 'இணைய இணைப்பு தேவை (குரல் அங்கீகாரத்திற்கு).';
      }
      if (onError) onError(msg);
    };

    rec.onend = () => {
      activeRec = null;
      const cleaned = finalTranscript.trim();
      if (cleaned && onResult) {
        onResult(cleaned);
      }
      if (onEnd) onEnd(cleaned);
    };

    activeRec = rec;
    try {
      rec.start();
    } catch (err) {
      activeRec = null;
      onError && onError('மைக் தொடங்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.');
    }
    return rec;
  }

  function stopSpeaking() {
    if ('speechSynthesis' in global) {
      try {
        global.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  function pickTamilVoice() {
    if (!('speechSynthesis' in global)) return null;
    const voices = global.speechSynthesis.getVoices() || [];
    return (
      voices.find((v) => /ta[-_]in/i.test(v.lang)) ||
      voices.find((v) => /ta/i.test(v.lang) || /tamil/i.test(v.name)) ||
      voices.find((v) => /en[-_]in/i.test(v.lang)) ||
      null
    );
  }

  function speakTamil(text) {
    if (!text || !('speechSynthesis' in global)) return;
    stopSpeaking();

    const cleanText = String(text).replace(/[₹]/g, 'ரூபாய் ').replace(/\*/g, '');
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'ta-IN';
    utter.rate = 0.92; // slightly slower for elderly clarity
    utter.pitch = 1.0;

    const voice = pickTamilVoice();
    if (voice) utter.voice = voice;

    try {
      global.speechSynthesis.speak(utter);
    } catch (err) {
      console.warn('TTS error:', err);
    }
  }

  // Preload voices on Android Chrome
  if ('speechSynthesis' in global) {
    global.speechSynthesis.getVoices();
    global.speechSynthesis.onvoiceschanged = () => {
      global.speechSynthesis.getVoices();
    };
  }

  global.LedgerVoice = {
    isRecognitionSupported,
    startListening,
    stopListening,
    speakTamil,
    stopSpeaking
  };
})(window);
