import QRCode from 'qrcode';
import { CODE_RE, siteOrigin } from '@/utils/cassetica/helpers';

// GET ?c=CODE → PNG QR pointing to /admin/cassetica/canjear?q=CODE, embedded in the code email. Store staff
// scan it to open the redemption card. Only encodes our own admin URL, never arbitrary text.
export default async function handler(req, res) {
  const code = String(req.query.c || '').toUpperCase();
  if (!CODE_RE.test(code)) return res.status(400).end();
  const png = await QRCode.toBuffer(
    `${siteOrigin(req)}/admin/cassetica/canjear?q=${code}`,
    {
      width: 480,
      margin: 2,
      errorCorrectionLevel: 'M',
    }
  );
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  return res.status(200).send(png);
}
