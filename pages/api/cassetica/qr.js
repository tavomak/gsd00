import QRCode from 'qrcode';
import { siteOrigin } from '@/utils/cassetica/helpers';

const CODE = /^[A-Z0-9-]{4,20}$/;

// GET ?c=CODE → PNG QR pointing to /admin?q=CODE, embedded in the code email. Store staff
// scan it to open the redemption card. Only encodes our own admin URL, never arbitrary text.
export default async function handler(req, res) {
  const code = String(req.query.c || '').toUpperCase();
  if (!CODE.test(code)) return res.status(400).end();
  const png = await QRCode.toBuffer(`${siteOrigin(req)}/admin?q=${code}`, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  return res.status(200).send(png);
}
