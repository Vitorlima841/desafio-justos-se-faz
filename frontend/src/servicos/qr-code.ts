export async function gerarQrCode(texto: string): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  return QRCode.toDataURL(texto, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 240,
  });
}
