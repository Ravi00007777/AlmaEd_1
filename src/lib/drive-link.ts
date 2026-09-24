// Teachers share PDFs and photos as Google Drive links instead of uploading
// them, so files stay out of the platform's storage.

const DRIVE_URL = /https:\/\/(?:drive|docs)\.google\.com\/\S+/g;

export const isDriveLink = (value: string) => /^https:\/\/(?:drive|docs)\.google\.com\/\S+$/.test(value.trim());

// Drive file ids can contain long digit runs that look like phone numbers to
// the contact filter, so links are taken out before it runs.
export const withoutDriveLinks = (text: string) => text.replace(DRIVE_URL, ' ');
