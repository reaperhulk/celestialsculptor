// Records the scene, with its sound when that is on, as a short clip to keep or share.
export const CLIP_SECONDS = 12;
const FORMATS = [
  ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'],
  ['video/webm;codecs=vp9,opus', 'webm'],
  ['video/webm', 'webm'],
  ['video/mp4', 'mp4'],
];
export const clipFormat = (Recorder = globalThis.MediaRecorder) =>
  FORMATS.find(([type]) => Recorder?.isTypeSupported?.(type)) || null;

export function installRecorder({ $, toast, app, sound }) {
  const button = $('cinema-clip'),
    canvas = $('universe'),
    format = canvas.captureStream ? clipFormat() : null;
  button.hidden = !format;
  let active = null;
  const rest = () => {
    button.textContent = 'Record clip';
    button.setAttribute('aria-pressed', 'false');
  };
  function start() {
    const { state, renderer } = app,
      stream = canvas.captureStream(30),
      audio = sound.tap(),
      chunks = [];
    if (audio) for (const track of audio.stream.getAudioTracks()) stream.addTrack(track);
    const recorder = new MediaRecorder(stream, {
      mimeType: format[0],
      videoBitsPerSecond: 12_000_000,
    });
    const name = `celestial-${state.config.seed}-year-${state.status.years.toFixed(1)}.${format[1]}`;
    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    recorder.onerror = () => toast('This browser could not record the clip.');
    recorder.onstop = () => {
      clearInterval(active.timer);
      active = null;
      rest();
      renderer.steady = false;
      audio?.close();
      for (const track of stream.getTracks()) track.stop();
      if (!chunks.length) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob(chunks, { type: format[0].split(';')[0] }));
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      toast('Clip saved.');
    };
    // A change of size in mid-recording would break the video.
    renderer.steady = true;
    const until = performance.now() + CLIP_SECONDS * 1000,
      count = () => {
        const left = Math.ceil((until - performance.now()) / 1000);
        if (left <= 0) stop();
        else button.textContent = `● Stop · ${left} s`;
      };
    recorder.start(1000);
    active = { recorder, timer: setInterval(count, 250) };
    button.setAttribute('aria-pressed', 'true');
    count();
    // A still sky makes a dull clip.
    if (!state.playing) $('play').click();
  }
  function stop() {
    if (active?.recorder.state === 'recording') active.recorder.stop();
  }
  button.onclick = () => {
    if (active) return stop();
    try {
      start();
    } catch (error) {
      if (app.renderer) app.renderer.steady = false;
      rest();
      toast(error.message);
    }
  };
  return { stop };
}
