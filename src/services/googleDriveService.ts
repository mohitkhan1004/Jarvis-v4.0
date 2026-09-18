export const getJarvisDriveFolder = async (token: string): Promise<string> => {
  const folderName = "JARVIS AI Archive";
  
  // 1. Check if folder exists
  const query = encodeURIComponent(`mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false`);
  const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  
  if (!searchRes.ok) {
    const errData = await searchRes.json().catch(() => ({}));
    const message = errData.error?.message || `HTTP ${searchRes.status}`;
    throw new Error(`Google Drive Authentication failed (${message}). Please reconnect your Google account.`);
  }

  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }
  
  // 2. Create if not exists
  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder'
    })
  });
  
  const createData = await createRes.json();
  if (!createRes.ok) {
    throw new Error(createData.error?.message || "Failed to create JARVIS AI Archive folder in Google Drive");
  }
  return createData.id;
};

export const uploadFileToJarvisDrive = async (
  token: string,
  file: File,
  fileName: string,
  mimeType: string,
  folderId?: string,
  onProgress?: (progress: number) => void
): Promise<{ id: string; webViewLink: string; thumbnailLink?: string }> => {
  const targetFolderId = folderId || (await getJarvisDriveFolder(token));
  
  const metadata = {
    name: fileName,
    parents: [targetFolderId]
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  formData.append('file', file);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.min(Math.round((event.loaded / event.total) * 100), 99);
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (onProgress) onProgress(100);
          const webViewLink = res.webViewLink || `https://drive.google.com/file/d/${res.id}/view?usp=sharing`;
          resolve({
            id: res.id,
            webViewLink,
            thumbnailLink: res.thumbnailLink
          });
        } catch (e: any) {
          reject(new Error("Failed to parse Google Drive response: " + e.message));
        }
      } else {
        let errMsg = `Upload failed with HTTP ${xhr.status}`;
        try {
          const errRes = JSON.parse(xhr.responseText);
          if (errRes.error?.message) {
            errMsg = errRes.error.message;
          }
        } catch (_) {}
        reject(new Error(errMsg));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error during Google Drive upload. Check connection or CORS."));
    };

    xhr.open(
      'POST',
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,thumbnailLink'
    );
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.send(formData);
  });
};

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  thumbnailLink?: string;
  createdTime: string;
  size?: string;
}

export const listJarvisDriveFiles = async (token: string): Promise<DriveFile[]> => {
  const folderId = await getJarvisDriveFolder(token);
  const query = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,mimeType,webViewLink,thumbnailLink,createdTime,size)&orderBy=createdTime desc`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Failed to fetch files from Google Drive");
  return data.files || [];
};
