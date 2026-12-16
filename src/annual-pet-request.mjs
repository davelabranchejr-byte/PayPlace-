export const ANNUAL_PET_CONSENT_VERSION = 2;
export const PET_NAME_MAX = 60;
export const PET_BIO_MAX = 400;
export const PET_PHOTO_BASE64_MAX = 1000000;

export function annualPetOffer(data, access, sample) {
  if (sample || !access || data?.status !== 'paid' || data?.planInterval !== 'year') return null;
  return data.annualPetOffer === 'open' || data.annualPetOffer === 'submitted' ? data.annualPetOffer : null;
}

export function petRequestInput(name, bio, photo, consent) {
  if (consent !== true || typeof name !== 'string' || typeof bio !== 'string') return null;
  const petName = name.trim(), biography = bio.trim();
  if (!petName || petName.length > PET_NAME_MAX || !biography || biography.length > PET_BIO_MAX) return null;
  const photoJpeg = photo?.base64;
  if (typeof photoJpeg !== 'string' || photoJpeg.length > PET_PHOTO_BASE64_MAX ||
      photoJpeg.length % 4 !== 0 || !photoJpeg.startsWith('/9j/') || !/^[A-Za-z0-9+/]+={0,2}$/.test(photoJpeg)) return null;
  return { petName, biography, photoJpeg, characterConsent: true, characterConsentVersion: ANNUAL_PET_CONSENT_VERSION };
}
