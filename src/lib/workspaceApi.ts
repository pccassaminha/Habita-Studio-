export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GmailMessageSummary {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

const DRIVE_FOLDER_NAME = 'Habita Studio - Projetos';

export async function ensureHabitaDriveFolder(
  accessToken: string,
): Promise<{ id: string; name: string }> {
  const query = encodeURIComponent(
    `name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!searchRes.ok) {
    throw new Error(`Erro ao consultar Google Drive (HTTP ${searchRes.status}).`);
  }
  const searchData = (await searchRes.json()) as { files?: { id: string; name: string }[] };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0];
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Não foi possível criar a pasta no Google Drive (HTTP ${createRes.status}).`);
  }
  return (await createRes.json()) as { id: string; name: string };
}

export async function listHabitaDriveFiles(
  accessToken: string,
  folderId: string,
): Promise<DriveFileItem[]> {
  const query = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime desc&fields=files(id,name,mimeType,modifiedTime,webViewLink)&pageSize=25`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    throw new Error(`Erro ao listar arquivos do Google Drive (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function uploadProjectToDrive(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  content: string;
  existingFileId?: string;
}): Promise<DriveFileItem> {
  const boundary = `habita_boundary_${Date.now()}`;
  const metadata = params.existingFileId
    ? { name: params.fileName, mimeType: params.mimeType }
    : { name: params.fileName, mimeType: params.mimeType, parents: [params.folderId] };

  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${params.mimeType}\r\n\r\n` +
    `${params.content}\r\n` +
    `--${boundary}--`;

  const url = params.existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(params.existingFileId)}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink';

  const res = await fetch(url, {
    method: params.existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    throw new Error(`Falha ao salvar projeto no Google Drive (HTTP ${res.status}).`);
  }
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok && res.status !== 204) {
    throw new Error(`Falha ao excluir arquivo no Google Drive (HTTP ${res.status}).`);
  }
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendEmailViaGmail(params: {
  accessToken: string;
  to: string;
  subject: string;
  body: string;
}): Promise<{ id: string }> {
  const utf8Subject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(params.subject)))}?=`;
  const rawMessage = [
    `To: ${params.to}`,
    `Subject: ${utf8Subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodeBase64Url(rawMessage) }),
  });

  if (!res.ok) {
    throw new Error(`Não foi possível enviar o e-mail pelo Gmail (HTTP ${res.status}).`);
  }
  return (await res.json()) as { id: string };
}

export async function listRecentGmailMessages(
  accessToken: string,
): Promise<GmailMessageSummary[]> {
  const listRes = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!listRes.ok) {
    throw new Error(`Erro ao consultar mensagens do Gmail (HTTP ${listRes.status}).`);
  }
  const listData = (await listRes.json()) as { messages?: { id: string }[] };
  const ids = (listData.messages ?? []).slice(0, 5);
  if (ids.length === 0) return [];

  const summaries: GmailMessageSummary[] = [];
  for (const item of ids) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (!msgRes.ok) continue;
    const msg = (await msgRes.json()) as {
      id: string;
      snippet?: string;
      payload?: { headers?: { name: string; value: string }[] };
    };
    const headers = msg.payload?.headers ?? [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
    summaries.push({
      id: msg.id,
      subject: getHeader('Subject') || '(Sem assunto)',
      from: getHeader('From') || 'Desconhecido',
      date: getHeader('Date') || '',
      snippet: msg.snippet ?? '',
    });
  }
  return summaries;
}
