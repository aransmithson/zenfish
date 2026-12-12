export function createPondAudio(button) {
  let context;
  let master;
  let rainGain;
  let droplet;
  let enabled = true;
  let raining = false;

  async function load(name) {
    const response = await fetch(new URL(`../${name}.mp3`, import.meta.url));
    if (!response.ok) throw new Error(`Could not load ${name} audio`);
    return context.decodeAudioData(await response.arrayBuffer());
  }

  function loop(name, volume) {
    const gain = context.createGain();
    gain.gain.value = volume;
    gain.connect(master);
    load(name).then(buffer => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start();
    }).catch(console.warn);
    return gain;
  }

  function sync() {
    if (!context) return;
    const audible = enabled && !document.hidden && document.hasFocus();
    master.gain.setTargetAtTime(audible ? 1 : 0, context.currentTime, .06);
    if (audible) context.resume().catch(console.warn);
    else if (document.hidden || !document.hasFocus()) context.suspend().catch(console.warn);
  }

  function activate() {
    if (!enabled) return;
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.connect(context.destination);
      loop('ambient', .5);
      rainGain = loop('rain', raining ? .38 : 0);
      load('drop').then(buffer => { droplet = buffer; }).catch(console.warn);
    }
    sync();
  }

  button.addEventListener('click', () => {
    enabled = !enabled;
    button.setAttribute('aria-pressed', String(enabled));
    if (enabled) activate();
    else sync();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('focus', sync);
  window.addEventListener('blur', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('pagehide', () => context?.suspend().catch(console.warn));

  return {
    activate,
    rain(active) {
      if (active === raining) return;
      raining = active;
      if (rainGain) rainGain.gain.setTargetAtTime(active ? .38 : 0, context.currentTime, .55);
    },
    drop(position, volume = .42) {
      if (!droplet || !enabled || context.state !== 'running') return;
      const source = context.createBufferSource();
      const pan = context.createStereoPanner();
      const gain = context.createGain();
      source.buffer = droplet;
      pan.pan.value = Math.max(-1, Math.min(1, position * 2 - 1));
      gain.gain.value = volume;
      source.connect(gain).connect(pan).connect(master);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        pan.disconnect();
      };
      source.start();
    }
  };
}
