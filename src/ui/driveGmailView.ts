import type { User } from 'firebase/auth';
import { authFetch } from '../lib/firebase.ts';
import { createMyProject, recordDownloadEvent, saveMyDriveFolder } from '../lib/firestoreDb.ts';
import {
  deleteDriveFile,
  ensureHabitaDriveFolder,
  listHabitaDriveFiles,
  listRecentGmailMessages,
  sendEmailViaGmail,
  uploadProjectToDrive,
  type DriveFileItem,
  type GmailMessageSummary,
} from '../lib/workspaceApi.ts';
import { showConfirmDialog } from './confirmModal.ts';
import { withProcessing } from '../lib/loadingOverlay.ts';

export interface WorkspaceViewCallbacks {
  onRequestGoogleSignIn: () => Promise<void>;
  getCurrentProjectPayload: () => {
    title: string;
    projectType: string;
    summary: string;
    svgContent: string;
    jsonContent: string;
  };
}

export function createOfficialGoogleButton(label = 'Entrar com Google'): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'gsi-material-button';
  btn.innerHTML = `
    <div class="gsi-material-button-icon">
      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style="display:block;width:16px;height:16px;">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l7.98-6.19C6.51 42.62 14.62 48 24 48z"></path>
        <path fill="none" d="M0 0h48v48H0z"></path>
      </svg>
    </div>
    <span>${label}</span>
  `;
  return btn;
}

