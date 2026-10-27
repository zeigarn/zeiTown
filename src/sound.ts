// Two short sounds: the dice and a soft click. Off when the player turns sound off.
type Sound = "dice" | "click";

const files: Record<Sound, string> = {
  dice: "audio/dice-roll.mp3",
  click: "audio/ui-click.wav",
};

const cache: Partial<Record<Sound, HTMLAudioElement>> = {};

export function play(sound: Sound, enabled: boolean) {
  if (!enabled || typeof Audio === "undefined") return;
  const audio = (cache[sound] ??= Object.assign(new Audio(import.meta.env.BASE_URL + files[sound]), { volume: 0.5 }));
  audio.currentTime = 0;
  audio.play().catch(() => {});
}
