/**
 * v3Storage.js
 *
 * Firebase Storage helpers for PropFix.
 * Handles photo, video and document uploads with progress callbacks.
 *
 * Storage layout:
 *   repairs/{repairId}/photos/{timestamp}.jpg
 *   repairs/{repairId}/videos/{timestamp}.mp4
 *   quotes/{quoteId}/docs/{timestamp}.pdf
 *   properties/{propertyId}/photos/{timestamp}.jpg
 *   inspections/{inspectionId}/photos/{timestamp}.jpg
 */

import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../firebase';
import { compressImage } from './imageUtils';

// ── Core upload ────────────────────────────────────────────────────

/**
 * Upload any local URI to Firebase Storage.
 * @param {string} localUri  - file:// URI from Expo pickers
 * @param {string} storagePath - destination path in Storage bucket
 * @param {function} onProgress - called with 0–100 as upload progresses
 * @returns {Promise<string>} download URL
 */
export async function uploadFile(localUri, storagePath, onProgress) {
  const response = await fetch(localUri);
  const blob = await response.blob();
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, blob);

    task.on(
      'state_changed',
      (snap) => {
        const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
        onProgress?.(pct);
      },
      reject,
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve(url);
      }
    );
  });
}

// ── Photo ──────────────────────────────────────────────────────────

/**
 * Open the image picker, compress, upload and return the download URL.
 * @param {string} folder  - e.g. 'repairs/rep_001/photos'
 * @param {function} onProgress
 * @returns {Promise<{url: string, localUri: string} | null>} null if user cancelled
 */
export async function pickAndUploadPhoto(folder, onProgress) {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    const cam = await ImagePicker.requestCameraPermissionsAsync();
    if (!cam.granted) return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
  });

  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const compressed = await compressImage(asset.uri);
  const filename = `${Date.now()}.jpg`;
  const url = await uploadFile(compressed, `${folder}/${filename}`, onProgress);
  return { url, localUri: compressed };
}

/**
 * Open the camera, compress, upload and return the download URL.
 */
export async function takeAndUploadPhoto(folder, onProgress) {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
  });

  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const compressed = await compressImage(asset.uri);
  const filename = `${Date.now()}.jpg`;
  const url = await uploadFile(compressed, `${folder}/${filename}`, onProgress);
  return { url, localUri: compressed };
}

// ── Video ──────────────────────────────────────────────────────────

/**
 * Pick a video from the library and upload to Storage.
 * Videos are NOT compressed — they upload as-is.
 * @param {string} folder  - e.g. 'repairs/rep_001/videos'
 * @param {function} onProgress
 * @returns {Promise<{url: string, localUri: string} | null>}
 */
export async function pickAndUploadVideo(folder, onProgress) {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsEditing: false,
    videoMaxDuration: 120,
  });

  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const ext = asset.uri.split('.').pop() || 'mp4';
  const filename = `${Date.now()}.${ext}`;
  const url = await uploadFile(asset.uri, `${folder}/${filename}`, onProgress);
  return { url, localUri: asset.uri };
}

// ── Document (PDF / CSV) ───────────────────────────────────────────

/**
 * Pick a document (PDF, CSV, Excel) and upload to Storage.
 * @param {string} folder  - e.g. 'quotes/qt_001/docs'
 * @param {function} onProgress
 * @returns {Promise<{url: string, name: string} | null>}
 */
export async function pickAndUploadDocument(folder, onProgress) {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'text/csv', 'application/vnd.ms-excel',
           'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const filename = `${Date.now()}_${asset.name}`;
  const url = await uploadFile(asset.uri, `${folder}/${filename}`, onProgress);
  return { url, name: asset.name };
}

// ── Delete ─────────────────────────────────────────────────────────

/**
 * Delete a file from Storage by its download URL.
 * Safe to call even if the URL is from a different bucket (will reject).
 */
export async function deleteStorageFile(downloadUrl) {
  try {
    const fileRef = ref(storage, downloadUrl);
    await deleteObject(fileRef);
  } catch (_) {
    // non-fatal — file may already be gone
  }
}

// ── Convenience path builders ──────────────────────────────────────

export const storagePaths = {
  repairPhoto: (repairId) => `repairs/${repairId}/photos`,
  repairVideo: (repairId) => `repairs/${repairId}/videos`,
  quoteDoc: (quoteId) => `quotes/${quoteId}/docs`,
  propertyPhoto: (propertyId) => `properties/${propertyId}/photos`,
  inspectionPhoto: (inspectionId) => `inspections/${inspectionId}/photos`,
};