export function createDriveGmailView(callbacks: WorkspaceViewCallbacks): {
  element: HTMLElement;
  setAuthState: (user: User | null, accessToken: string | null) => void;
} {
  const wrapper = document.createElement('section');
  wrapper.className =
    'pointer-auto fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto bg-[#F6F4EF] text-[#1D232A]';
  wrapper.setAttribute('aria-label', 'Projetos no Google Drive e Gmail');

  let currentUser: User | null = null;
  let currentToken: string | null = null;
  let driveFolderId: string | null = null;
  let driveFiles: DriveFileItem[] = [];
  let gmailMessages: GmailMessageSummary[] = [];
  let statusNotice = '';
  let isBusy = false;

  const render = () => {
    wrapper.innerHTML = '';
    const container = document.createElement('div');
    container.className = 'mx-auto max-w-6xl px-5 py-8 md:px-10 space-y-6';

    // Architecture explanation answering how each user links Google Account & saves to their own Drive
    const archBanner = document.createElement('div');
    archBanner.className = 'rounded-2xl border border-[#DED9CF] bg-white p-6 shadow-sm';
    archBanner.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="max-w-3xl">
          <p class="font-mono-tech text-xs uppercase tracking-[0.14em] text-[#165B68]">
            Armazenamento Direto no Google Drive do Usuário
          </p>
          <h1 class="mt-1 font-display text-2xl font-semibold text-[#1D232A]">
            Como cada usuário vincula sua conta Google e salva projetos no próprio Drive
          </h1>
          <p class="mt-2 text-sm leading-relaxed text-[#525E69]">
            No Habita Studio, cada usuário conecta sua própria conta Google. O aplicativo cria automaticamente a pasta
            <strong class="text-[#1D232A]">"Habita Studio - Projetos"</strong> no Google Drive pessoal daquele usuário e envia as plantas SVG em camadas e especificações 3D diretamente para lá — enquanto o Firebase Firestore registra o índice e os links dos projetos por conta.
          </p>
        </div>
      </div>
      <div class="mt-5 grid gap-3 sm:grid-cols-3 text-xs">
        <div class="rounded-xl border border-[#E8E3D8] bg-[#FAF8F3] p-4">
          <div class="font-mono-tech text-[11px] text-[#165B68]">PASSO 01</div>
          <div class="mt-1 font-semibold text-[#1D232A]">Vínculo Individual com Google</div>
          <p class="mt-1 text-[#5A6570]">Cada arquiteto, corretor ou cliente entra com sua própria conta Google, autorizando acesso restrito aos arquivos criados pelo Habita Studio.</p>
        </div>
        <div class="rounded-xl border border-[#E8E3D8] bg-[#FAF8F3] p-4">
          <div class="font-mono-tech text-[11px] text-[#165B68]">PASSO 02</div>
          <div class="mt-1 font-semibold text-[#1D232A]">Pasta Dedicada no Meu Drive</div>
          <p class="mt-1 text-[#5A6570]">Os arquivos SVG editáveis e configurações 3D são gravados diretamente na pasta do usuário no Google Drive, sem ocupar banco central.</p>
        </div>
        <div class="rounded-xl border border-[#E8E3D8] bg-[#FAF8F3] p-4">
          <div class="font-mono-tech text-[11px] text-[#165B68]">PASSO 03</div>
          <div class="mt-1 font-semibold text-[#1D232A]">Envio Profissional via Gmail</div>
          <p class="mt-1 text-[#5A6570]">Compartilhe o link do projeto salvo no Drive com clientes ou construtores diretamente pelo seu Gmail, sempre com confirmação antes do envio.</p>
        </div>
      </div>
    `;
    container.append(archBanner);

    if (statusNotice) {
      const notice = document.createElement('div');
      notice.className =
        'rounded-xl border border-[#C6DCE0] bg-[#EEF6F8] px-4 py-3 text-sm text-[#124B56]';
      notice.textContent = statusNotice;
      container.append(notice);
    }

    // Signed-out gate (strictly no fake Drive/Gmail data)
    if (!currentUser || !currentToken) {
      const connectCard = document.createElement('div');
      connectCard.className =
        'rounded-2xl border border-[#DED9CF] bg-white p-8 text-center shadow-sm';
      connectCard.innerHTML = `
        <h2 class="font-display text-xl font-semibold text-[#1D232A]">
          Conecte sua conta Google para acessar seu Drive e Gmail
        </h2>
        <p class="mx-auto mt-2 max-w-lg text-sm text-[#55606B]">
          ${
            currentUser
              ? 'Sua sessão foi restaurada, mas precisamos renovar a permissão temporária de acesso ao Google Drive e Gmail nesta aba.'
              : 'Ao conectar com o Google, o Habita Studio cria sua pasta "Habita Studio - Projetos" no seu Google Drive e permite enviar propostas pelo Gmail com sua confirmação.'
          }
        </p>
        <div class="mt-5 flex justify-center" data-google-connect-slot></div>
      `;
      const slot = connectCard.querySelector('[data-google-connect-slot]')!;
      const btn = createOfficialGoogleButton(
        currentUser ? 'Reconectar Google Drive e Gmail' : 'Entrar com Google',
      );
      btn.addEventListener('click', () => {
        void callbacks.onRequestGoogleSignIn();
      });
      slot.append(btn);
      container.append(connectCard);
      wrapper.append(container);
      return;
    }

    // Signed-in workspace grid: Drive (left) + Gmail (right)
    const grid = document.createElement('div');
    grid.className = 'grid gap-6 lg:grid-cols-12';

    // Drive Column
    const driveCard = document.createElement('div');
    driveCard.className = 'lg:col-span-7 rounded-2xl border border-[#DED9CF] bg-white p-6 shadow-sm';
    driveCard.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-lg font-semibold text-[#1D232A]">Meus Projetos no Google Drive</h2>
          <p class="text-xs text-[#5A6570]">Conta vinculada: <span class="font-medium text-[#1D232A]">${currentUser.email ?? ''}</span> · Pasta: <span class="font-mono-tech">Habita Studio - Projetos</span></p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" data-refresh-drive class="rounded-lg border border-[#D4CFC4] bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold text-[#2A323B] hover:bg-[#ECE8DF] normal-case">Atualizar</button>
          <button type="button" data-save-drive class="rounded-lg bg-[#165B68] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F434D] normal-case">Salvar Projeto Atual no Drive</button>
        </div>
      </div>
      <div data-drive-list class="mt-5 space-y-2.5"></div>
    `;

    const driveList = driveCard.querySelector('[data-drive-list]')!;
    if (isBusy) {
      driveList.innerHTML =
        '<div class="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[#D8D1C4] p-6 text-xs text-[#64707C]"><div class="habita-spinner-ring habita-spinner-sm" aria-hidden="true"></div><span>A sincronizar com o Google Drive...</span></div>';
    } else if (driveFiles.length === 0) {
      driveList.innerHTML =
        '<div class="rounded-lg border border-dashed border-[#D8D1C4] p-5 text-sm text-[#64707C]">Nenhum projeto salvo na pasta <strong>Habita Studio - Projetos</strong> ainda. Clique em <strong>Salvar Projeto Atual no Drive</strong> para enviar sua planta SVG e especificações 3D.</div>';
    } else {
      for (const file of driveFiles) {
        const row = document.createElement('div');
        row.className =
          'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7E2D7] bg-[#FAF8F3] px-4 py-3';

        const info = document.createElement('div');
        const nameEl = document.createElement('div');
        nameEl.className = 'text-sm font-semibold text-[#1D232A]';
        nameEl.textContent = file.name;
        const metaEl = document.createElement('div');
        metaEl.className = 'text-xs text-[#64707C]';
        metaEl.textContent = file.modifiedTime
          ? `Modificado em ${new Date(file.modifiedTime).toLocaleString('pt-BR')}`
          : file.mimeType;
        info.append(nameEl, metaEl);

        const actions = document.createElement('div');
        actions.className = 'flex items-center gap-2';

        if (file.webViewLink) {
          const link = document.createElement('a');
          link.href = file.webViewLink;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.className =
            'rounded-lg border border-[#C8D8DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#165B68] hover:bg-[#EEF6F8]';
          link.textContent = 'Abrir no Drive';
          actions.append(link);
        }

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className =
          'rounded-lg border border-[#E5C5C2] bg-white px-3 py-1.5 text-xs font-semibold text-[#B93B32] hover:bg-[#FDF2F2] normal-case';
        delBtn.textContent = 'Excluir';
        delBtn.setAttribute('aria-label', `Excluir ${file.name} do Google Drive`);
        delBtn.addEventListener('click', async () => {
          const ok = await showConfirmDialog({
            title: 'Excluir arquivo do Google Drive?',
            description: `Você tem certeza que deseja excluir permanentemente "${file.name}" da sua pasta do Google Drive? Esta ação não pode ser desfeita.`,
            confirmLabel: 'Excluir do Drive',
            danger: true,
          });
          if (!ok || !currentToken) return;
          const token = currentToken;
          try {
            statusNotice = 'Excluindo arquivo do Google Drive...';
            render();
            await withProcessing('A excluir do Google Drive...', async () => {
              await deleteDriveFile(token, file.id);
              statusNotice = `Arquivo "${file.name}" excluído do Google Drive.`;
              await loadWorkspaceData();
            });
          } catch (err) {
            statusNotice = err instanceof Error ? err.message : 'Erro ao excluir arquivo.';
            render();
          }
        });
        actions.append(delBtn);

        row.append(info, actions);
        driveList.append(row);
      }
    }

    driveCard.querySelector('[data-refresh-drive]')?.addEventListener('click', () => {
      void loadWorkspaceData();
    });

    driveCard.querySelector('[data-save-drive]')?.addEventListener('click', async () => {
      if (!currentToken) return;
      const payload = callbacks.getCurrentProjectPayload();
      const safeName = `${payload.title.replace(/[^\w\sÀ-ÿ-]/g, '').trim() || 'habita-projeto'}.svg`;
      const existing = driveFiles.find((f) => f.name === safeName);

      if (existing) {
        const confirmOverwrite = await showConfirmDialog({
          title: 'Atualizar projeto existente no Google Drive?',
          description: `O arquivo "${safeName}" já existe na sua pasta "Habita Studio - Projetos". Deseja sobrescrever o conteúdo dele no seu Google Drive?`,
          confirmLabel: 'Atualizar no Drive',
        });
        if (!confirmOverwrite) return;
      }

      const token = currentToken;
      try {
        statusNotice = 'Salvando planta SVG e registro do projeto no seu Google Drive...';
        render();
        await withProcessing('A salvar no Google Drive...', async () => {
          const folder = driveFolderId
            ? { id: driveFolderId }
            : await ensureHabitaDriveFolder(token);
          driveFolderId = folder.id;

          const uploaded = await uploadProjectToDrive({
            accessToken: token,
            folderId: driveFolderId,
            fileName: safeName,
            mimeType: 'image/svg+xml',
            content: payload.svgContent,
            existingFileId: existing?.id,
          });

          // Persist Drive folder & project reference directly to Firebase Firestore
          await saveMyDriveFolder(driveFolderId);
          await createMyProject({
            title: payload.title,
            projectType: payload.projectType,
            driveFileId: uploaded.id,
            driveWebViewLink: uploaded.webViewLink ?? '',
            summary: payload.summary,
            payloadJson: payload.jsonContent,
          });
          void recordDownloadEvent({
            projectTitle: payload.title,
            projectType: payload.projectType,
            format: 'drive_pdf',
            plotSummary: payload.summary,
          });

          statusNotice = `Projeto "${uploaded.name}" salvo diretamente no seu Google Drive e indexado no seu histórico!`;
          await loadWorkspaceData();
        });
      } catch (err) {
        statusNotice = err instanceof Error ? err.message : 'Erro ao salvar no Google Drive.';
        render();
      }
    });

    // Gmail Column
    const gmailCard = document.createElement('div');
    gmailCard.className =
      'lg:col-span-5 rounded-2xl border border-[#DED9CF] bg-white p-6 shadow-sm space-y-5';
    gmailCard.innerHTML = `
      <div>
        <h2 class="font-display text-lg font-semibold text-[#1D232A]">Enviar Projeto pelo Gmail</h2>
        <p class="text-xs text-[#5A6570]">Envie a proposta do projeto e o link do Google Drive para um cliente ou construtor.</p>
      </div>
      <form data-gmail-form class="space-y-3">
        <div>
          <label for="gmail-to" class="block text-xs font-semibold text-[#2E3740]">Destinatário (E-mail)</label>
          <input id="gmail-to" name="to" type="email" required placeholder="cliente@exemplo.com" class="mt-1 w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A]" />
        </div>
        <div>
          <label for="gmail-subject" class="block text-xs font-semibold text-[#2E3740]">Assunto</label>
          <input id="gmail-subject" name="subject" type="text" required value="Apresentação de Projeto — Habita Studio" class="mt-1 w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A]" />
        </div>
        <div>
          <label for="gmail-body" class="block text-xs font-semibold text-[#2E3740]">Mensagem</label>
          <textarea id="gmail-body" name="body" rows="4" required class="mt-1 w-full rounded-lg border border-[#D4CFC4] bg-[#FAF8F3] px-3 py-2 text-xs text-[#1D232A]">Olá! Compartilho o projeto arquitetônico desenvolvido no Habita Studio com planta em camadas SVG e maquete 3D.</textarea>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-ai-email class="rounded-lg border border-[#C8D8DC] bg-[#EEF6F8] px-3 py-2 text-xs font-semibold text-[#165B68] hover:bg-[#DFEEF2] normal-case">Redigir com IA (Gemini)</button>
          <button type="submit" class="rounded-lg bg-[#1D232A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3944] normal-case">Enviar via Gmail</button>
        </div>
      </form>

      <div class="border-t border-[#ECE7DC] pt-4">
        <h3 class="font-display text-sm font-semibold text-[#1D232A]">Mensagens recentes do seu Gmail</h3>
        <ul data-gmail-list class="mt-2.5 space-y-2"></ul>
      </div>
    `;

    const gmailForm = gmailCard.querySelector('[data-gmail-form]') as HTMLFormElement;
    const subjectInput = gmailCard.querySelector('#gmail-subject') as HTMLInputElement;
    const bodyInput = gmailCard.querySelector('#gmail-body') as HTMLTextAreaElement;

    gmailCard.querySelector('[data-ai-email]')?.addEventListener('click', async () => {
      const payload = callbacks.getCurrentProjectPayload();
      const latestLink = driveFiles[0]?.webViewLink ?? '';
      try {
        statusNotice = 'Redigindo proposta com Gemini...';
        render();
        const data = await withProcessing('A redigir proposta com IA...', async () => {
          const res = await authFetch('/api/ai/email-draft', {
            method: 'POST',
            body: JSON.stringify({
              projectTitle: payload.title,
              summary: payload.summary,
              driveLink: latestLink,
            }),
          });
          const parsed = (await res.json()) as { subject?: string; body?: string; error?: string };
          if (!res.ok) throw new Error(parsed.error || 'Erro ao gerar rascunho.');
          return parsed;
        });
        if (data.subject) subjectInput.value = data.subject;
        if (data.body) bodyInput.value = data.body;
        statusNotice = 'Rascunho gerado com Gemini. Revise e confirme antes de enviar pelo Gmail.';
        render();
      } catch (err) {
        statusNotice = err instanceof Error ? err.message : 'Erro ao gerar rascunho.';
        render();
      }
    });

    gmailForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentToken) return;
      const fd = new FormData(gmailForm);
      const to = String(fd.get('to') ?? '').trim();
      const subject = String(fd.get('subject') ?? '').trim();
      const body = String(fd.get('body') ?? '').trim();
      if (!to || !subject || !body) return;

      const confirmed = await showConfirmDialog({
        title: 'Confirmar envio de e-mail pelo Gmail?',
        description: `Enviar mensagem pela sua conta (${currentUser?.email ?? ''}) para:\nPara: ${to}\nAssunto: ${subject}`,
        confirmLabel: 'Enviar E-mail',
      });
      if (!confirmed) return;

      const token = currentToken;
      try {
        statusNotice = 'Enviando e-mail pelo Gmail...';
        render();
        await withProcessing('A enviar e-mail pelo Gmail...', async () => {
          await sendEmailViaGmail({ accessToken: token, to, subject, body });
          statusNotice = `E-mail enviado com sucesso para ${to} via Gmail!`;
          await loadWorkspaceData();
        });
      } catch (err) {
        statusNotice = err instanceof Error ? err.message : 'Falha ao enviar e-mail.';
        render();
      }
    });

    const gmailList = gmailCard.querySelector('[data-gmail-list]')!;
    if (gmailMessages.length === 0) {
      gmailList.innerHTML =
        '<li class="text-xs text-[#64707C]">Nenhuma mensagem recente carregada.</li>';
    } else {
      for (const msg of gmailMessages) {
        const li = document.createElement('li');
        li.className = 'rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] p-2.5';
        const subj = document.createElement('div');
        subj.className = 'text-xs font-semibold text-[#1D232A] truncate';
        subj.textContent = msg.subject;
        const from = document.createElement('div');
        from.className = 'text-[11px] text-[#64707C] truncate';
        from.textContent = msg.from;
        li.append(subj, from);
        gmailList.append(li);
      }
    }

    grid.append(driveCard, gmailCard);
    container.append(grid);
    wrapper.append(container);
  };

  const loadWorkspaceData = async () => {
    if (!currentToken) return;
    isBusy = true;
    render();
    try {
      const folder = await ensureHabitaDriveFolder(currentToken);
      driveFolderId = folder.id;
      const [files, msgs] = await Promise.all([
        listHabitaDriveFiles(currentToken, driveFolderId),
        listRecentGmailMessages(currentToken).catch(() => []),
      ]);
      driveFiles = files;
      gmailMessages = msgs;
    } catch (err) {
      statusNotice = err instanceof Error ? err.message : 'Não foi possível conectar ao Google Drive.';
    } finally {
      isBusy = false;
      render();
    }
  };

  const setAuthState = (user: User | null, accessToken: string | null) => {
    currentUser = user;
    currentToken = accessToken;
    if (!user || !accessToken) {
      driveFolderId = null;
      driveFiles = [];
      gmailMessages = [];
      render();
    } else {
      void loadWorkspaceData();
    }
  };

  render();
  return { element: wrapper, setAuthState };
}
