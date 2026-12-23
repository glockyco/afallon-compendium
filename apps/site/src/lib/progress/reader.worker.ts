import { maxBytes, parseSave } from './read';

self.onmessage = async ({ data }: MessageEvent<File>) => {
  if (data.size > maxBytes) { self.postMessage({ error:'Choose a save under 128 MiB.' }); return; }
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal:true }).decode(await data.arrayBuffer()); }
  catch { self.postMessage({ error: 'Could not read the file as UTF-8.' }); return; }
  try { self.postMessage({ snapshot: parseSave(text) }); }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'Could not read the save.' }); }
};
