import { createHash } from 'node:crypto';
import { HttpError } from './analysis-service.mjs';

export function validateContact(value) {
  const contact = Object.fromEntries(['name','phone','email','address'].map(key => [key, typeof value?.[key] === 'string' ? value[key].trim() : '']));
  if (contact.name.length < 2 || contact.name.length > 100
    || contact.phone.length > 30 || !/^\+?[\d\s().-]{7,30}$/.test(contact.phone) || contact.phone.replace(/\D/g,'').length < 7
    || contact.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)
    || contact.address.length < 5 || contact.address.length > 300) {
    throw new HttpError(400, 'Completa nombre, teléfono, correo electrónico y dirección válidos.');
  }
  return contact;
}

export function validateAttachments(value = []) {
  if (!Array.isArray(value) || value.length > 3) throw new HttpError(400, 'Puedes adjuntar hasta 3 imágenes.');
  return value.map(file => {
    if (!file || typeof file.name !== 'string' || file.name.length < 1 || file.name.length > 120
      || typeof file.dataUrl !== 'string') throw new HttpError(400, 'Imagen inválida.');
    const match = file.dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) throw new HttpError(400, 'Solo se permiten imágenes JPG, PNG o WebP.');
    const bytes = Buffer.from(match[2], 'base64');
    const mime = match[1];
    const signature = mime === 'image/jpeg' ? bytes.subarray(0,3).equals(Buffer.from([255,216,255]))
      : mime === 'image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
        : bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP';
    if (!signature || bytes.length > 180 * 1024 || bytes.toString('base64') !== match[2]) {
      throw new HttpError(400, 'Imagen inválida o mayor a 180 KB después de comprimir.');
    }
    return { id:createHash('sha256').update(file.name).update(bytes).digest('hex'), name:file.name, mime, size:bytes.length, dataUrl:file.dataUrl };
  });
}
