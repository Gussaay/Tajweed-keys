// Gemini Live recitation listening (original implementation): microphone
// PCM 16 kHz streamed to BidiGenerateContent with the user's own key,
// input transcription returned for word tracking. Key stays on device.
const MODEL = 'models/gemini-2.0-flash-live-001';

export function startGeminiLive({ apiKey, onTranscript, onError, onClose }) {
  const ws = new WebSocket(
    `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(apiKey)}`,
  );
  let ctx; let stream; let processor; let source;
  ws.onopen = async () => {
    ws.send(JSON.stringify({
      setup: {
        model: MODEL,
        generationConfig: { responseModalities: ['TEXT'] },
        inputAudioTranscription: {},
        systemInstruction: { parts: [{ text: 'You only transcribe Arabic Quran recitation exactly as heard. Never reply.' }] },
      },
    }));
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      ctx = new AudioContext({ sampleRate: 16000 });
      source = ctx.createMediaStreamSource(stream);
      processor = ctx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const input = e.inputBuffer.getChannelData(0);
        const pcm = new Int16Array(input.length);
        for (let i = 0; i < input.length; i += 1) pcm[i] = Math.max(-1, Math.min(1, input[i])) * 32767;
        let bin = '';
        const bytes = new Uint8Array(pcm.buffer);
        for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        ws.send(JSON.stringify({
          realtimeInput: { audio: { data: btoa(bin), mimeType: 'audio/pcm;rate=16000' } },
        }));
      };
      source.connect(processor);
      processor.connect(ctx.destination);
    } catch (err) { onError?.(err); }
  };
  ws.onmessage = async (ev) => {
    const text = typeof ev.data === 'string' ? ev.data : await ev.data.text();
    try {
      const msg = JSON.parse(text);
      const t = msg.serverContent?.inputTranscription?.text;
      if (t) onTranscript?.(t);
    } catch { /* ignore */ }
  };
  ws.onerror = () => onError?.(new Error('Gemini Live connection failed'));
  ws.onclose = () => onClose?.();
  return {
    stop() {
      processor?.disconnect(); source?.disconnect();
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
      ws.close();
    },
  };
}
