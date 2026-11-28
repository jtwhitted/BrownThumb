import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Shrinks a photo to a JPEG and returns it base64-encoded, so uploads are fast and cheap. */
export async function toBase64Jpeg(uri: string, width: number, compress = 0.8): Promise<string> {
  const img = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
  if (!out.base64) throw new Error('Could not prepare the photograph.');
  return out.base64;
}
