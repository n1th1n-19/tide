import { clamp, mix } from './math';

export interface Sky {
  /** From 0 to 1. */
  rain: number;
  wind: number;
  flash: number;
}
interface Kind {
  name: string;
  rain: number;
  wind: number;
  thunder?: boolean;
  says: string;
}

export const SKIES: readonly Kind[] = [
  { name: 'Clear', rain: 0, wind: 0, says: 'The sky clears.' },
  { name: 'Rain', rain: 0.6, wind: 0.1, says: 'Rain. Every drop wakes a little light in the water.' },
  { name: 'Wind', rain: 0, wind: 1, says: 'The wind gets up, and the waves reach further.' },
  { name: 'Storm', rain: 1, wind: 0.9, thunder: true, says: 'A storm comes in from the sea.' },
];

/** The weather, which changes slowly from one kind to another. */
export class Weather {
  onThunder = (_loud: number) => {};
  /** Which of SKIES it is, or will soon be. */
  kind = 0;
  private readonly sky: Sky = { rain: 0, wind: 0, flash: 0 };
  private strike = 6;
  private since = 99;
  private thunderIn = -1;
  private loud = 1;

  frame(dt: number, calm: boolean): Readonly<Sky> {
    const { sky } = this;
    const { rain, wind, thunder } = SKIES[this.kind];
    const slowly = 1 - Math.exp(-dt / 1.8);
    sky.rain = mix(sky.rain, rain, slowly);
    sky.wind = mix(sky.wind, wind, slowly);
    this.since += dt;
    if (thunder && (this.strike -= dt) < 0) {
      this.strike = mix(11, 24, Math.random());
      this.since = 0;
      this.loud = Math.random();
      // Sound is slower than light, so near lightning is heard sooner and louder.
      this.thunderIn = mix(4, 0.9, this.loud);
    }
    if (this.thunderIn >= 0 && (this.thunderIn -= dt) < 0) this.onThunder(mix(0.4, 1, this.loud));
    // One swell of light that fades, never a flicker.
    const t = this.since;
    sky.flash = calm ? 0 : clamp(t / 0.09) * Math.exp(-t * 2.6) * mix(0.4, 0.85, this.loud);
    return sky;
  }
}
