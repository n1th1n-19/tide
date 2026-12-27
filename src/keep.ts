/** Hand a link to the phone's share sheet, or copy it. Returns what to tell the visitor. */
export async function sendLink(hash: string, title: string, copied: string): Promise<string> {
  const url = `${location.origin}${location.pathname}#${hash}`;
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try {
      await navigator.share({ title, url });
      return 'Sent.';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'Not sent.';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return copied;
  } catch {
    prompt('Copy this link:', url);
    return 'Paste the link wherever you like.';
  }
}

export function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** The first of these that the browser can make. Every phone plays the MP4 ones. */
const FORMATS = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];

/** Films the beach as it is played, with its sound. */
export class Film {
  readonly done: Promise<{ blob: Blob; name: string }>;
  private readonly recorder: MediaRecorder;

  static get works() {
    return typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype && FORMATS.some((type) => MediaRecorder.isTypeSupported(type));
  }

  constructor(canvas: HTMLCanvasElement, sound: MediaStream, seconds: number) {
    const mimeType = FORMATS.find((type) => MediaRecorder.isTypeSupported(type));
    const picture = canvas.captureStream(30);
    this.recorder = new MediaRecorder(new MediaStream([...picture.getVideoTracks(), ...sound.getAudioTracks()]), { mimeType, videoBitsPerSecond: 9_000_000 });
    const parts: Blob[] = [];
    this.done = new Promise((resolve, reject) => {
      this.recorder.ondataavailable = ({ data }) => data.size && parts.push(data);
      this.recorder.onerror = () => reject(new Error('The film could not be made'));
      this.recorder.onstop = () => {
        for (const track of picture.getTracks()) track.stop();
        const type = this.recorder.mimeType || mimeType!;
        resolve({ blob: new Blob(parts, { type }), name: type.includes('mp4') ? 'tide.mp4' : 'tide.webm' });
      };
    });
    this.recorder.start(1000);
    setTimeout(() => this.stop(), seconds * 1000);
  }

  stop() {
    if (this.recorder.state !== 'inactive') this.recorder.stop();
  }
}
