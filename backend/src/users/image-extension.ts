// The name and the Content-Type can lie: only the first bytes are checked
export function imageExtension(file: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (file.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') {
    return 'png';
  }
  if (file.subarray(0, 3).toString('hex') === 'ffd8ff') {
    return 'jpg';
  }
  if (
    file.subarray(0, 4).toString('latin1') === 'RIFF' &&
    file.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}
